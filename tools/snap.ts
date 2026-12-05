/**
 * `npm run snap` — capturas automáticas del juego con Playwright (Chromium sin ventana).
 *
 * 1. Levanta el servidor de Vite en memoria.
 * 2. Abre el juego, espera a que la escena avise que está lista (window.__gc.ready).
 * 3. Guarda capturas en screenshots/ (1× = tamaño real, 2× = como se ve en una pantalla 720p).
 * 4. Hace clicks de prueba usando los puntos que publica la escena (registerSnapPoint).
 * Falla (código de salida 1) si la página tiene errores en consola.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Page } from 'playwright';
import { createServer } from 'vite';

const OUT_DIR = 'screenshots';
const GAME = { width: 640, height: 360 };

interface SnapHooks {
  ready: boolean;
  scene: string;
  points: Record<string, { x: number; y: number }>;
}

const errors: string[] = [];

function watchErrors(page: Page): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[consola] ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`[excepción] ${err.message}`));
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
async function clickGamePoint(page: Page, pointName: string): Promise<void> {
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
  await page.mouse.click(target.x, target.y);
}

async function shot(page: Page, name: string): Promise<void> {
  const file = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: file });
  console.log(`  ✓ ${file}`);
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

  // SwiftShader: WebGL por software, para que funcione sin GPU (CI, máquinas virtuales).
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

  try {
    console.log(`Capturando ${url}`);

    // Cada página nueva es un navegador "limpio" (sin guardado). Locale español para los textos.
    const open = async (scale: 1 | 2): Promise<Page> => {
      const p = await browser.newPage({
        viewport: { width: GAME.width * scale, height: GAME.height * scale },
        locale: 'es-ES',
      });
      watchErrors(p);
      await p.goto(url);
      await waitForScene(p);
      return p;
    };
    const clicks = async (p: Page, point: string, n: number, gapMs = 90): Promise<void> => {
      for (let i = 0; i < n; i++) {
        await clickGamePoint(p, point);
        await p.waitForTimeout(gapMs);
      }
    };

    // 1× — exactamente la resolución base del juego, píxel por píxel.
    const page1x = await open(1);
    await shot(page1x, 'game-1x');
    await page1x.close();

    // 2× — escala entera, como se vería en una pantalla 1280×720. El bucle completo:
    const page = await open(2);
    await shot(page, 'game');
    await clicks(page, 'mom', 3);
    await shot(page, 'game-click'); // en pleno "juice" (squash + textos flotantes)
    await clicks(page, 'mom', 7);
    await page.waitForTimeout(900);
    await shot(page, 'game-huevo'); // cayó el primer huevo
    await clickGamePoint(page, 'egg');
    await page.waitForTimeout(700);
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
    await page.evaluate(() =>
      (
        window as unknown as { __gc: { actions: Record<string, () => void> } }
      ).__gc.actions.showcase?.(),
    );
    await page.waitForTimeout(400);
    await shot(page, 'game-muestra');
    await clickGamePoint(page, 'egg_4'); // legendario: 2 toques
    await page.waitForTimeout(150);
    await shot(page, 'game-grieta');
    await clickGamePoint(page, 'egg_4');
    await page.waitForTimeout(700);
    await shot(page, 'game-carta-legendario');
    await clickGamePoint(page, 'card');
    await page.waitForTimeout(300);
    await clicks(page, 'egg_5', 3, 120); // mítico holográfico: 3 toques
    await page.waitForTimeout(700);
    await shot(page, 'game-carta-mitico-holo');
    await clickGamePoint(page, 'card');
    await page.waitForTimeout(300);

    // Canasta llena (100 huevos repartidos al azar por el fieltro): "¡Abre tus huevos!".
    await page.evaluate(() =>
      (
        window as unknown as { __gc: { actions: Record<string, () => void> } }
      ).__gc.actions.fillBasket?.(),
    );
    await page.waitForTimeout(1200);
    await shot(page, 'game-canasta-llena');

    // Cambiar a inglés.
    await clickGamePoint(page, 'lang_en');
    await waitForScene(page);
    await page.waitForTimeout(300);
    await shot(page, 'game-en');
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
    await damaged.goto(url);
    await waitForScene(damaged);
    await damaged.waitForTimeout(1200);
    await shot(damaged, 'game-respaldo');
    await damaged.close();

    // Galería de arte (tools/gallery.html): todos los sprites a 1×/4×/8×, página completa.
    const gallery = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    watchErrors(gallery);
    await gallery.goto(new URL('tools/gallery.html', url).href);
    await gallery.waitForFunction(
      () => (window as unknown as { __galleryReady?: boolean }).__galleryReady === true,
      undefined,
      { timeout: 15_000 },
    );
    await gallery.waitForTimeout(200);
    const galleryFile = path.join(OUT_DIR, 'gallery.png');
    await gallery.screenshot({ path: galleryFile, fullPage: true });
    console.log(`  ✓ ${galleryFile}`);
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
  process.exit(1);
});
