/**
 * `npm run snap` — capturas automáticas del juego con Playwright (Chromium sin ventana).
 *
 * 1. Levanta el servidor de Vite en memoria.
 * 2. Abre el juego, espera a que la escena avise que está lista (window.__gc.ready).
 * 3. Guarda capturas en screenshots/ (1× = tamaño real, 2× = como se ve en una pantalla 720p).
 * 4. Hace clicks de prueba usando los puntos que publica la escena (registerSnapPoint).
 * 5. Juice: una tira de fotogramas de una ráfaga de clicks (una foto sola no muestra movimiento),
 *    el huevo abriéndose, las monedas volando, la subida de nivel, los ajustes y "Reducir efectos".
 * 6. Las secuencias de revelación Épico, Legendario, Mítico y Cósmico, como tiras de fotogramas.
 * 7. La Tienda (Hito 5): cajón, tooltip, x1/x10/MAX, habilidades, combo con crítico, Patita
 *    Mecánica, Hora Feliz, Lluvia de Huevos y el accesorio nuevo de Mamá.
 * Falla (código de salida 1) si la página tiene errores en consola o si falta algún sonido.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer } from 'vite';
import { SFX_IDS } from '../art/assetKeys.ts';
import { ACHIEVEMENTS } from '../src/data/achievements.ts';
import { ENDING_PAGES, INTRO_PAGES } from '../src/data/story.ts';
import { CARD_POP_MS, revealTier } from '../src/data/reveal.ts';
import { blit, createImage, cropImage } from './lib/image.ts';
import { decodePng, encodePng } from './lib/png.ts';

const OUT_DIR = 'screenshots';
const GAME = { width: 640, height: 360 };
const GALLERY_PART_PX = 2400;

interface SnapHooks {
  ready: boolean;
  scene: string;
  points: Record<string, { x: number; y: number }>;
  actions: Record<string, () => void>;
  audio: string[];
  clock: () => number;
  reveals: { count: number; card: boolean };
  buffMs: () => number;
  music: () => string;
}

/** Huevos de la partida de muestra (src/debug/showcase.ts) cuya secuencia se captura. */
const SEQUENCES = [
  { name: 'secuencia-epico', point: 'egg_3', rarity: 'epic', taps: 2 },
  { name: 'secuencia-legendario', point: 'egg_4', rarity: 'legendary', taps: 2 },
  { name: 'secuencia-mitico', point: 'egg_5', rarity: 'mythic', taps: 3 },
  { name: 'secuencia-cosmico', point: 'egg_6', rarity: 'cosmic', taps: 3 },
] as const;

const errors: string[] = [];

function watchErrors(page: Page): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[consola] ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`[excepción] ${err.message}`));
}

/** Los efectos de sonido bajan por detrás: espera a que lleguen todos, y anota los que falten. */
async function hasAllSounds(page: Page, where: string): Promise<void> {
  const loaded = (): Promise<string[]> =>
    page.evaluate(() => (window as unknown as { __gc?: SnapHooks }).__gc?.audio ?? []);
  await page
    .waitForFunction(
      (count) => (window as unknown as { __gc?: SnapHooks }).__gc?.audio.length === count,
      SFX_IDS.length,
      { timeout: 10_000 },
    )
    .catch(() => null);
  const audio = await loaded();
  const missing = SFX_IDS.filter((id) => !audio.includes(id));
  if (missing.length > 0) errors.push(`[sonido] ${where}: no cargaron ${missing.join(', ')}`);
}

async function waitForScene(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __gc?: SnapHooks }).__gc?.ready === true,
    undefined,
    { timeout: 15_000 },
  );
  // Deja pasar unos frames para que lo creado en create() ya esté dibujado.
  await page.waitForTimeout(300);
}

/** Convierte coordenadas del juego (640×360) a coordenadas de la página, según el escalado. */
async function pagePoint(page: Page, pointName: string): Promise<{ x: number; y: number }> {
  const target = await page.evaluate((name) => {
    const hooks = (window as unknown as { __gc?: SnapHooks }).__gc;
    const point = hooks?.points[name];
    const canvas = document.querySelector('canvas');
    if (!point || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + (point.x * rect.width) / canvas.width,
      y: rect.top + (point.y * rect.height) / canvas.height,
    };
  }, pointName);
  if (!target) throw new Error(`No existe el punto de snap "${pointName}"`);
  return target;
}

async function clickGamePoint(page: Page, pointName: string): Promise<void> {
  const { x, y } = await pagePoint(page, pointName);
  await page.mouse.click(x, y);
}

/**
 * Clickea al Crupier hasta que acepte: como camina, un click puede caer justo cuando pasa por detrás
 * de Mamá (que está adelante y se lo queda). Si ya se fue (compu muy cargada), lo vuelve a llamar.
 */
async function catchDealer(page: Page, summon = 'summonDealer'): Promise<void> {
  for (let i = 0; i < 16; i++) {
    const here = await page.evaluate(
      () => 'dealer' in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {}),
    );
    if (!here) {
      await act(page, summon);
      await page.waitForTimeout(1200);
    }
    await clickGamePoint(page, 'dealer');
    // Que ya no esté no alcanza (pudo irse solo): se espera a que se abra su regalo.
    const opened = await page
      .waitForFunction(
        () => {
          const points = (window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {};
          return 'wheel_button' in points || 'table_ui_close' in points;
        },
        undefined,
        { timeout: 2000 },
      )
      .then(
        () => true,
        () => false,
      );
    if (opened) return;
  }
  throw new Error('No se pudo clickear al Crupier');
}

/** Guarda el único fotograma de `framesAt`: otra foto tardaría, y lo que se mira ya habría pasado. */
async function saveFrame([frame]: Buffer[], name: string): Promise<void> {
  if (!frame) return;
  const file = path.join(OUT_DIR, `${name}.png`);
  await writeFile(file, frame);
  console.log(`  ✓ ${file}`);
}

/** Algo falló: una foto de cada página abierta (`error-N.png`) y en qué estaba su partida. */
async function dumpPages(browser: Browser): Promise<void> {
  const pages = browser.contexts().flatMap((c) => c.pages());
  for (const [i, page] of pages.entries()) {
    try {
      await page.screenshot({ path: path.join(OUT_DIR, `error-${i + 1}.png`), timeout: 5000 });
      const info = await page.evaluate(() => {
        const gc = (window as unknown as { __gc?: SnapHooks }).__gc;
        gc?.actions.save?.();
        const { state } = JSON.parse(
          localStorage.getItem('gamble-cats/save') ?? '{"state":{}}',
        ) as {
          state: Record<string, unknown>;
        };
        const { money, lessons, eggs, chip, dealer, freeSpins, upgrades } = state;
        const points = Object.keys(gc?.points ?? {});
        return JSON.stringify({ points, money, lessons, eggs, chip, dealer, freeSpins, upgrades });
      });
      console.error(`  error-${i + 1}.png · ${info}`);
    } catch (err) {
      console.error(`  (no se pudo mirar la página ${i + 1}: ${String(err).split('\n')[0]})`);
    }
  }
}

/** Espera a que un punto exista (terminó una transición) o a que deje de existir. */
async function waitForPoint(page: Page, name: string, exists = true): Promise<void> {
  await page.waitForFunction(
    ([point, want]) =>
      (point as string) in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {}) ===
      want,
    [name, exists],
  );
}

/** Espera a estar adentro de la Sala VIP (con el telón ya abierto) o de vuelta en el escenario. */
function waitForLounge(page: Page, inside = true): Promise<void> {
  return waitForPoint(page, 'lounge_ui_back', inside);
}

async function enterLounge(page: Page): Promise<void> {
  await clickGamePoint(page, 'lounge_door');
  await waitForLounge(page);
  await page.waitForTimeout(300);
}

async function leaveLounge(page: Page): Promise<void> {
  await clickGamePoint(page, 'lounge_ui_back');
  await waitForLounge(page, false);
  await page.waitForTimeout(1300);
}

/** Espera a que frenen los rodillos de la Tragamonedas, y un poco más para ver el festejo. */
async function waitForReels(page: Page): Promise<void> {
  await waitForPoint(page, 'table_ui_machine', false);
  await page.waitForTimeout(500);
}

/** Espera a que los dados queden quietos y se sepa quién ganó. */
async function waitForDice(page: Page): Promise<void> {
  await waitForPoint(page, 'table_ui_dice', false);
  await page.waitForTimeout(600);
}

/** Espera a que la bola de la Ruleta quede en su casilla, la rueda frene y se cobre. */
async function waitForWheel(page: Page): Promise<void> {
  await waitForPoint(page, 'table_ui_wheel', false);
  await page.waitForTimeout(900);
}

/** Entra a la sala y abre la mesa de Rasca y Gana. */
async function openScratch(page: Page): Promise<void> {
  await enterLounge(page);
  await clickGamePoint(page, 'lounge_ui_scratch');
  await page.waitForTimeout(700);
}

async function hoverGamePoint(page: Page, pointName: string): Promise<void> {
  const { x, y } = await pagePoint(page, pointName);
  await page.mouse.move(x, y, { steps: 2 });
}

async function shot(page: Page, name: string): Promise<void> {
  const file = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: file });
  console.log(`  ✓ ${file}`);
}

/**
 * Toca el primer huevo hasta abrirlo: su rareza es al azar y las altas piden 2 o 3 toques.
 * (Al abrirse, el huevo deja de publicar su punto.)
 */
async function openFirstEgg(page: Page): Promise<void> {
  const id = await page.evaluate(() => {
    const points = (window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {};
    const egg = points.egg;
    return Object.keys(points).find(
      (k) => k.startsWith('egg_') && points[k]?.x === egg?.x && points[k]?.y === egg?.y,
    );
  });
  if (!id) return; // ya se abrió (o no hay)
  for (let i = 0; i < 4; i++) {
    const open = await page.evaluate(
      (name) => !(name in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {})),
      id,
    );
    if (open) return;
    await clickGamePoint(page, id);
    await page.waitForTimeout(150);
  }
}

/** Espera a que se abra la tarjeta de revelación (las rarezas altas tardan unos segundos). */
async function waitForCard(page: Page): Promise<void> {
  await page.waitForFunction(
    () => 'card' in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {}),
    undefined,
    { timeout: 20_000 },
  );
  await page.waitForTimeout(CARD_POP_MS + 100);
}

/**
 * Abre el primer huevo y, si el gato sacó tarjeta (nuevo, primera dorada/holo o Legendario+), la
 * cobra. Los repetidos no tienen tarjeta: van a la columna de últimos gatos (revelación rápida).
 */
async function openAndCollect(page: Page): Promise<void> {
  const reveals = (): Promise<{ count: number; card: boolean }> =>
    page.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.reveals);
  const before = (await reveals()).count;
  await openFirstEgg(page);
  await page.waitForFunction(
    (n) => (window as unknown as { __gc: SnapHooks }).__gc.reveals.count > n,
    before,
    { timeout: 5000 },
  );
  if (!(await reveals()).card) return;
  await waitForCard(page);
  await clickGamePoint(page, 'card');
}

/**
 * Fotogramas en momentos dados (ms del reloj del juego desde `t0`). Sin GPU el juego puede ir más
 * lento que el reloj real: así cada foto cae en el mismo punto de la animación en cualquier máquina.
 */
async function framesAt(page: Page, t0: number, times: readonly number[]): Promise<Buffer[]> {
  const frames: Buffer[] = [];
  for (const at of times) {
    await page.waitForFunction(
      ([start, ms]) =>
        (window as unknown as { __gc: SnapHooks }).__gc.clock() - (start as number) >=
        (ms as number),
      [t0, at],
      { polling: 'raf', timeout: 20_000 },
    );
    frames.push(await page.screenshot());
  }
  return frames;
}

/** Ejecuta una acción de depuración del juego (solo existen en desarrollo). */
async function act(page: Page, name: string): Promise<void> {
  await page.evaluate(
    (n) =>
      (window as unknown as { __gc: { actions: Record<string, () => void> } }).__gc.actions[n]?.(),
    name,
  );
}

/** Une varias capturas en una grilla (`cols` columnas) y la guarda como PNG. */
async function saveStrip(frames: Buffer[], cols: number, name: string): Promise<void> {
  const imgs = frames.map((f) => decodePng(f));
  const first = imgs[0];
  if (!first) return;
  const gap = 4;
  const rows = Math.ceil(imgs.length / cols);
  const sheet = createImage(cols * (first.width + gap) - gap, rows * (first.height + gap) - gap);
  imgs.forEach((img, i) => {
    blit(sheet, img, (i % cols) * (first.width + gap), Math.floor(i / cols) * (first.height + gap));
  });
  const file = path.join(OUT_DIR, `${name}.png`);
  await writeFile(file, encodePng(sheet));
  console.log(`  ✓ ${file}`);
}

/**
 * Partes independientes: `npm run snap -- --only=casino,juice` corre solo esas (cada proceso usa su
 * propio servidor y navegador, así que se pueden correr varias a la vez). Sin `--only`, todas.
 */
const SECTIONS = [
  'base',
  'menu',
  'intro',
  'tutorial',
  'deuda',
  'final',
  'tienda',
  'eventos',
  'renacer',
  'casino',
  'rasca',
  'tragamonedas',
  'dados',
  'ruleta',
  'blackjack',
  'juice',
  'ajustes',
  'secuencias',
  'galeria',
] as const;
type Section = (typeof SECTIONS)[number];

const ONLY = process.argv
  .find((arg) => arg.startsWith('--only='))
  ?.slice('--only='.length)
  .split(',');
const unknown = ONLY?.filter((name) => !(SECTIONS as readonly string[]).includes(name)) ?? [];
if (unknown.length > 0) {
  console.error(`No existe la sección ${unknown.join(', ')}. Hay: ${SECTIONS.join(', ')}`);
  process.exit(1);
}

function wants(section: Section): boolean {
  return !ONLY || ONLY.includes(section);
}

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });

  const server = await createServer({
    logLevel: 'error',
    server: { port: 8181, strictPort: false, open: false },
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error('Vite no devolvió una URL local');
  /** El juego abierto directo en el casino, con la intro ya vista. */
  const gameUrl = new URL('?nointro', url).href;

  // SwiftShader: WebGL por software, para que funcione sin GPU (CI, máquinas virtuales).
  const browser = await chromium.launch({
    // La placa simulada es para el juego; la página se compone sin ella, o se atora con las capas de la intro.
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing'],
  });

  try {
    console.log(`Capturando ${url}`);

    // Cada página nueva es un navegador "limpio" (sin guardado). Locale español para los textos.
    // El tutorial del Crupier se da por visto, salvo en su propia sección (`guide`).
    /** La pantalla de carga ya se fue: hasta entonces taparía las capturas. */
    const loaded = (p: Page): Promise<unknown> =>
      p.waitForSelector('#gc-loading', { state: 'detached' });
    const open = async (
      scale: 1 | 2,
      {
        guide = false,
        menu = false,
        locale = 'es-ES',
        calm = false,
      }: { guide?: boolean; menu?: boolean; locale?: string; calm?: boolean } = {},
    ): Promise<Page> => {
      const p = await browser.newPage({
        viewport: { width: GAME.width * scale, height: GAME.height * scale },
        locale,
        // Con esto prendido en el sistema, el juego arranca en "Reducir efectos".
        reducedMotion: calm ? 'reduce' : 'no-preference',
      });
      watchErrors(p);
      // El menú y la intro solo los ven sus secciones: las demás abren directo en el casino.
      await p.goto(menu ? url : gameUrl);
      await loaded(p);
      if (menu) {
        await waitForPoint(p, 'menu_play');
        return p;
      }
      await waitForScene(p);
      if (!guide) {
        await act(p, 'skipGuide');
        await waitForScene(p);
      }
      return p;
    };
    const clicks = async (p: Page, point: string, n: number, gapMs = 90): Promise<void> => {
      for (let i = 0; i < n; i++) {
        await clickGamePoint(p, point);
        await p.waitForTimeout(gapMs);
      }
    };

    /** La canción que tiene que sonar en ese momento: espera un poco, por si está bajando. */
    const hears = async (p: Page, song: string, where: string): Promise<void> => {
      const heard = await p
        .waitForFunction(
          (name) => (window as unknown as { __gc?: SnapHooks }).__gc?.music() === name,
          song,
          { timeout: 5000 },
        )
        .catch(() => null);
      if (!heard) errors.push(`[música] ${where}: tenía que sonar "${song}"`);
    };

    if (wants('base')) {
      // La pantalla de carga, con la bajada frenada a propósito, y cómo pasa al menú.
      const lo = await browser.newPage({ viewport: { width: GAME.width, height: GAME.height } });
      watchErrors(lo);
      let release = (): void => {};
      const held = new Promise<void>((go) => (release = go));
      await lo.route('**/atlas.png', async (route) => {
        await held;
        await route.continue();
      });
      await lo.goto(url, { waitUntil: 'commit' });
      await lo.waitForFunction(
        () => Number(document.getElementById('gc-loading')?.getAttribute('aria-valuenow')) > 50,
      );
      await lo.waitForTimeout(300);
      const loading = [await lo.screenshot()];
      release();
      await lo.waitForSelector('#gc-loading.gc-done');
      for (const ms of [0, 250, 250]) {
        await lo.waitForTimeout(ms);
        loading.push(await lo.screenshot());
      }
      await saveStrip(loading, 2, 'game-carga');
      await lo.close();

      // 1× — exactamente la resolución base del juego, píxel por píxel.
      const page1x = await open(1);
      await shot(page1x, 'game-1x');
      await hasAllSounds(page1x, 'juntos');
      const alone = await page1x.evaluate(() =>
        performance.getEntriesByType('resource').flatMap((r) => /[^/]+\.wav$/.exec(r.name) ?? []),
      );
      if (alone.length > 0)
        errors.push(`[sonido] no salieron del paquete (npm run sfx): ${alone.join(', ')}`);
      await hears(page1x, 'lounge', 'el casino');
      await page1x.close();

      // Con los efectos demorados se juega igual; y si el paquete no sirve (un navegador sin Opus), bajan sueltos.
      const late = await browser.newPage({ viewport: { width: GAME.width, height: GAME.height } });
      watchErrors(late);
      let deliver = (): void => {};
      const delayed = new Promise<void>((go) => (deliver = go));
      await late.route('**/sfx/pack.bin', async (route) => {
        await delayed;
        await route.fulfill({ body: 'esto no es un paquete' });
      });
      await late.goto(gameUrl);
      await waitForScene(late);
      await clicks(late, 'mom', 3);
      const early = await late.evaluate(
        () => (window as unknown as { __gc: SnapHooks }).__gc.audio.length,
      );
      if (early > 0) errors.push('[sonido] el paquete demorado no se demoró');
      deliver();
      await hasAllSounds(late, 'sueltos');
      await late.close();

      // 2× — escala entera, como se vería en una pantalla 1280×720. El bucle completo:
      const page = await open(2);
      await shot(page, 'game');
      await clicks(page, 'mom', 3);
      await shot(page, 'game-click'); // en pleno "juice" (squash + textos flotantes)
      await clicks(page, 'mom', 7);
      await page.waitForTimeout(900);
      await shot(page, 'game-huevo'); // cayó el primer huevo
      await openFirstEgg(page);
      await waitForCard(page);
      await shot(page, 'game-revelacion');
      // La tarjeta no se cierra sola: sigue abierta varios segundos después, hasta el click.
      await page.waitForTimeout(4500);
      const stillOpen = await page.evaluate(
        () => 'card' in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {}),
      );
      if (!stillOpen) errors.push('[tarjeta] se cerró sola antes del click');
      await clickGamePoint(page, 'card');
      await page.waitForTimeout(200);

      // Recargar la página: la partida tiene que seguir donde estaba.
      await page.reload();
      await waitForScene(page);
      await shot(page, 'game-recarga');
      const saved = await page.evaluate(() => localStorage.getItem('gamble-cats/save'));
      const stats = saved
        ? (JSON.parse(saved) as { state: { stats: Record<string, number> } }).state.stats
        : null;
      if (stats?.eggsOpened !== 1 || stats.momClicks !== 10) {
        errors.push(
          `[guardado] tras recargar se esperaban 10 clicks y 1 huevo: ${JSON.stringify(stats)}`,
        );
      }

      // Partida de muestra (solo en desarrollo): un huevo de cada rareza alta, dinero grande.
      await act(page, 'showcase');
      await page.waitForTimeout(400);
      await shot(page, 'game-muestra');
      await clickGamePoint(page, 'egg_4'); // legendario: 2 toques
      await page.waitForTimeout(150);
      await shot(page, 'game-grieta');
      await clickGamePoint(page, 'egg_4');
      await waitForCard(page);
      await shot(page, 'game-carta-legendario');
      await clickGamePoint(page, 'card');
      await page.waitForTimeout(300);
      await clicks(page, 'egg_5', 3, 120); // mítico holográfico: 3 toques
      await waitForCard(page);
      await shot(page, 'game-carta-mitico-holo');
      await clickGamePoint(page, 'card');
      await page.waitForTimeout(300);

      // Catdex: grilla por rareza, desplazada hasta el final, la ficha de un gato (y la de uno sin
      // descubrir) y la tabla de probabilidades.
      await clickGamePoint(page, 'catdex');
      await page.waitForTimeout(400);
      await shot(page, 'game-catdex');
      await clicks(page, 'catdex_scroll_down', 8, 60);
      await page.waitForTimeout(100);
      await shot(page, 'game-catdex-abajo');
      await clickGamePoint(page, 'catdex_cell_luna');
      await page.waitForTimeout(200);
      await clickGamePoint(page, 'catdex_variant_holo');
      await page.waitForTimeout(250);
      await shot(page, 'game-catdex-ficha');
      await clickGamePoint(page, 'catdex_detail_close');
      await page.waitForTimeout(100);
      await clickGamePoint(page, 'catdex_cell_big_bang');
      await page.waitForTimeout(200);
      await shot(page, 'game-catdex-ficha-oculta');
      await clickGamePoint(page, 'catdex_tab_odds');
      await page.waitForTimeout(200);
      await shot(page, 'game-catdex-prob');
      await clickGamePoint(page, 'catdex_tab_cats');
      await clickGamePoint(page, 'catdex_close');
      await page.waitForTimeout(300);

      // Canasta llena (100 huevos repartidos al azar por el fieltro): "¡Abre tus huevos!".
      await act(page, 'fillBasket');
      await page.waitForTimeout(1200);
      await shot(page, 'game-canasta-llena');

      // Cambiar a inglés desde el cajón de ajustes (queda abierto: se ve traducido).
      await clickGamePoint(page, 'settings');
      await page.waitForTimeout(400);
      await clickGamePoint(page, 'settings_lang_en');
      await waitForScene(page);
      await page.waitForTimeout(300);
      await shot(page, 'game-en');
      // El Catdex en inglés, en la tabla de probabilidades (la de textos más justos).
      await clickGamePoint(page, 'settings_close');
      await clickGamePoint(page, 'catdex');
      await page.waitForTimeout(400);
      await clickGamePoint(page, 'catdex_tab_odds');
      await page.waitForTimeout(200);
      await shot(page, 'game-en-catdex');
      // La Tienda en inglés (los textos más largos), en modo MAX.
      await clickGamePoint(page, 'catdex_close');
      await page.waitForTimeout(300);
      await clickGamePoint(page, 'shop');
      await page.waitForTimeout(400);
      await clickGamePoint(page, 'shop_mode_max');
      await page.waitForTimeout(200);
      await shot(page, 'game-en-tienda');
      // La Rueda en inglés.
      await clickGamePoint(page, 'shop_close');
      await act(page, 'freeSpin');
      await page.waitForTimeout(1500);
      await clickGamePoint(page, 'wheel_odds');
      await page.waitForTimeout(300);
      await shot(page, 'game-en-rueda');
      await page.close();

      // Guardado corrupto: el juego no se rompe, carga el respaldo y avisa.
      const damaged = await browser.newPage({
        viewport: { width: GAME.width * 2, height: GAME.height * 2 },
        locale: 'es-ES',
      });
      watchErrors(damaged);
      await damaged.addInitScript((backup) => {
        localStorage.setItem('gamble-cats/save', '{"game":"gamble-cats","version":1,"sta');
        if (backup) localStorage.setItem('gamble-cats/save-backup', backup);
      }, saved);
      await damaged.goto(gameUrl);
      await waitForScene(damaged);
      await damaged.waitForTimeout(1200);
      await shot(damaged, 'game-respaldo');
      await damaged.close();
    }

    if (wants('tutorial')) {
      // ---- El tutorial del Crupier (Hito 9) ---------------------------------------------------
      // Se juega de verdad, en los dos idiomas: el inicio completo y después cada visita.
      const tour = async (lang: 'es' | 'en'): Promise<void> => {
        const tu = await open(1, { guide: true, locale: lang === 'es' ? 'es-ES' : 'en-US' });
        const prefix = lang === 'es' ? 'guia' : 'en-guia';
        const check = (ok: boolean, what: string): void => {
          if (!ok) errors.push(`[tutorial ${lang}] ${what}`);
        };
        const has = (point: string): Promise<boolean> =>
          tu.evaluate(
            (n) => n in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {}),
            point,
          );
        const buffMs = (): Promise<number> =>
          tu.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.buffMs());
        const seen = (): Promise<string> =>
          tu.evaluate(() => {
            const gc = window as unknown as { __gc: { actions: Record<string, () => void> } };
            gc.__gc.actions.save?.();
            const saved = JSON.parse(localStorage.getItem('gamble-cats/save') ?? '{}') as {
              state: { lessons: string[] };
            };
            return saved.state.lessons.join(' ');
          });
        /**
         * Espera a que termine la frase y le saca una foto. Solo apura con un click la primera, que es larga: en una
         * corta, el texto puede terminar justo antes del click, que entonces pasaría a la frase siguiente.
         */
        let hurried = false;
        let frames: Buffer[] = [];
        const hear = async (): Promise<void> => {
          await waitForPoint(tu, 'guide');
          await tu.waitForTimeout(700);
          if (!hurried && !(await has('guide_ready'))) await clickGamePoint(tu, 'guide');
          hurried = true;
          await waitForPoint(tu, 'guide_ready');
          await tu.waitForTimeout(320);
          frames.push(await tu.screenshot());
        };
        const reply = (): Promise<void> => clickGamePoint(tu, 'guide');
        const gone = (): Promise<void> => waitForPoint(tu, 'guide', false);

        if (lang === 'es') {
          // La entrada: sube el Crupier, se oscurece el casino y empieza a hablar.
          await act(tu, 'reset');
          const g0 = await tu.evaluate(() =>
            (window as unknown as { __gc: SnapHooks }).__gc.clock(),
          );
          await saveStrip(await framesAt(tu, g0, [120, 220, 320, 440, 900, 1700]), 3, 'guia-tira');
        }

        // Saludo → Mamá: lo oscuro no se puede tocar, lo iluminado sí.
        await hear();
        await reply();
        await hear();
        await clickGamePoint(tu, 'shop');
        await tu.waitForTimeout(400);
        check(!(await has('shop_close')), 'se abrió la Tienda desde lo oscuro');
        await clicks(tu, 'mom', 11);
        // → Huevo → el dinero del gatito.
        await waitForPoint(tu, 'egg');
        await tu.waitForTimeout(500);
        await hear();
        await openFirstEgg(tu);
        await waitForCard(tu);
        check(!(await has('guide')), 'el Crupier tapa la tarjeta');
        await clickGamePoint(tu, 'card');
        await hear();
        await reply();
        await hear();
        await reply();
        await gone();
        check((await seen()) === 'mom egg', `tras el huevo: ${await seen()}`);
        // Se va y te deja jugar hasta que alcance para la primera mejora.
        for (let i = 0; i < 16 && !(await has('guide')); i++) {
          // Puede volver a mitad de la ronda, cuando llegan las monedas o termina un cartel de logro.
          // Con la máquina lenta se pierde algún click: sigue de a poco hasta que caiga el huevo.
          await clicks(tu, 'mom', 12, 60);
          for (let more = 0; more < 10; more++) {
            await tu.waitForTimeout(700);
            if ((await has('egg')) || (await has('guide'))) break;
            await clicks(tu, 'mom', 2, 60);
          }
          await tu.waitForTimeout(1200);
          if (await has('guide')) break;
          await openAndCollect(tu).catch(async (err: unknown) => {
            if (!(await has('guide'))) throw err;
          });
          await tu.waitForTimeout(2200);
        }
        await hear();
        await clickGamePoint(tu, 'shop');
        await tu.waitForTimeout(500);
        await hear();
        await clickGamePoint(tu, 'shop_row_strong_paws');
        await tu.waitForTimeout(200);
        await hear();
        await reply();
        await gone();
        check((await seen()) === 'mom egg upgrade', `tras comprar: ${await seen()}`);
        await clickGamePoint(tu, 'shop_close');
        await saveStrip(frames, 2, `${prefix}-inicio`);

        // Las visitas. Habilidades: el reloj se congela mientras habla, y SALTAR cierra solo esta.
        frames = [];
        await act(tu, 'abilitiesVisit');
        await waitForScene(tu);
        await act(tu, 'eventBuffs');
        await hear();
        const before = await buffMs();
        await tu.waitForTimeout(900);
        check(before > 0 && (await buffMs()) === before, 'los buffs corren mientras habla');
        await reply();
        await hear();
        await clickGamePoint(tu, 'guide_skip');
        await gone();
        check((await seen()) === 'mom egg upgrade debt abilities', `tras SALTAR: ${await seen()}`);
        // Renacer, el Árbol (adentro) y, al salir por primera vez, la Sala VIP.
        await act(tu, 'rebirthVisit');
        await waitForScene(tu);
        await hear();
        await reply();
        await hear();
        await reply();
        await gone();
        await clickGamePoint(tu, 'rebirth');
        await hear();
        await reply();
        await hear();
        await reply();
        await gone();
        await clickGamePoint(tu, 'vip_exchange');
        await tu.waitForTimeout(300);
        await clickGamePoint(tu, 'exchange_action');
        await tu.waitForTimeout(300);
        await clickGamePoint(tu, 'rebirth_confirm_yes');
        await tu.waitForTimeout(3800);
        await waitForPoint(tu, 'vip_node_scratch_table');
        await tu.waitForTimeout(1500);
        check(!(await has('guide')), 'el Árbol se explica dos veces');
        await clickGamePoint(tu, 'vip_close');
        await hear();
        await reply();
        await hear();
        await reply();
        await gone();
        check((await seen()).endsWith('rebirth tree lounge'), `al final: ${await seen()}`);
        await saveStrip(frames, 2, `${prefix}-visitas`);
        if (lang === 'es') {
          // Con "Reducir efectos": aparece de una vez, sin deslizarse ni latir.
          await clickGamePoint(tu, 'settings');
          await tu.waitForTimeout(400);
          await clickGamePoint(tu, 'settings_reduce');
          await clickGamePoint(tu, 'settings_close');
          await tu.waitForTimeout(400);
          await act(tu, 'abilitiesVisit');
          await waitForScene(tu);
          await hear();
          await shot(tu, 'guia-reducido');
          await reply();
          await hear();
          await reply();
          await gone();
        }
        await tu.close();
      };
      await Promise.all([tour('es'), tour('en')]);
    }

    if (wants('tienda')) {
      // ---- Tienda (Hito 5) --------------------------------------------------------------------
      // Partida con mejoras compradas: Patita Mecánica, combo, botones de habilidades y gorro.
      const shop = await open(2);
      await act(shop, 'shopDemo');
      await shop.waitForTimeout(1200);
      await shot(shop, 'game-tienda-escenario');
      await clickGamePoint(shop, 'shop');
      await shop.waitForTimeout(400);
      await shot(shop, 'game-tienda');
      await hoverGamePoint(shop, 'shop_row_chip_magnet');
      await shop.waitForTimeout(250);
      await shot(shop, 'game-tienda-tooltip');
      await clickGamePoint(shop, 'shop_mode_10');
      await shop.waitForTimeout(200);
      await shot(shop, 'game-tienda-x10');
      await clickGamePoint(shop, 'shop_mode_1');
      await clickGamePoint(shop, 'shop_tab_abilities');
      await shop.waitForTimeout(250);
      await shot(shop, 'game-tienda-habilidades');
      await clickGamePoint(shop, 'shop_close');
      await shop.waitForTimeout(300);
      // Mamá sube al nivel 15 con el próximo huevo (repetido: sin tarjeta, se festeja al instante):
      // estrena la fedora, que cae con estrellas y aviso.
      await act(shop, 'almostLevelUp');
      await openAndCollect(shop);
      await shop.waitForTimeout(250);
      await shot(shop, 'game-regalo'); // los 2 huevos de regalo del nivel, cayendo
      await shop.waitForTimeout(650);
      await shot(shop, 'game-accesorio');
      // Ráfaga de clicks (unos 8 por segundo): el combo se llena (llama y ×) y salen críticos.
      await clicks(shop, 'mom', 32, 110);
      await shot(shop, 'game-combo');
      await shop.waitForTimeout(2600); // el combo se pierde: la barrita se vacía
      // Hora Feliz (cartel con cuenta regresiva) y Lluvia de Huevos (caen escalonados).
      await clickGamePoint(shop, 'ability_happy_hour');
      await shop.waitForTimeout(500);
      await shot(shop, 'game-hora-feliz');
      await clickGamePoint(shop, 'ability_egg_rain');
      await shop.waitForTimeout(350);
      await shot(shop, 'game-lluvia');
      // Patita Barredora: pasar el mouse en zigzag por el fieltro abre los Comunes sin clickear; los
      // repetidos entran en la columna de últimos gatos y sus monedas salen del huevo.
      await shop.waitForTimeout(1500);
      const sweepRows = [262, 290, 318, 346];
      for (const [i, y] of sweepRows.entries()) {
        const [from, to] = i % 2 === 0 ? [16, 624] : [624, 16];
        await shop.mouse.move(2 * from, 2 * y);
        await shop.mouse.move(2 * to, 2 * y, { steps: 30 });
        if (i === 1) await shot(shop, 'game-barrido');
      }
      await shop.waitForTimeout(250);
      await shot(shop, 'game-columna');
      // Los tres botones esperando (reloj tramado) y el tooltip del que se recarga.
      await shop.waitForTimeout(1500);
      await hoverGamePoint(shop, 'ability_all_on_red');
      await shop.waitForTimeout(250);
      await shot(shop, 'game-habilidades');
      await shop.close();
    }

    if (wants('eventos')) {
      // ---- Eventos (Hito 6) --------------------------------------------------------------------
      const ev = await open(2);
      await act(ev, 'shopDemo');
      await ev.waitForTimeout(1000);
      // El Crupier cruza por la baranda con su globo; clickearlo da un giro y abre la Rueda.
      await act(ev, 'summonDealer');
      await ev.waitForTimeout(2500);
      await shot(ev, 'game-crupier');
      await catchDealer(ev);
      await ev.waitForTimeout(1600);
      await shot(ev, 'game-rueda');
      await clickGamePoint(ev, 'wheel_odds');
      await ev.waitForTimeout(300);
      await shot(ev, 'game-rueda-prob');
      await clickGamePoint(ev, 'wheel_odds');
      await ev.waitForTimeout(150);
      await clickGamePoint(ev, 'wheel_button');
      await ev.waitForTimeout(1200);
      await shot(ev, 'game-rueda-girando');
      await ev.waitForTimeout(4000);
      await shot(ev, 'game-rueda-premio');
      await clickGamePoint(ev, 'wheel_button');
      await ev.waitForTimeout(700);
      await shot(ev, 'game-rueda-cobrada');
      // La Ficha Dorada (al doble, con brillitos) y lo que pasa al agarrarla.
      await ev.waitForTimeout(2000);
      await act(ev, 'spawnChip');
      await ev.waitForTimeout(700);
      await shot(ev, 'game-ficha');
      await clickGamePoint(ev, 'chip');
      await ev.waitForTimeout(450);
      await shot(ev, 'game-ficha-premio');
      await ev.waitForTimeout(2500);
      // Hora Feliz, Frenesí y Click Furioso a la vez: tres carteles con su cuenta.
      await act(ev, 'eventBuffs');
      await clickGamePoint(ev, 'ability_happy_hour');
      await ev.waitForTimeout(600);
      await shot(ev, 'game-frenesi');
      await hears(ev, 'chase', 'el Frenesí');
      // Los huevos que caen durante el Frenesí llevan pegado su multiplicador (brillo dorado y "×N").
      await clicks(ev, 'mom', 3, 200);
      await ev.waitForTimeout(700);
      await shot(ev, 'game-frenesi-huevos');
      // El huevo gordo (cada 10 de la barra): el contador en 9/10, el golpe al caer y ya en la mesa.
      await act(ev, 'fatEgg');
      await ev.waitForTimeout(500);
      await clickGamePoint(ev, 'mom');
      await ev.waitForTimeout(520);
      await shot(ev, 'game-huevo-gordo-cae');
      await ev.waitForTimeout(1500);
      await shot(ev, 'game-huevo-gordo');
      // Abrir un huevo cumple varios logros de golpe: el primero y después el resumen.
      await openAndCollect(ev);
      await ev.waitForTimeout(300);
      await shot(ev, 'game-logro');
      await ev.waitForTimeout(3200);
      await shot(ev, 'game-logros-resumen');
      await clickGamePoint(ev, 'catdex');
      await ev.waitForTimeout(400);
      await clickGamePoint(ev, 'catdex_tab_achievements');
      await ev.waitForTimeout(250);
      await shot(ev, 'game-catdex-logros');
      await ev.close();
      // La pausa: con una tarjeta o la Rueda abierta los buffs no se gastan, y al cerrar siguen.
      const pa = await open(2);
      const buffMs = (): Promise<number> =>
        pa.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.buffMs());
      const checkPause = async (what: string, name: string): Promise<void> => {
        const before = await buffMs();
        await pa.waitForTimeout(1500);
        await shot(pa, name);
        const after = await buffMs();
        if (before <= 0 || after !== before)
          errors.push(`[eventos] ${what} no congela los buffs (${before} → ${after} ms)`);
      };
      await act(pa, 'eventBuffs');
      await clicks(pa, 'mom', 2, 300);
      await pa.waitForTimeout(700);
      await openFirstEgg(pa);
      await waitForCard(pa);
      await checkPause('la tarjeta', 'game-pausa-tarjeta');
      const held = await buffMs();
      await clickGamePoint(pa, 'card');
      await pa.waitForTimeout(700);
      await shot(pa, 'game-pausa-sigue');
      if ((await buffMs()) >= held)
        errors.push('[eventos] al cerrar la tarjeta los buffs no siguen');
      await act(pa, 'freeSpin');
      await pa.waitForTimeout(1600);
      await checkPause('la Rueda', 'game-pausa-rueda');
      await pa.close();
    }

    // ---- La intro y el final (Hito 9) ---------------------------------------------------------
    // Jugados de verdad, click a click, hasta que se ve el juego: en los dos idiomas y con "Reducir efectos". Cada
    // lámina junta cómo termina cada paso.
    interface Story {
      id: 'intro' | 'ending';
      /** Con qué nombre se guardan las láminas. */
      name: string;
      pages: readonly { id: string; steps: readonly unknown[] }[];
      /** Qué canciones suenan, en orden: '' es silencio. */
      songs: string;
      /** En qué momentos de cada paso (ms) se saca una foto de lo que se mueve. */
      moves: Partial<Record<string, readonly number[]>>;
    }
    const INTRO: Story = {
      id: 'intro',
      name: 'intro',
      pages: INTRO_PAGES,
      songs: 'lounge (de lejos) > lounge > baron',
      moves: {
        street1: [500, 2300],
        hall1: [1200],
        lever1: [1500, 2400],
        lever4: [1300],
        chips1: [1700],
        chips3: [1500],
        shadow1: [1500, 2600],
        shadow3: [450],
        blackjack1: [600],
        blackjack3: [1100],
        contract2: [1500, 2700],
        locked1: [1300],
        locked2: [700],
      },
    };
    const ENDING: Story = {
      id: 'ending',
      name: 'fin',
      pages: ENDING_PAGES,
      songs: 'baron >  > dawn',
      moves: {
        trick2: [200, 420, 1100],
        trick3: [900, 1500, 2300, 3200],
        silence1: [400, 2200, 3900],
        silence3: [900, 1150, 1900],
        door1: [1000, 1700, 2500],
        door2: [700, 1000, 1700],
        door3: [900, 2500, 4300],
        dawn2: [900, 2400, 4500, 5400],
        together1: [600, 1700],
        together3: [700, 1600],
      },
    };
    const tell = async (story: Story, kind: 'es' | 'en' | 'reducido'): Promise<void> => {
      const pi = await open(1, {
        locale: kind === 'en' ? 'en-US' : 'es-ES',
        calm: kind === 'reducido',
      });
      const ready = `${story.id}_ready`;
      if (story.id === 'ending') {
        await act(pi, 'endingDemo');
        await waitForScene(pi);
      }
      const now = (): Promise<number> =>
        pi.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      await act(pi, story.id);
      await waitForPoint(pi, story.id, true);
      const [settled, moving]: [Buffer[], Buffer[]] = [[], []];
      const songs: string[] = [];
      for (const { id, steps } of story.pages) {
        for (const step of steps.keys()) {
          if (step > 0) await waitForPoint(pi, ready, false);
          const moves = kind === 'es' ? story.moves[`${id}${step + 1}`] : undefined;
          if (moves) moving.push(...(await framesAt(pi, await now(), moves)));
          else {
            // Apurarse termina el texto, pero no saltea lo que se está moviendo.
            await pi.waitForTimeout(400);
            await clickGamePoint(pi, story.id);
            if (id === 'lever' && step === 0) await clickGamePoint(pi, story.id);
          }
          await waitForPoint(pi, ready);
          settled.push(await pi.screenshot());
          const song = await pi.evaluate(() =>
            (window as unknown as { __gc: SnapHooks }).__gc.music(),
          );
          if (song !== songs.at(-1)) songs.push(song);
          await clickGamePoint(pi, story.id);
        }
        // La página termina de irse y se da vuelta.
        if (id !== story.pages.at(-1)?.id) await waitForPoint(pi, ready, false);
      }
      const ending: Buffer[] = [];
      if (kind === 'es') ending.push(...(await framesAt(pi, await now(), [500, 1100, 1800, 2350])));
      await waitForPoint(pi, story.id, false);
      await pi.waitForTimeout(500);
      ending.push(await pi.screenshot());
      const layers = await pi.evaluate(() => document.querySelectorAll('[class^=gc-intro]').length);
      if (layers > 0) errors.push(`[${story.name} ${kind}] quedaron dibujos sobre el juego`);
      if (songs.join(' > ') !== story.songs)
        errors.push(`[${story.name} ${kind}] la música fue ${songs.join(' > ')}`);
      await hears(pi, 'lounge', `después de ${story.name}`);
      if (story.id === 'intro') await clickGamePoint(pi, 'mom');
      await pi.waitForTimeout(250);
      ending.push(await pi.screenshot());
      await pi.close();
      // Las láminas se arman al final: tardan, y mientras tanto la historia seguiría.
      const name =
        kind === 'es' ? story.name : kind === 'en' ? `en-${story.name}` : `${story.name}-reducido`;
      await saveStrip(settled, 4, `${name}-paginas`);
      await saveStrip(ending, kind === 'es' ? 3 : 2, `${name}-final`);
      if (moving.length > 0) await saveStrip(moving, 4, `${name}-tira`);
    };
    if (wants('menu')) {
      const saved = (p: Page): Promise<{ introSeen: boolean; momClicks: number }> =>
        p.evaluate(() => {
          const { state } = JSON.parse(localStorage.getItem('gamble-cats/save') ?? '{}') as {
            state: { introSeen: boolean; stats: { momClicks: number } };
          };
          return { introSeen: state.introSeen, momClicks: state.stats.momClicks };
        });
      const layers = (p: Page): Promise<number> =>
        p.evaluate(() => document.querySelectorAll('[class^=gc-intro]').length);
      const now = (p: Page): Promise<number> =>
        p.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      const buffs = (p: Page): Promise<number> =>
        p.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.buffMs());

      // Alguien nuevo: Jugar sigue en la intro sin corte. Después se borra la partida desde el menú y vuelve a empezar.
      const fresh = async (): Promise<void> => {
        const nu = await open(2, { menu: true });
        await nu.waitForTimeout(400);
        await shot(nu, 'menu-nuevo');
        await clickGamePoint(nu, 'menu_play');
        const strip = await framesAt(nu, await now(nu), [120, 450, 750, 1500]);
        await saveStrip(strip, 2, 'menu-tira-intro');
        await hears(nu, 'lounge (de lejos)', 'la intro desde el menú');
        await clickGamePoint(nu, 'intro_skip');
        await waitForScene(nu);
        await nu.reload();
        await waitForPoint(nu, 'menu_new');
        await clickGamePoint(nu, 'menu_new');
        await nu.waitForTimeout(400);
        await shot(nu, 'menu-partida-nueva');
        await clickGamePoint(nu, 'erase_yes');
        await waitForPoint(nu, 'erase_sure_yes');
        await nu.waitForTimeout(300);
        await clickGamePoint(nu, 'erase_sure_yes');
        await waitForPoint(nu, 'intro');
        if ((await saved(nu)).introSeen) errors.push('[menú] la partida nueva no empezó de cero');
        await nu.close();
      };

      // Con la partida empezada, en cada idioma: volver desde Ajustes, los ajustes sobre la calle, y entrar otra vez.
      const back = async (kind: 'es' | 'en' | 'reducido'): Promise<void> => {
        const me = await open(kind === 'es' ? 2 : 1, {
          locale: kind === 'en' ? 'en-US' : 'es-ES',
          calm: kind === 'reducido',
        });
        const name = (id: string): string =>
          kind === 'es' ? `menu-${id}` : kind === 'en' ? `menu-en-${id}` : `menu-reducido-${id}`;
        await act(me, 'debtDemo');
        await waitForScene(me);
        await act(me, 'eventBuffs');
        await clicks(me, 'mom', 3);
        await clickGamePoint(me, 'settings');
        await me.waitForTimeout(400);
        await shot(me, name('ajustes-juego'));
        await clickGamePoint(me, 'settings_menu');
        await waitForPoint(me, 'menu_play');
        await me.waitForTimeout(700);
        const left = await buffs(me);
        const { momClicks } = await saved(me);
        await shot(me, name('continuar'));
        await hears(me, 'lounge (de lejos)', 'el menú');
        await clickGamePoint(me, 'menu_settings');
        await me.waitForTimeout(400);
        await shot(me, name('ajustes'));
        await clickGamePoint(me, 'settings_close');
        await me.waitForTimeout(300);
        if (Math.abs((await buffs(me)) - left) > 1)
          errors.push(`[menú ${kind}] el tiempo siguió corriendo`);
        if (kind === 'reducido') {
          // Guardar una copia y cargarla sin salir del menú: avisa en el botón y sigue siendo la misma partida.
          const press = async (point: string): Promise<void> => {
            await waitForPoint(me, point);
            await me.waitForTimeout(350);
            await clickGamePoint(me, point);
          };
          await press('menu_settings');
          await press('settings_save_copy');
          const code = await me.locator('.gc-field').inputValue();
          await press('copy_no');
          await press('settings_load_copy');
          await me.locator('.gc-field').fill(code);
          await press('copy_ok');
          await press('copy_confirm_ok');
          await waitForPoint(me, 'copy_confirm_ok', false);
          await me.waitForTimeout(400);
          await shot(me, name('copia'));
        }
        if (kind === 'en') {
          // Cambiar el idioma ahí mismo, y mirar la intro sin salir del menú.
          await clickGamePoint(me, 'menu_lang_es');
          await me.waitForTimeout(400);
          await shot(me, 'menu-cambio-idioma');
          await clickGamePoint(me, 'menu_settings');
          await me.waitForTimeout(400);
          await clickGamePoint(me, 'settings_intro');
          await waitForPoint(me, 'intro');
          await me.waitForTimeout(600);
          await clickGamePoint(me, 'intro_skip');
          await waitForPoint(me, 'intro', false);
          await me.waitForTimeout(900);
          await shot(me, 'menu-tras-intro');
        }
        await clickGamePoint(me, 'menu_play');
        const strip = await framesAt(me, await now(me), [350, 700, 1050, 1500, 1800, 2400]);
        await waitForPoint(me, 'mom');
        await me.waitForTimeout(500);
        await saveStrip(strip, 3, name('entrar'));
        if ((await layers(me)) > 0) errors.push(`[menú ${kind}] quedaron dibujos sobre el juego`);
        await clicks(me, 'mom', 2);
        await act(me, 'save');
        if ((await saved(me)).momClicks < momClicks + 2)
          errors.push(`[menú ${kind}] Continuar no siguió con la partida`);
        await me.close();
      };

      // Con el final visto es de mañana, y la puerta ya está abierta.
      const morning = async (): Promise<void> => {
        const mo = await open(2);
        await act(mo, 'endingDemo');
        await waitForScene(mo);
        await act(mo, 'ending');
        await waitForPoint(mo, 'ending');
        await mo.waitForTimeout(400);
        await clickGamePoint(mo, 'ending_skip');
        await waitForPoint(mo, 'ending', false);
        await act(mo, 'menu');
        await waitForPoint(mo, 'menu_play');
        await mo.waitForTimeout(900);
        await shot(mo, 'menu-manana');
        await hears(mo, 'dawn', 'el menú de la mañana');
        await clickGamePoint(mo, 'menu_play');
        await saveStrip(
          await framesAt(mo, await now(mo), [350, 700, 1050, 1300]),
          2,
          'menu-manana-entrar',
        );
        await mo.waitForTimeout(500);
        await mo.close();
      };
      await Promise.all([fresh(), back('es')]);
      await Promise.all([back('en'), back('reducido')]);
      await morning();
    }

    if (wants('intro')) {
      // Sale sola en una partida nueva, y una sola vez.
      const firstTime = async (): Promise<void> => {
        const nu = await open(1, { menu: true });
        await clickGamePoint(nu, 'menu_play');
        const seen = (): Promise<boolean> =>
          nu.evaluate(() => {
            const { state } = JSON.parse(
              localStorage.getItem('gamble-cats/save') ?? '{"state":{}}',
            ) as {
              state: { introSeen?: boolean };
            };
            return state.introSeen === true;
          });
        await waitForPoint(nu, 'intro');
        if (await seen()) errors.push('[intro] se dio por vista antes de mostrarla');
        await nu.waitForTimeout(600);
        await clickGamePoint(nu, 'intro_skip');
        await waitForScene(nu);
        if (!(await seen())) errors.push('[intro] saltarla no quedó guardado');
        await nu.waitForTimeout(1200);
        await shot(nu, 'intro-partida-nueva');
        await nu.reload();
        await waitForPoint(nu, 'menu_play');
        await nu.close();
      };
      await Promise.all([
        tell(INTRO, 'es'),
        tell(INTRO, 'en'),
        tell(INTRO, 'reducido'),
        firstTime(),
      ]);
    }

    if (wants('final')) {
      // Desde la puerta: con todo pagado te esperan para la última mano. Después del final queda abierta, el Crupier
      // lo explica, el Barón está en el Catdex y Ajustes ofrece verlo otra vez.
      const after = async (lang: 'es' | 'en'): Promise<void> => {
        const fi = await open(1, { locale: lang === 'es' ? 'es-ES' : 'en-US' });
        const name = (id: string): string => (lang === 'es' ? `game-${id}` : `game-en-${id}`);
        const seen = (): Promise<boolean> =>
          fi.evaluate(() => {
            const gc = window as unknown as { __gc: { actions: Record<string, () => void> } };
            gc.__gc.actions.save?.();
            const { state } = JSON.parse(localStorage.getItem('gamble-cats/save') ?? '{}') as {
              state: { endingSeen: boolean };
            };
            return state.endingSeen;
          });
        await act(fi, 'endingDemo');
        await waitForScene(fi);
        await fi.waitForTimeout(500);
        const doors = [await fi.screenshot()];
        await clickGamePoint(fi, 'exit_door');
        await fi.waitForTimeout(400);
        doors.push(await fi.screenshot());
        await clickGamePoint(fi, 'debt_ending');
        await waitForPoint(fi, 'ending');
        if (await seen()) errors.push(`[final ${lang}] se dio por visto antes de mostrarlo`);
        await fi.waitForTimeout(400);
        await clickGamePoint(fi, 'ending_skip');
        const words: Buffer[] = [];
        for (let i = 0; i < 3; i++) {
          await waitForPoint(fi, 'guide');
          await fi.waitForTimeout(500);
          await clickGamePoint(fi, 'guide');
          await waitForPoint(fi, 'guide_ready');
          await fi.waitForTimeout(320);
          words.push(await fi.screenshot());
          await clickGamePoint(fi, 'guide');
        }
        await waitForPoint(fi, 'guide', false);
        if (!(await seen())) errors.push(`[final ${lang}] saltarlo no quedó guardado`);
        await clickGamePoint(fi, 'exit_door');
        await fi.waitForTimeout(400);
        doors.push(await fi.screenshot());
        await clickGamePoint(fi, 'debt_close');
        await clickGamePoint(fi, 'settings');
        await fi.waitForTimeout(400);
        doors.push(await fi.screenshot());
        await clickGamePoint(fi, 'settings_ending');
        await waitForPoint(fi, 'ending');
        await clickGamePoint(fi, 'ending_skip');
        await waitForPoint(fi, 'ending', false);
        await fi.waitForTimeout(900);
        await clickGamePoint(fi, 'catdex');
        await fi.waitForTimeout(400);
        words.push(await fi.screenshot());
        await clickGamePoint(fi, 'catdex_cell_baron');
        await fi.waitForTimeout(300);
        words.push(await fi.screenshot());
        await fi.close();
        await saveStrip(doors, 2, name('final-puerta'));
        await saveStrip(words, 3, name('final-despues'));
      };
      await Promise.all([
        tell(ENDING, 'es'),
        tell(ENDING, 'en'),
        tell(ENDING, 'reducido'),
        after('es'),
        after('en'),
      ]);
    }

    if (wants('deuda')) {
      // ---- La deuda y el Barón Zarpas (Hito 9) ------------------------------------------------
      // En los dos idiomas: la presentación, la ventana, romper los candados y abonar al renacer.
      const story = async (lang: 'es' | 'en'): Promise<void> => {
        const de = await open(1, { locale: lang === 'es' ? 'es-ES' : 'en-US' });
        const name = (id: string): string => (lang === 'es' ? `game-${id}` : `game-en-${id}`);
        const check = (ok: boolean, what: string): void => {
          if (!ok) errors.push(`[deuda ${lang}] ${what}`);
        };
        const has = (point: string): Promise<boolean> =>
          de.evaluate(
            (n) => n in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {}),
            point,
          );
        const saved = (): Promise<{ notes: number; paid: number; money: number; chips: number }> =>
          de.evaluate(() => {
            const gc = window as unknown as { __gc: { actions: Record<string, () => void> } };
            gc.__gc.actions.save?.();
            const { state } = JSON.parse(localStorage.getItem('gamble-cats/save') ?? '{}') as {
              state: { debt: { notes: number; paid: string }; money: string; chips: number };
            };
            const { notes, paid } = state.debt;
            return { notes, paid: Number(paid), money: Number(state.money), chips: state.chips };
          });
        const now = (): Promise<number> =>
          de.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
        let frames: Buffer[] = [];
        let withBaron = 0;
        /** Deja que termine la frase, le saca una foto y sigue. */
        const hear = async (times: number): Promise<void> => {
          for (let i = 0; i < times; i++) {
            await waitForPoint(de, 'guide');
            await de.waitForTimeout(700);
            if (!(await has('guide_ready'))) await clickGamePoint(de, 'guide');
            await waitForPoint(de, 'guide_ready');
            await de.waitForTimeout(320);
            frames.push(await de.screenshot());
            const song = await de.evaluate(() =>
              (window as unknown as { __gc: SnapHooks }).__gc.music(),
            );
            if (song === 'baron') withBaron++;
            await clickGamePoint(de, 'guide');
          }
          await waitForPoint(de, 'guide', false);
        };

        // El Crupier cuenta lo de la deuda, y el Barón se presenta.
        await act(de, 'debtVisit');
        await waitForScene(de);
        await hear(3);
        await saveStrip(frames, 2, name('deuda-presentacion'));

        // La ventana: abonar una parte nunca pierde nada.
        await act(de, 'debtDemo');
        await waitForScene(de);
        await de.waitForTimeout(400);
        await shot(de, name('deuda-puerta'));
        await clickGamePoint(de, 'exit_door');
        await de.waitForTimeout(400);
        await shot(de, name('deuda'));
        const before = await saved();
        await clickGamePoint(de, 'debt_pay_50');
        await de.waitForTimeout(1100);
        await shot(de, name('deuda-abono'));
        const after = await saved();
        check(after.paid > before.paid && after.money < before.money, 'el abono no se anotó');
        check(after.notes === 1, 'abonar una parte terminó el pagaré');
        // Con dinero de sobra: el pagaré se termina, cae el candado y viene el Barón.
        await act(de, 'fundNote');
        await de.waitForTimeout(300);
        await shot(de, name('deuda-alcanza'));
        await clickGamePoint(de, 'debt_pay_100');
        const t0 = await now();
        await saveStrip(
          await framesAt(de, t0, [120, 420, 1000, 1330, 1520, 1700, 1900, 2300, 2700]),
          3,
          name('candado-tira'),
        );
        check((await saved()).chips === before.chips + 50, 'faltan las fichas del pagaré');
        frames = [];
        await hear(2);
        await act(de, 'payNote');
        await hear(2);
        await shot(de, name('deuda-rendija'));
        await act(de, 'payNote');
        await hear(2);
        await act(de, 'payNote');
        await hear(3);
        await saveStrip(frames, 3, name('baron'));
        check(withBaron >= 5, `el Barón habló con su música ${withBaron} veces`);
        await hears(de, 'lounge', 'cuando se va el Barón');
        await clickGamePoint(de, 'exit_door');
        await de.waitForTimeout(400);
        await shot(de, name('deuda-pagada'));
        check((await saved()).notes === 5, 'la deuda no quedó pagada');
        await clickGamePoint(de, 'debt_close');

        // Antes de renacer se ofrece abonar lo que sobra. En español alcanza para terminar el pagaré; en
        // inglés, se destilda.
        await act(de, 'debtDemo');
        await waitForScene(de);
        await act(de, 'readyRebirth');
        await waitForScene(de);
        if (lang === 'es') {
          await act(de, 'fundNote');
          await de.waitForTimeout(300);
          await shot(de, 'game-deuda-puerta-lista');
        }
        const owed = await saved();
        await clickGamePoint(de, 'rebirth');
        await waitForPoint(de, 'vip_exchange');
        await de.waitForTimeout(1900);
        await clickGamePoint(de, 'vip_exchange');
        await de.waitForTimeout(300);
        await clickGamePoint(de, 'exchange_action');
        await de.waitForTimeout(300);
        await shot(de, name('deuda-renacer'));
        if (lang === 'en') await clickGamePoint(de, 'rebirth_confirm_debt');
        await clickGamePoint(de, 'rebirth_confirm_yes');
        await waitForPoint(de, 'vip_exchange', false);
        await waitForPoint(de, 'vip_close');
        await de.waitForTimeout(1500);
        const reborn = await saved();
        const notes = owed.notes + (lang === 'es' ? 1 : 0);
        check(reborn.notes === notes, `pagarés al renacer: ${owed.notes} → ${reborn.notes}`);
        check(lang === 'es' || reborn.paid === owed.paid, 'destildado, igual abonó');
        if (lang === 'es') {
          // El candado se rompe recién al volver del Árbol, después del estreno de la Sala VIP.
          check(!(await has('guide')), 'el Barón habla encima del Árbol');
          await clickGamePoint(de, 'vip_close');
          frames = [];
          await hear(2);
          await saveStrip(frames, 2, 'game-deuda-tras-renacer');
        }

        if (lang === 'es') {
          // Con "Reducir efectos": el candado desaparece, sin temblores ni deslizamientos.
          await act(de, 'debtDemo');
          await waitForScene(de);
          await clickGamePoint(de, 'settings');
          await de.waitForTimeout(400);
          await clickGamePoint(de, 'settings_reduce');
          await clickGamePoint(de, 'settings_close');
          await de.waitForTimeout(400);
          await act(de, 'payNote');
          await waitForPoint(de, 'guide_ready');
          await shot(de, 'game-deuda-reducido');
          await hear(2);
        }
        await de.close();
      };
      await Promise.all([story('es'), story('en')]);
    }

    if (wants('renacer')) {
      // ---- Renacer y Árbol Cósmico (Hito 7) -------------------------------------------------------
      // A 1×: el árbol tiene mucho texto chico y así se ve píxel por píxel.
      const rb = await open(1);
      // Desde el principio: apagado y con candado. Al alcanzar, el candado salta y baja el aviso.
      await rb.waitForTimeout(300);
      await shot(rb, 'game-renacer-candado');
      await act(rb, 'almostRebirth');
      await clicks(rb, 'mom', 12);
      await rb.waitForTimeout(800);
      await openAndCollect(rb);
      await rb.waitForTimeout(220);
      await shot(rb, 'game-renacer-candado-salta');
      // Primero termina de pasar el cartel del logro "Primer huevo".
      await rb.waitForTimeout(3300);
      await shot(rb, 'game-renacer-aviso');
      await act(rb, 'reset');
      await act(rb, 'skipGuide');
      await waitForScene(rb);
      await act(rb, 'readyRebirth');
      // Un huevo sin abrir en el piso: la confirmación avisa que no cuenta para el canje.
      await clicks(rb, 'mom', 12);
      await rb.waitForTimeout(800);
      await shot(rb, 'game-renacer-boton');
      // Al abrirlo: el casino se oscurece, aparece el tapete, crece la ruleta y salen las ramas.
      await clickGamePoint(rb, 'rebirth');
      const st0 = await rb.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      await saveStrip(
        await framesAt(rb, st0, [60, 200, 340, 480, 620, 760, 900, 1150, 1400, 1800]),
        5,
        'salon-tira',
      );
      await rb.waitForTimeout(300);
      await shot(rb, 'game-salon');
      await clickGamePoint(rb, 'vip_node_feline_legacy');
      await rb.waitForTimeout(250);
      await shot(rb, 'game-salon-nodo');
      await clickGamePoint(rb, 'vip_blank');
      await clickGamePoint(rb, 'vip_exchange');
      await rb.waitForTimeout(300);
      await shot(rb, 'game-renacer-canje');
      await clicks(rb, 'exchange_scroll_down', 8, 60);
      await rb.waitForTimeout(150);
      await shot(rb, 'game-renacer-canje-abajo');
      await clickGamePoint(rb, 'exchange_action');
      await rb.waitForTimeout(300);
      await shot(rb, 'game-renacer-confirmacion');
      // La animación: oro tramado, Mamá brillando, fichas al contador y el Árbol Cósmico otra vez.
      await clickGamePoint(rb, 'rebirth_confirm_yes');
      const rt0 = await rb.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      await saveStrip(
        await framesAt(
          rb,
          rt0,
          [60, 170, 280, 700, 1500, 2380, 2490, 2600, 2750, 3200, 3700, 4400],
        ),
        4,
        'renacer-tira',
      );
      await rb.waitForTimeout(2800);
      await shot(rb, 'game-renacer-salon');
      // Con fichas de sobra (el truco rehace las escenas: se cierra y se vuelve a abrir el árbol):
      // comprar en tres ramas y mirar un nodo bloqueado.
      await clickGamePoint(rb, 'vip_close');
      await rb.waitForTimeout(1000);
      await act(rb, 'richChips');
      await waitForScene(rb);
      await clickGamePoint(rb, 'rebirth');
      await rb.waitForTimeout(2000);
      for (const [id, times] of [
        ['feline_legacy', 3],
        ['seed_money', 2],
        ['veteran_mom', 1],
        ['feline_strength', 2],
        ['generous_nest', 1],
      ] as const) {
        await clickGamePoint(rb, `vip_node_${id}`);
        await rb.waitForTimeout(150);
        await clicks(rb, 'vip_buy', times, 150);
      }
      await rb.waitForTimeout(900);
      await clickGamePoint(rb, 'vip_node_inherited_paw');
      await rb.waitForTimeout(250);
      await shot(rb, 'game-salon-compra');
      await clickGamePoint(rb, 'vip_node_eternal_combo');
      await rb.waitForTimeout(250);
      await shot(rb, 'game-salon-bloqueado');
      // En inglés: el árbol, el Canje y la confirmación (los textos más largos).
      await clickGamePoint(rb, 'vip_close');
      await rb.waitForTimeout(1000);
      await clickGamePoint(rb, 'settings');
      await rb.waitForTimeout(400);
      await clickGamePoint(rb, 'settings_lang_en');
      await waitForScene(rb);
      await rb.waitForTimeout(300);
      // Los ajustes se cierran deslizándose y tapan el botón de Renacer mientras tanto.
      await clickGamePoint(rb, 'settings_close');
      await rb.waitForTimeout(400);
      await act(rb, 'readyRebirth');
      await waitForScene(rb);
      await clickGamePoint(rb, 'rebirth');
      await rb.waitForTimeout(2000);
      await clickGamePoint(rb, 'vip_node_golden_glow');
      await rb.waitForTimeout(250);
      await shot(rb, 'game-en-salon');
      await clickGamePoint(rb, 'vip_blank');
      await clickGamePoint(rb, 'vip_exchange');
      await rb.waitForTimeout(300);
      await shot(rb, 'game-en-renacer-canje');
      await clickGamePoint(rb, 'exchange_action');
      await rb.waitForTimeout(300);
      await shot(rb, 'game-en-renacer-confirmacion');
      await rb.close();
    }

    if (wants('casino')) {
      // ---- La Sala VIP (Hito 8): la puerta, el telón y las mesas ------------------------------
      const cs = await open(1);
      await act(cs, 'shopDemo');
      await waitForScene(cs);
      await act(cs, 'readyRebirth');
      await waitForScene(cs);
      // Cerrada: las cortinas se sacuden y dice cómo abrirla.
      await clickGamePoint(cs, 'lounge_door');
      await cs.waitForTimeout(500);
      await shot(cs, 'game-puerta-cerrada');
      // Renacer de verdad: el Árbol muestra el Rasca y Gana de regalo y, al cerrarlo, se abre la puerta.
      await clickGamePoint(cs, 'rebirth');
      await waitForPoint(cs, 'vip_node_scratch_table');
      await cs.waitForTimeout(300);
      await clickGamePoint(cs, 'vip_node_scratch_table');
      await cs.waitForTimeout(250);
      await shot(cs, 'game-salon-regalo-cerrado');
      await clickGamePoint(cs, 'vip_blank');
      await clickGamePoint(cs, 'vip_exchange');
      await cs.waitForTimeout(300);
      await clickGamePoint(cs, 'exchange_action');
      await cs.waitForTimeout(300);
      await clickGamePoint(cs, 'rebirth_confirm_yes');
      await cs.waitForTimeout(3800);
      await shot(cs, 'game-puerta-espera');
      await waitForPoint(cs, 'vip_node_scratch_table');
      await cs.waitForTimeout(1500);
      await clickGamePoint(cs, 'vip_node_scratch_table');
      await cs.waitForTimeout(250);
      await shot(cs, 'game-salon-mesa');
      await clickGamePoint(cs, 'vip_close');
      const door0 = await cs.evaluate(() =>
        (window as unknown as { __gc: SnapHooks }).__gc.clock(),
      );
      await saveStrip(
        await framesAt(cs, door0, [500, 900, 1300, 1700, 1900, 2100, 2350, 2700]),
        4,
        'puerta-tira',
      );
      await cs.waitForTimeout(800);
      await shot(cs, 'game-puerta-regalo');
      // Entrar: se cierra el telón, se abre en la sala y la tela de la mesa nueva vuela.
      await clickGamePoint(cs, 'lounge_door');
      const room0 = await cs.evaluate(() =>
        (window as unknown as { __gc: SnapHooks }).__gc.clock(),
      );
      await saveStrip(
        await framesAt(cs, room0, [200, 320, 550, 700, 850, 1500, 1800, 2100]),
        4,
        'sala-tira',
      );
      await waitForLounge(cs);
      await hoverGamePoint(cs, 'lounge_ui_dice');
      await cs.waitForTimeout(700);
      await shot(cs, 'game-sala');
      await clickGamePoint(cs, 'lounge_ui_scratch');
      await cs.waitForTimeout(700);
      await shot(cs, 'game-sala-mesa');
      await clickGamePoint(cs, 'table_ui_close');
      // Ya sin la jugada gratis: la mesa esperando.
      await act(cs, 'casinoDemo');
      await waitForScene(cs);
      await cs.waitForTimeout(500);
      await enterLounge(cs);
      await act(cs, 'tableWaiting');
      await cs.waitForTimeout(600);
      await shot(cs, 'game-sala-espera');
      // De vuelta en el escenario: la luz de esa mesa es un reloj.
      await leaveLounge(cs);
      await shot(cs, 'game-casino-espera');
      await act(cs, 'freePlay');
      await cs.waitForTimeout(400);
      await shot(cs, 'game-casino-gratis');
      await enterLounge(cs);
      await shot(cs, 'game-sala-gratis');
      // Volver a cargar una partida con la sala abierta no la deja trabada.
      await act(cs, 'casinoDemo');
      await waitForScene(cs);
      await cs.waitForTimeout(500);
      await shot(cs, 'game-casino');
      // En inglés (los textos más largos).
      await clickGamePoint(cs, 'settings');
      await cs.waitForTimeout(400);
      await clickGamePoint(cs, 'settings_lang_en');
      await waitForScene(cs);
      await clickGamePoint(cs, 'settings_close');
      await cs.waitForTimeout(400);
      await enterLounge(cs);
      await shot(cs, 'game-en-sala');
      await cs.close();
    }

    if (wants('rasca')) {
      // ---- Rasca y Gana (Hito 8) --------------------------------------------------------------
      const rs = await open(1);
      await act(rs, 'casinoDemo');
      await waitForScene(rs);
      await openScratch(rs);
      await shot(rs, 'game-rasca');
      // Apostar y raspar de verdad: arrastrar la moneda por las dos primeras casillas.
      await clickGamePoint(rs, 'table_ui_bet_25');
      await rs.waitForTimeout(600);
      const from = await pagePoint(rs, 'table_ui_cell_0');
      await rs.mouse.move(from.x - 14, from.y + 8);
      await rs.mouse.down();
      for (const [dx, dy] of [
        [10, -10],
        [16, 8],
        [44, -8],
        [52, 8],
        [66, -4],
      ] as const) {
        await rs.mouse.move(from.x + dx, from.y + dy, { steps: 4 });
      }
      await shot(rs, 'game-rasca-raspando');
      await rs.mouse.up();
      // "Raspar todo" abre lo que falta y cobra.
      await clickGamePoint(rs, 'table_ui_all');
      await rs.waitForTimeout(2300);
      await shot(rs, 'game-rasca-resultado');
      const claimed = await rs.evaluate(
        () => 'table_ui_all' in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {}),
      );
      if (claimed) errors.push('[rasca] la tarjeta no se terminó de raspar');
      await clickGamePoint(rs, 'table_ui_close');
      await rs.waitForTimeout(300);
      await leaveLounge(rs);
      // El Crupier, con una mesa, puede regalar una jugada en ella (la otra mitad trae un giro).
      await act(rs, 'dealerTable');
      await rs.waitForTimeout(2500);
      await shot(rs, 'game-casino-crupier');
      await catchDealer(rs, 'dealerTable');
      await rs.waitForTimeout(1500);
      await shot(rs, 'game-rasca-crupier');
      await clickGamePoint(rs, 'table_ui_close');
      await rs.waitForTimeout(300);
      // Una tarjeta con premio grande sin cobrar: la ventana la retoma y lo festeja.
      await act(rs, 'casinoDemo');
      await waitForScene(rs);
      await act(rs, 'luckyCard');
      await openScratch(rs);
      await clickGamePoint(rs, 'table_ui_all');
      const win0 = await rs.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      await saveStrip(
        await framesAt(rs, win0, [300, 700, 1150, 1450, 1600, 1800, 2200, 2900]),
        4,
        'rasca-tira',
      );
      await shot(rs, 'game-rasca-premio');
      await clickGamePoint(rs, 'table_ui_close');
      await rs.waitForTimeout(300);
      // Con una jugada gratis se puede jugar aunque la mesa esté esperando.
      await act(rs, 'freePlay');
      await act(rs, 'tableWaiting');
      await clickGamePoint(rs, 'lounge_ui_scratch');
      await rs.waitForTimeout(700);
      await shot(rs, 'game-rasca-gratis');
      await clickGamePoint(rs, 'table_ui_close');
      await rs.waitForTimeout(300);
      await leaveLounge(rs);
      // En inglés (los textos más largos).
      await clickGamePoint(rs, 'settings');
      await rs.waitForTimeout(400);
      await clickGamePoint(rs, 'settings_lang_en');
      await waitForScene(rs);
      await clickGamePoint(rs, 'settings_close');
      await rs.waitForTimeout(400);
      await openScratch(rs);
      await shot(rs, 'game-en-rasca');
      await rs.close();
    }

    if (wants('tragamonedas')) {
      // ---- Tragamonedas (Hito 8) --------------------------------------------------------------
      const sl = await open(1);
      const clock = () =>
        sl.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      const openSlots = async (): Promise<void> => {
        await clickGamePoint(sl, 'lounge_ui_slots');
        await sl.waitForTimeout(600);
      };
      const closeTable = async (): Promise<void> => {
        await clickGamePoint(sl, 'table_ui_close');
        await sl.waitForTimeout(250);
      };
      await act(sl, 'slotsDemo');
      await waitForScene(sl);
      // Su nodo en el Árbol Cósmico.
      await clickGamePoint(sl, 'rebirth');
      await waitForPoint(sl, 'vip_node_slots_table');
      await sl.waitForTimeout(300);
      await clickGamePoint(sl, 'vip_node_slots_table');
      await sl.waitForTimeout(300);
      await shot(sl, 'game-salon-tragamonedas');
      await clickGamePoint(sl, 'vip_close');
      await waitForPoint(sl, 'vip_node_slots_table', false);
      await sl.waitForTimeout(800);
      await enterLounge(sl);
      await shot(sl, 'game-sala-tragamonedas');
      await openSlots();
      await shot(sl, 'game-tragamonedas');
      // Apostar de verdad: la palanca, los rodillos girando y frenando.
      await clickGamePoint(sl, 'table_ui_bet_25');
      const spin0 = await clock();
      await saveStrip(
        await framesAt(sl, spin0, [60, 160, 420, 700, 1050, 1300, 1750, 2300]),
        4,
        'tragamonedas-tira',
      );
      await waitForReels(sl);
      const paid = await sl.evaluate(
        () =>
          (window as unknown as { __gc: SnapHooks }).__gc.points['table_ui_machine'] === undefined,
      );
      if (!paid) errors.push('[tragamonedas] la tirada no se cobró');
      await closeTable();
      await shot(sl, 'game-sala-tragamonedas-espera');
      // Tres tiradas a medias que la ventana retoma: nada, suspenso (dos campanas) y jackpot.
      await act(sl, 'slotsLose');
      await openSlots();
      await waitForReels(sl);
      await shot(sl, 'game-tragamonedas-nada');
      await closeTable();
      await act(sl, 'slotsTension');
      await openSlots();
      await sl.waitForTimeout(2100);
      await shot(sl, 'game-tragamonedas-suspenso');
      await waitForReels(sl);
      await shot(sl, 'game-tragamonedas-campanas');
      await closeTable();
      // El jackpot, apurado con un click en la máquina.
      await act(sl, 'slotsJackpot');
      await openSlots();
      await clickGamePoint(sl, 'table_ui_machine');
      const hurried0 = await clock();
      await waitForPoint(sl, 'table_ui_machine', false);
      if ((await clock()) - hurried0 > 1600) errors.push('[tragamonedas] el click no apuró');
      const win0 = await clock();
      await saveStrip(
        await framesAt(sl, win0, [60, 200, 400, 700, 1000, 1400, 2000, 2800]),
        4,
        'tragamonedas-jackpot-tira',
      );
      await shot(sl, 'game-tragamonedas-jackpot');
      await closeTable();
      await sl.waitForTimeout(3500); // se va el cartel del logro
      // La jugada gratis, en inglés (los textos más largos).
      await act(sl, 'slotsFree');
      await leaveLounge(sl);
      await clickGamePoint(sl, 'settings');
      await sl.waitForTimeout(400);
      await clickGamePoint(sl, 'settings_lang_en');
      await waitForScene(sl);
      await clickGamePoint(sl, 'settings_close');
      await sl.waitForTimeout(400);
      await enterLounge(sl);
      await openSlots();
      await shot(sl, 'game-en-tragamonedas');
      await sl.close();
    }

    if (wants('dados')) {
      // ---- Dados, Doble o Nada (Hito 8) -------------------------------------------------------
      const di = await open(1);
      const clock = () =>
        di.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      const points = () =>
        di.evaluate(() => Object.keys((window as unknown as { __gc: SnapHooks }).__gc.points));
      const openDice = async (): Promise<void> => {
        await clickGamePoint(di, 'lounge_ui_dice');
        await di.waitForTimeout(600);
      };
      const closeTable = async (): Promise<void> => {
        await clickGamePoint(di, 'table_ui_close');
        await di.waitForTimeout(250);
      };
      await act(di, 'diceDemo');
      await waitForScene(di);
      // Su nodo en el Árbol Cósmico (y Crupier Amigo, que ya se puede comprar).
      await clickGamePoint(di, 'rebirth');
      await waitForPoint(di, 'vip_node_dice_table');
      await di.waitForTimeout(300);
      await clickGamePoint(di, 'vip_node_dice_table');
      await di.waitForTimeout(300);
      await shot(di, 'game-salon-dados');
      await clickGamePoint(di, 'vip_close');
      await waitForPoint(di, 'vip_node_dice_table', false);
      await di.waitForTimeout(800);
      await enterLounge(di);
      await shot(di, 'game-sala-dados');
      await openDice();
      await shot(di, 'game-dados');
      // La tabla de pagos se despliega desde "Probabilidades".
      await clickGamePoint(di, 'table_ui_odds');
      await di.waitForTimeout(200);
      await shot(di, 'game-dados-probabilidades');
      await clickGamePoint(di, 'table_ui_odds');
      // Apostar de verdad: los dados de la casa, los tuyos y lo que salga.
      await clickGamePoint(di, 'table_ui_bet_25');
      const roll0 = await clock();
      await saveStrip(
        await framesAt(di, roll0, [80, 220, 420, 720, 1000, 1200, 1450, 1900]),
        4,
        'dados-tira',
      );
      await waitForDice(di);
      await closeTable();
      await shot(di, 'game-sala-dados-espera');
      // Ganada y sin cobrar: la pregunta. Los botones tardan un instante en responder.
      await act(di, 'diceWin');
      await openDice();
      await waitForPoint(di, 'table_ui_risk');
      await shot(di, 'game-dados-cobrar');
      await clickGamePoint(di, 'table_ui_cash');
      await di.waitForTimeout(500);
      await shot(di, 'game-dados-cobrado');
      await closeTable();
      // Con 4 dobles encima: arriesgar el quinto, con el último dado haciéndose rogar.
      await act(di, 'diceHot');
      await openDice();
      await waitForPoint(di, 'table_ui_risk');
      await shot(di, 'game-dados-quinto');
      await clickGamePoint(di, 'table_ui_risk');
      if (!(await points()).includes('table_ui_dice')) errors.push('[dados] no se arriesgó');
      await waitForDice(di);
      if ((await points()).includes('table_ui_risk')) errors.push('[dados] hubo un sexto doble');
      await closeTable();
      // El quinto doble ganado: suspenso y la fiesta grande.
      await act(di, 'diceJackpot');
      await openDice();
      await di.waitForTimeout(1500);
      await shot(di, 'game-dados-suspenso');
      await waitForPoint(di, 'table_ui_dice', false);
      const win0 = await clock();
      await saveStrip(
        await framesAt(di, win0, [40, 200, 400, 700, 1000, 1400, 2000, 2800]),
        4,
        'dados-maximo-tira',
      );
      await shot(di, 'game-dados-maximo');
      await closeTable();
      await di.waitForTimeout(3500); // se va el cartel del logro
      // 7 a 7: la casa. Y un empate que se repite, apurado con un click en la mesa.
      await act(di, 'diceLose');
      await openDice();
      await waitForDice(di);
      await shot(di, 'game-dados-siete');
      await closeTable();
      await act(di, 'diceTie');
      await openDice();
      // El cartel del empate dura poco: se espera por el reloj del juego (la mesa abrió hace 600 ms).
      await framesAt(di, await clock(), [1250]);
      await shot(di, 'game-dados-empate');
      await di.waitForTimeout(900);
      const hurried0 = await clock();
      await clickGamePoint(di, 'table_ui_dice');
      await waitForPoint(di, 'table_ui_dice', false);
      if ((await clock()) - hurried0 > 1200) errors.push('[dados] el click no apuró');
      await closeTable();
      // La jugada gratis y la pregunta, en inglés (los textos más largos).
      await act(di, 'diceFree');
      await leaveLounge(di);
      await clickGamePoint(di, 'settings');
      await di.waitForTimeout(400);
      await clickGamePoint(di, 'settings_lang_en');
      await waitForScene(di);
      await clickGamePoint(di, 'settings_close');
      await di.waitForTimeout(400);
      await enterLounge(di);
      await openDice();
      await shot(di, 'game-en-dados');
      await closeTable();
      await act(di, 'diceWin');
      await openDice();
      await waitForPoint(di, 'table_ui_risk');
      await shot(di, 'game-en-dados-cobrar');
      await di.close();
    }

    if (wants('ruleta')) {
      // ---- Ruleta (Hito 8) ----------------------------------------------------------------------
      const ru = await open(1);
      const clock = () =>
        ru.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      const points = () =>
        ru.evaluate(() => Object.keys((window as unknown as { __gc: SnapHooks }).__gc.points));
      const openRoulette = async (): Promise<void> => {
        await clickGamePoint(ru, 'lounge_ui_roulette');
        await waitForPoint(ru, 'table_ui_close');
        await ru.waitForTimeout(600);
      };
      const closeTable = async (): Promise<void> => {
        await clickGamePoint(ru, 'table_ui_close');
        await ru.waitForTimeout(250);
      };
      const openTree = async (): Promise<void> => {
        await clickGamePoint(ru, 'rebirth');
        await waitForPoint(ru, 'vip_node_roulette_table');
        await ru.waitForTimeout(300);
        await clickGamePoint(ru, 'vip_node_roulette_table');
        await ru.waitForTimeout(300);
      };
      const closeTree = async (): Promise<void> => {
        await clickGamePoint(ru, 'vip_close');
        await waitForPoint(ru, 'vip_node_roulette_table', false);
        await ru.waitForTimeout(800);
      };
      // El cero verde del Árbol: con una sola mesa, cerrado; con dos, a la venta. Se compra de verdad.
      await act(ru, 'casinoDemo');
      await waitForScene(ru);
      await openTree();
      await shot(ru, 'game-salon-ruleta-cerrada');
      await closeTree();
      await act(ru, 'rouletteReady');
      await waitForScene(ru);
      await openTree();
      await shot(ru, 'game-salon-ruleta');
      await clickGamePoint(ru, 'vip_buy');
      await ru.waitForTimeout(900);
      await shot(ru, 'game-salon-ruleta-comprada');
      await closeTree();
      await enterLounge(ru);
      await ru.waitForTimeout(2000); // se va volando la tela del puesto recién comprado
      await shot(ru, 'game-sala-ruleta');
      await openRoulette();
      await shot(ru, 'game-ruleta');
      // Fichas repartidas por el tapete: dos al 17, el rojo, una docena, una columna y una grande al
      // 0 (las pilas se ven una encima de otra).
      await clickGamePoint(ru, 'table_ui_chip_1');
      for (const cell of ['n17', 'n17', 'red', 'red', 'dozen2', 'col3']) {
        await clickGamePoint(ru, `table_ui_felt_${cell}`);
        await ru.waitForTimeout(60);
      }
      await clickGamePoint(ru, 'table_ui_chip_2');
      await clickGamePoint(ru, 'table_ui_felt_n0');
      await ru.waitForTimeout(300);
      await shot(ru, 'game-ruleta-fichas');
      // Las probabilidades, en su desplegable.
      await clickGamePoint(ru, 'table_ui_odds');
      await ru.waitForTimeout(300);
      await shot(ru, 'game-ruleta-probabilidades');
      await clickGamePoint(ru, 'table_ui_odds');
      await ru.waitForTimeout(200);
      // Girar de verdad: la bola corre, cae, rebota (la cámara se acerca) y la rueda frena.
      await clickGamePoint(ru, 'table_ui_spin');
      const spin0 = await clock();
      await saveStrip(
        await framesAt(ru, spin0, [120, 900, 1800, 2500, 2900, 3300, 3800, 4400, 5000, 5900]),
        5,
        'ruleta-tira',
      );
      await waitForWheel(ru);
      await shot(ru, 'game-ruleta-resultado');
      await closeTable();
      // Tiradas a medias que la ventana retoma: el pleno (con su logro) y una docena que se lleva el 0.
      await act(ru, 'rouletteNumber');
      await openRoulette();
      await saveFrame(await framesAt(ru, await clock(), [3300]), 'game-ruleta-cerca');
      if (!(await points()).includes('table_ui_zoomed'))
        errors.push('[ruleta] la cámara no se acercó');
      await waitForWheel(ru);
      await shot(ru, 'game-ruleta-pleno');
      await closeTable();
      await ru.waitForTimeout(3500); // se va el cartel del logro
      await act(ru, 'rouletteZero');
      await openRoulette();
      await waitForWheel(ru);
      await shot(ru, 'game-ruleta-cero');
      await closeTable();
      // Un click en la mesa apura el giro (el resultado no cambia).
      await act(ru, 'rouletteLose');
      await openRoulette();
      await ru.waitForTimeout(300);
      const hurried0 = await clock();
      await clickGamePoint(ru, 'table_ui_wheel');
      await waitForPoint(ru, 'table_ui_wheel', false);
      if ((await clock()) - hurried0 > 2200) errors.push('[ruleta] el click no apuró');
      await ru.waitForTimeout(600);
      await shot(ru, 'game-ruleta-perdida');
      await closeTable();
      // Con "Reducir efectos": la cámara no se mueve en los rebotes.
      await leaveLounge(ru);
      await clickGamePoint(ru, 'settings');
      await ru.waitForTimeout(400);
      await clickGamePoint(ru, 'settings_reduce');
      await clickGamePoint(ru, 'settings_close');
      await ru.waitForTimeout(400);
      await enterLounge(ru);
      await act(ru, 'rouletteWin');
      await openRoulette();
      await framesAt(ru, await clock(), [3300]);
      await shot(ru, 'game-ruleta-reducido');
      if ((await points()).includes('table_ui_zoomed')) {
        errors.push('[ruleta] con Reducir efectos la cámara se acercó');
      }
      await waitForWheel(ru);
      await closeTable();
      await leaveLounge(ru);
      await clickGamePoint(ru, 'settings');
      await ru.waitForTimeout(400);
      await clickGamePoint(ru, 'settings_reduce');
      // La jugada gratis (la ficha dorada de la casa, puesta al 9) y un acierto al rojo, en inglés
      // (los textos más largos).
      await clickGamePoint(ru, 'settings_lang_en');
      await waitForScene(ru);
      await clickGamePoint(ru, 'settings_close');
      await ru.waitForTimeout(400);
      await act(ru, 'rouletteFree');
      await enterLounge(ru);
      await openRoulette();
      if (!(await points()).includes('table_ui_chip_gift')) {
        errors.push('[ruleta] no aparece la ficha de la casa');
      } else {
        await clickGamePoint(ru, 'table_ui_chip_gift');
        await clickGamePoint(ru, 'table_ui_felt_n9');
        await ru.waitForTimeout(300);
      }
      await shot(ru, 'game-en-ruleta');
      await closeTable();
      await act(ru, 'rouletteWin');
      await openRoulette();
      await waitForWheel(ru);
      await shot(ru, 'game-en-ruleta-gana');
      if ((await points()).includes('table_ui_wheel')) errors.push('[ruleta] la bola no frenó');
      await ru.close();
    }

    if (wants('blackjack')) {
      // ---- Blackjack (Hito 8) -------------------------------------------------------------------
      const bj = await open(1);
      const clock = () =>
        bj.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.clock());
      const points = () =>
        bj.evaluate(() => Object.keys((window as unknown as { __gc: SnapHooks }).__gc.points));
      const openBlackjack = async (): Promise<void> => {
        await clickGamePoint(bj, 'lounge_ui_blackjack');
        await waitForPoint(bj, 'table_ui_close');
        await bj.waitForTimeout(600);
      };
      const closeTable = async (): Promise<void> => {
        await clickGamePoint(bj, 'table_ui_close');
        await bj.waitForTimeout(300);
      };
      /** Espera a que termine lo que se está mostrando (repartir o la jugada de la casa). */
      const waitForHand = async (): Promise<void> => {
        await waitForPoint(bj, 'table_ui_hurry', false);
        await bj.waitForTimeout(500); // el cartel ("¡TE PASASTE!") todavía se ve
      };
      /** Una mano a medias: abre la mesa y espera a que se vea el resultado. */
      const rigged = async (action: string, name: string): Promise<void> => {
        await act(bj, action);
        await openBlackjack();
        await waitForHand();
        await shot(bj, name);
        await closeTable();
      };
      // El Blackjack en el Árbol (rama ♠, detrás del Combo Eterno): a la venta y comprado de verdad.
      await act(bj, 'blackjackReady');
      await waitForScene(bj);
      await clickGamePoint(bj, 'rebirth');
      await waitForPoint(bj, 'vip_node_blackjack_table');
      await bj.waitForTimeout(300);
      await clickGamePoint(bj, 'vip_node_blackjack_table');
      await bj.waitForTimeout(300);
      await shot(bj, 'game-salon-blackjack');
      await clickGamePoint(bj, 'vip_buy');
      await bj.waitForTimeout(900);
      await shot(bj, 'game-salon-blackjack-comprado');
      await clickGamePoint(bj, 'vip_close');
      await waitForPoint(bj, 'vip_node_blackjack_table', false);
      await bj.waitForTimeout(800);
      await enterLounge(bj);
      await bj.waitForTimeout(2000); // se va volando la tela de la mesa recién comprada
      await shot(bj, 'game-sala-blackjack');
      await openBlackjack();
      await shot(bj, 'game-blackjack');
      // Fichas en el círculo y las probabilidades en su desplegable.
      await clickGamePoint(bj, 'table_ui_chip_1');
      for (let i = 0; i < 3; i++) {
        await clickGamePoint(bj, 'table_ui_circle');
        await bj.waitForTimeout(60);
      }
      await clickGamePoint(bj, 'table_ui_chip_2');
      await clickGamePoint(bj, 'table_ui_circle');
      await bj.waitForTimeout(300);
      await shot(bj, 'game-blackjack-fichas');
      await clickGamePoint(bj, 'table_ui_odds');
      await bj.waitForTimeout(300);
      await shot(bj, 'game-blackjack-probabilidades');
      await clickGamePoint(bj, 'table_ui_odds');
      await bj.waitForTimeout(200);
      // Repartir de verdad: las cartas salen del zapato y se dan vuelta al llegar.
      await clickGamePoint(bj, 'table_ui_deal');
      const deal0 = await clock();
      await saveStrip(
        await framesAt(bj, deal0, [80, 230, 380, 560, 720, 900, 1080, 1250, 1450, 1700]),
        5,
        'blackjack-tira',
      );
      await waitForHand();
      if ((await points()).includes('table_ui_stand')) {
        await shot(bj, 'game-blackjack-mano');
        await clickGamePoint(bj, 'table_ui_stand');
        await bj.waitForTimeout(300);
        await waitForHand();
      }
      await shot(bj, 'game-blackjack-resultado');
      await closeTable();
      // Decidir: 12 contra un 6 y 11 contra un 7 (se puede doblar), con las probabilidades.
      await act(bj, 'blackjackDecide');
      await openBlackjack();
      await waitForPoint(bj, 'table_ui_hit');
      await bj.waitForTimeout(400);
      await shot(bj, 'game-blackjack-decide');
      await closeTable();
      await act(bj, 'blackjackDouble');
      await openBlackjack();
      await waitForPoint(bj, 'table_ui_double');
      await bj.waitForTimeout(400);
      await shot(bj, 'game-blackjack-doblar');
      await clickGamePoint(bj, 'table_ui_double');
      await bj.waitForTimeout(300);
      await waitForHand();
      await shot(bj, 'game-blackjack-doblado');
      await closeTable();
      // El natural: el Crupier se enoja y golpea la mesa (y sale el logro).
      await act(bj, 'blackjackNatural');
      await openBlackjack();
      const natural0 = await clock();
      await saveStrip(
        await framesAt(
          bj,
          natural0,
          [300, 700, 1100, 1300, 1450, 1650, 1800, 2000, 2250, 2400, 2900, 3500],
        ),
        4,
        'blackjack-natural-tira',
      );
      await waitForHand();
      await shot(bj, 'game-blackjack-natural');
      await closeTable();
      await bj.waitForTimeout(3500); // se va el cartel del logro
      await rigged('blackjackBust', 'game-blackjack-pasaste');
      await rigged('blackjackPush', 'game-blackjack-empate');
      // El Blackjack de la casa: el Crupier festeja a los saltitos.
      await act(bj, 'blackjackHouseNatural');
      await openBlackjack();
      const house0 = await clock();
      await saveStrip(
        await framesAt(
          bj,
          house0,
          [300, 600, 800, 950, 1100, 1250, 1400, 1700, 2000, 2400, 2800, 3300],
        ),
        4,
        'blackjack-casa-tira',
      );
      await waitForHand();
      await shot(bj, 'game-blackjack-casa-blackjack');
      await closeTable();
      // La casa pide con 16 (latidos) y se pasa; un click apura (el resultado no cambia).
      await act(bj, 'blackjackHouseBust');
      await openBlackjack();
      await saveFrame(await framesAt(bj, await clock(), [1100]), 'game-blackjack-suspenso');
      const hurried0 = await clock();
      await clickGamePoint(bj, 'table_ui_hurry');
      await waitForPoint(bj, 'table_ui_hurry', false);
      if ((await clock()) - hurried0 > 1800) errors.push('[blackjack] el click no apuró');
      await bj.waitForTimeout(900);
      await shot(bj, 'game-blackjack-casa-se-pasa');
      await closeTable();
      // Con "Reducir efectos": sin polvito, destellos ni fichas que vuelan; el Crupier se sigue moviendo.
      await leaveLounge(bj);
      await clickGamePoint(bj, 'settings');
      await bj.waitForTimeout(400);
      await clickGamePoint(bj, 'settings_reduce');
      await clickGamePoint(bj, 'settings_close');
      await bj.waitForTimeout(400);
      await enterLounge(bj);
      await rigged('blackjackHouseBust', 'game-blackjack-reducido');
      await leaveLounge(bj);
      await clickGamePoint(bj, 'settings');
      await bj.waitForTimeout(400);
      await clickGamePoint(bj, 'settings_reduce');
      // En inglés (los textos más largos): la ficha dorada de la casa y una mano para decidir.
      await clickGamePoint(bj, 'settings_lang_en');
      await waitForScene(bj);
      await clickGamePoint(bj, 'settings_close');
      await bj.waitForTimeout(400);
      await act(bj, 'blackjackFree');
      await enterLounge(bj);
      await openBlackjack();
      if (!(await points()).includes('table_ui_chip_gift')) {
        errors.push('[blackjack] no aparece la ficha de la casa');
      } else {
        await clickGamePoint(bj, 'table_ui_chip_gift');
        await clickGamePoint(bj, 'table_ui_circle');
        await bj.waitForTimeout(300);
      }
      await shot(bj, 'game-en-blackjack');
      await closeTable();
      await act(bj, 'blackjackDecide');
      await openBlackjack();
      await waitForPoint(bj, 'table_ui_hit');
      await bj.waitForTimeout(400);
      await shot(bj, 'game-en-blackjack-decide');
      await bj.close();
    }

    if (wants('juice')) {
      // ---- Juice ------------------------------------------------------------------------------
      const juice = await open(2);
      // Ráfaga de 9 clicks rápidos: corazones, "+1", y estrellas cuando la racha sube.
      const region = { x: 2 * 200, y: 2 * 96, width: 2 * 240, height: 2 * 196 };
      const frames: Buffer[] = [];
      for (let i = 0; i < 8; i++) {
        await clickGamePoint(juice, 'mom');
        frames.push(await juice.screenshot({ clip: region }));
      }
      await saveStrip(frames, 4, 'juice-tira');
      await clickGamePoint(juice, 'mom');
      await shot(juice, 'game-racha');
      await clickGamePoint(juice, 'mom'); // el décimo: cae el huevo
      await juice.waitForTimeout(900);
      // El huevo al abrirse (humo, cascarón, destellos, anillo), fotograma a fotograma y de cerca.
      const egg = await juice.evaluate(
        () => (window as unknown as { __gc?: SnapHooks }).__gc?.points.egg ?? null,
      );
      if (!egg) throw new Error('No cayó el huevo');
      const near = {
        x: 2 * Math.min(Math.max(egg.x - 50, 0), GAME.width - 100),
        y: 2 * Math.min(Math.max(egg.y - 50, 0), GAME.height - 90),
        width: 200,
        height: 180,
      };
      await clickGamePoint(juice, 'egg');
      const eggFrames: Buffer[] = [];
      for (let i = 0; i < 4; i++) eggFrames.push(await juice.screenshot({ clip: near }));
      await saveStrip(eggFrames, 4, 'juice-huevo');
      await openFirstEgg(juice); // por si salió una rareza alta, que pide más toques
      await waitForCard(juice);
      await clickGamePoint(juice, 'card');
      await juice.waitForTimeout(260);
      await shot(juice, 'game-monedas'); // las monedas vuelan al contador
      await juice.waitForTimeout(1000);
      await shot(juice, 'game-cobrado');

      // Subida de nivel: se festeja al cobrar el gato (o al abrirlo, si es repetido y no tiene
      // tarjeta): confeti, destello, Mamá salta.
      await act(juice, 'almostLevelUp');
      await clicks(juice, 'mom', 10, 60);
      await juice.waitForTimeout(900);
      await openAndCollect(juice);
      await juice.waitForTimeout(950);
      await shot(juice, 'game-nivel');

      // Una ráfaga con "Reducir efectos" (menos partículas, sin destellos ni temblores).
      await juice.waitForTimeout(1200);
      await clickGamePoint(juice, 'settings');
      await juice.waitForTimeout(400);
      await clickGamePoint(juice, 'settings_reduce');
      await clickGamePoint(juice, 'settings_close');
      await juice.waitForTimeout(300);
      await clicks(juice, 'mom', 6, 60);
      await shot(juice, 'game-reducir-efectos');
      const reduced = await juice.evaluate(() => {
        const saved = localStorage.getItem('gamble-cats/save');
        return saved
          ? (JSON.parse(saved) as { state: { settings: { reduceEffects: boolean } } }).state
              .settings.reduceEffects
          : null;
      });
      if (reduced !== true) errors.push('[ajustes] "Reducir efectos" no quedó guardado');
      await juice.close();
    }

    if (wants('ajustes')) {
      // ---- Ajustes y estadísticas (Hito 9) ----------------------------------------------------
      const aj = await open(2);
      await aj.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      interface Stored {
        version: number;
        state: {
          stats: Record<string, number | string>;
          settings: { lang: string; notation: string; volume: { master: number; music: number } };
          achievements: string[];
          eggs: unknown[];
        };
      }
      const stored = (): Promise<Stored> =>
        aj.evaluate(() => {
          const gc = window as unknown as { __gc: { actions: Record<string, () => void> } };
          gc.__gc.actions.save?.();
          return JSON.parse(localStorage.getItem('gamble-cats/save') ?? '{}') as Stored;
        });
      const check = (ok: boolean, what: string): void => {
        if (!ok) errors.push(`[ajustes] ${what}`);
      };
      const press = async (point: string, ms = 350): Promise<void> => {
        await clickGamePoint(aj, point);
        await aj.waitForTimeout(ms);
      };
      const pickLang = async (lang: 'es' | 'en'): Promise<void> => {
        await press(`settings_lang_${lang}`, 100);
        await waitForScene(aj);
        await aj.waitForTimeout(300);
      };

      await act(aj, 'showcase');
      await aj.waitForTimeout(400);
      await press('settings');
      await shot(aj, 'game-ajustes');
      // La música se apaga sola, sin tocar el volumen de lo demás.
      for (let i = 0; i < 6; i++) await press('settings_music_down', 40);
      const { volume } = (await stored()).state.settings;
      check(volume.music === 0 && volume.master > 0, 'bajar la música tocó el volumen general');
      for (let i = 0; i < 6; i++) await press('settings_music_up', 40);
      // Ver la intro: se abre encima, y al saltarla vuelves adonde estabas.
      const { momClicks } = (await stored()).state.stats;
      await press('settings_intro', 100);
      await waitForPoint(aj, 'intro');
      await press('intro_skip', 100);
      await waitForPoint(aj, 'intro_skip', false);
      check((await stored()).state.stats.momClicks === momClicks, 'ver la intro tocó la partida');
      await aj.waitForTimeout(500);
      await press('settings');
      await press('settings_numbers_scientific', 600);
      await shot(aj, 'game-ajustes-cientifica');
      check((await stored()).state.settings.notation === 'scientific', 'la notación no se guardó');
      await press('settings_numbers_short', 600);

      // Guardar una copia: el texto queda en el portapapeles, y el campo sigue a la ventana.
      await press('settings_save_copy');
      await press('copy_ok', 200);
      await shot(aj, 'game-copia');
      const code = await aj.inputValue('.gc-field');
      const copied = await aj.evaluate(() => navigator.clipboard.readText());
      check(code.length > 500 && copied === code, 'la copia no llegó al portapapeles');
      await aj.setViewportSize({ width: 1000, height: 700 });
      await aj.waitForTimeout(900);
      await shot(aj, 'game-copia-ventana');
      await aj.setViewportSize({ width: GAME.width * 2, height: GAME.height * 2 });
      await aj.waitForTimeout(900);
      await press('copy_no');

      // Cargar: un texto roto avisa y no toca nada.
      const before = await stored();
      await press('settings_load_copy');
      await shot(aj, 'game-cargar');
      await aj.fill('.gc-field', code.slice(0, 300));
      await press('copy_ok', 200);
      await shot(aj, 'game-cargar-invalida');
      const after = await stored();
      check(after.state.stats.momClicks === before.state.stats.momClicks, 'tocó la partida');
      // Una copia avanzada (con todos los logros, para que no salten carteles): comparar y cargar.
      const rich = JSON.parse(Buffer.from(code, 'base64').toString('utf8')) as Stored;
      Object.assign(rich.state.stats, {
        momClicks: 48_210,
        crits: 3912,
        maxCombo: 87,
        eggsOpened: 6204,
        moneyEarned: '7.31e18',
        rebirths: 6,
        chipsEarned: 1840,
        jackpots: 2,
        diceDoubles: 4,
        rouletteNumbers: 3,
        blackjackNaturals: 11,
        playedMs: 11_538_000,
      });
      rich.state.achievements = ACHIEVEMENTS.map((a) => a.id);
      const richCode = Buffer.from(JSON.stringify(rich)).toString('base64');
      const paste = async (): Promise<void> => {
        await aj.fill('.gc-field', richCode);
        await press('copy_ok');
      };
      await paste();
      await shot(aj, 'game-cargar-confirmar');
      await press('copy_confirm_ok', 100);
      await waitForScene(aj);
      await aj.waitForTimeout(1200);
      await shot(aj, 'game-copia-cargada');
      check((await stored()).state.stats.momClicks === 48_210, 'la copia no se cargó');
      await press('catdex');
      await press('catdex_tab_stats');
      await shot(aj, 'game-catdex-estadisticas');

      // En inglés: el Catdex y Ajustes abiertos a la vez, y cada ventana.
      await press('settings');
      await pickLang('en');
      await shot(aj, 'game-en-ajustes');
      await press('settings_save_copy');
      await press('copy_ok', 200);
      await shot(aj, 'game-en-copia');
      await press('copy_no');
      await press('settings_load_copy');
      await aj.fill('.gc-field', 'x');
      await press('copy_ok', 200);
      await shot(aj, 'game-en-cargar-invalida');
      await paste();
      await shot(aj, 'game-en-cargar-confirmar');
      await press('copy_confirm_no');
      await press('settings_erase');
      await shot(aj, 'game-en-borrar');
      await press('erase_yes');
      await shot(aj, 'game-en-borrar-seguro');
      await press('erase_sure_no');
      await pickLang('es');

      // Borrar: un doble click en el mismo lugar no borra; aceptar las dos veces, sí.
      await press('settings_erase');
      await shot(aj, 'game-borrar');
      const yes = await pagePoint(aj, 'erase_yes');
      await aj.mouse.click(yes.x, yes.y);
      await aj.waitForTimeout(150);
      await aj.mouse.click(yes.x, yes.y);
      await aj.waitForTimeout(300);
      check((await stored()).state.stats.momClicks === 48_210, 'un doble click borró la partida');
      await press('settings_erase');
      await press('erase_yes');
      await shot(aj, 'game-borrar-seguro');
      await press('erase_sure_yes', 100);
      // Partida nueva: la historia empieza de nuevo.
      await waitForPoint(aj, 'intro_skip');
      await press('intro_skip', 100);
      await waitForPoint(aj, 'intro_skip', false);
      await waitForScene(aj);
      await aj.waitForTimeout(1200);
      await shot(aj, 'game-borrada');
      const erased = (await stored()).state;
      check(erased.stats.momClicks === 0 && erased.eggs.length === 0, 'la partida no se borró');
      check(erased.settings.lang === 'es', 'borrar cambió los ajustes');
      await aj.close();
    }

    if (wants('secuencias')) {
      // ---- Secuencias de revelación ----------------------------------------------------------
      // A 1×, 8 fotogramas: el suspenso (4), el estallido (2) y la tarjeta (2).
      const seq = await open(1);
      for (const { name, point, rarity, taps } of SEQUENCES) {
        await act(seq, 'showcase');
        await seq.waitForTimeout(600);
        await clicks(seq, point, taps - 1, 120);
        await clickGamePoint(seq, point);
        const t0 = await seq.evaluate(() =>
          (window as unknown as { __gc: SnapHooks }).__gc.clock(),
        );
        const { burstAtMs: burst, cardAtMs: card } = revealTier(rarity);
        const times = [
          ...[0.08, 0.35, 0.65, 0.92].map((k) => Math.round(burst * k)),
          burst + 60,
          Math.round((burst + card) / 2),
          card + CARD_POP_MS + 60,
          card + CARD_POP_MS + 700,
        ];
        await saveStrip(await framesAt(seq, t0, times), 4, name);
        await waitForCard(seq);
        await clickGamePoint(seq, 'card');
        await seq.waitForTimeout(500);
      }
      await seq.close();
    }

    if (wants('galeria')) {
      // Galería de arte (tools/gallery.html): todos los sprites a 1×/4×/8×, página completa.
      // La galería se captura por partes: Chromium sin ventana no dibuja más de ~8192 px de alto en
      // una sola captura (más abajo repite el principio de la página).
      const gallery = await browser.newPage({ viewport: { width: 1280, height: GALLERY_PART_PX } });
      watchErrors(gallery);
      await gallery.goto(new URL('tools/gallery.html', url).href);
      await gallery.waitForFunction(
        () => (window as unknown as { __galleryReady?: boolean }).__galleryReady === true,
        undefined,
        // Son cientos de sprites: con otra sección corriendo a la vez tarda más de 15 s.
        { timeout: 45_000 },
      );
      await gallery.waitForTimeout(200);
      // Borra las partes de una corrida anterior (la galería pudo ser más larga).
      for (const old of await readdir(OUT_DIR)) {
        if (/^gallery(-\d+)?\.png$/.test(old)) await rm(path.join(OUT_DIR, old));
      }
      const total = await gallery.evaluate(() => document.documentElement.scrollHeight);
      for (let part = 0, top = 0; top < total; part++, top += GALLERY_PART_PX) {
        // Al final, el navegador no baja más allá del fondo: se recorta lo que ya salió en la anterior.
        const scrolled = await gallery.evaluate((y) => {
          window.scrollTo(0, y);
          return window.scrollY;
        }, top);
        await gallery.waitForTimeout(100);
        let img = decodePng(await gallery.screenshot());
        const skip = top - scrolled;
        if (skip > 0) img = cropImage(img, 0, skip, img.width, img.height - skip);
        const file = path.join(OUT_DIR, `gallery-${part + 1}.png`);
        await writeFile(file, encodePng(img));
        console.log(`  ✓ ${file}`);
      }
    }
  } catch (err) {
    await dumpPages(browser);
    throw err;
  } finally {
    await browser.close();
    await server.close();
  }

  if (errors.length > 0) {
    console.error('\nErrores en la página:');
    for (const e of errors) console.error(`  ✗ ${e}`);
    process.exit(1);
  }
  console.log('Listo, sin errores en consola.');
}

main().catch((err: unknown) => {
  console.error(err);
  // Lo que la página haya reportado antes de fallar suele explicar el porqué.
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
});
