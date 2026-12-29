/**
 * `npm run promo` (`-- cover menu` para algunas): el material de la página de itch.io, en `docs/itch/`. La portada sale de
 * `art/`; las capturas y los GIF, del juego de verdad. El reloj de la página está parado y avanza de a un cuadro, así el
 * movimiento sale parejo aunque la compu vaya lenta.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer } from 'vite';
import { itchCover } from '../art/backgrounds/brand.ts';
import { findSprite } from '../art/index.ts';
import { PixelCanvas } from '../art/sprites/canvas.ts';
import { revealTier } from '../src/data/reveal.ts';
import {
  act,
  BROWSER_ARGS,
  clickGamePoint,
  GAME,
  waitForScene,
  type SnapHooks,
} from './lib/gamePage.ts';
import { encodeGif, type GifFrame } from './lib/gif.ts';
import { renderCanvas } from './lib/image.ts';
import { decodePng, encodePng } from './lib/png.ts';

const OUT = 'docs/itch';
/** Un cuadro del GIF, en ms: 16 por segundo alcanzan para que se vea fluido sin que pese de más. */
const FRAME_MS = 60;
/** Las ilustraciones cambian enteras de un cuadro al otro y pesan mucho más. */
const PICTURE_FRAME_MS = 90;
/** Lo que tardan en irse los carteles de los logros. */
const TOAST_MS = 9000;
/** Más que esto tarda en bajar y nadie lo espera. */
const MAX_MB = 3;

/** Cuántas páginas a la vez. */
const WORKERS = 3;

type Lang = 'es' | 'en';

/** El juego con el reloj parado. */
class Film {
  readonly frames: GifFrame[] = [];
  frameMs: number = FRAME_MS;
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /** Avanza sin filmar. */
  async skip(ms: number): Promise<void> {
    await this.page.clock.runFor(ms);
  }

  async roll(ms: number): Promise<void> {
    const { frameMs } = this;
    for (let t = 0; t < ms; t += frameMs) {
      await this.skip(frameMs);
      this.frames.push({ image: decodePng(await this.page.screenshot()), ms: frameMs });
    }
  }

  /** Filma hasta que la historia termine de contar ese paso, y un respiro más para leerlo. */
  async rollStep(): Promise<void> {
    for (let i = 0; i < 60; i++) {
      if ((await this.points()).includes('intro_ready')) break;
      await this.roll(this.frameMs);
    }
    await this.roll(900);
  }

  /** Filma mientras un punto clickeable esté (o, con `exists` en false, hasta que aparezca). */
  async rollWhile(point: string, exists = true): Promise<void> {
    for (let i = 0; i < 300; i++) {
      if ((await this.points()).includes(point) !== exists) return;
      await this.roll(this.frameMs);
    }
    throw new Error(`El punto "${point}" no cambió`);
  }

  /** Avanza sin filmar hasta que aparezca (o se vaya) un punto clickeable. */
  async until(point: string, exists = true): Promise<void> {
    for (let i = 0; i < 400; i++) {
      if ((await this.points()).includes(point) === exists) return;
      await this.skip(50);
    }
    const now = (await this.points()).join(', ');
    throw new Error(`No pasó lo esperado con el punto "${point}". Hay: ${now}`);
  }

  points(): Promise<string[]> {
    return this.page.evaluate(() =>
      Object.keys((window as unknown as { __gc: SnapHooks }).__gc.points),
    );
  }

  async click(point: string): Promise<void> {
    await clickGamePoint(this.page, point);
  }

  /** Una acción de depuración; las que cambian la partida arman el casino de nuevo. */
  async act(name: string): Promise<void> {
    await act(this.page, name);
    await this.skip(100);
    await this.until('mom');
    await this.skip(600);
  }

  /** Clickea a Mamá hasta que caiga un huevo, y dice cuál es. */
  async layEgg(click: () => Promise<void>): Promise<string> {
    for (let i = 0; i < 60; i++) {
      const egg = (await this.points()).find((name) => /^egg_\d/.test(name));
      if (egg) return egg;
      await this.click('mom');
      await click();
    }
    throw new Error('No cayó el huevo');
  }

  /** Abre un huevo cualquiera y espera: una partida de muestra gana de golpe los logros que ya le tocaban. */
  async quiet(egg: string): Promise<void> {
    await this.skip(900); // que termine de caer
    await this.click(egg);
    await this.until('card');
    await this.skip(600);
    await this.click('card');
    await this.skip(TOAST_MS);
  }

  /** El último cuadro se queda un momento, para que se note dónde termina antes de volver a empezar. */
  hold(ms: number): void {
    const last = this.frames.at(-1);
    if (last) last.ms += ms;
  }
}

async function open(browser: Browser, url: string, lang: Lang, scale = 1): Promise<Film> {
  const page = await browser.newPage({
    viewport: { width: GAME.width * scale, height: GAME.height * scale },
    locale: lang === 'es' ? 'es-ES' : 'en-US',
  });
  page.on('pageerror', (error) => {
    throw error;
  });
  // La suerte es siempre la misma: volver a correrlo muestra los mismos gatos.
  await page.addInitScript(() => {
    let seed = 20261229;
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array) array.fill(seed++);
      return array;
    };
  });
  await page.clock.install();
  await page.goto(url);
  await waitForScene(page);
  const film = new Film(page);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 5000);
  await film.act('skipGuide');
  return film;
}

/** Al menú, con la partida empezada. */
async function toMenu(film: Film): Promise<void> {
  await film.act('debtDemo');
  await film.click('settings');
  await film.skip(500);
  await film.click('settings_menu');
  await film.until('menu_play');
  await film.skip(1000);
}

/**
 * Abre una mesa con una jugada preparada. Antes juega una perdida, sin filmar: ahí salen los logros
 * que ya le tocaban a la partida de muestra. `playing` es el punto que solo existe durante la jugada.
 */
async function openTable(
  film: Film,
  table: 'slots' | 'roulette' | 'blackjack',
  rigged: { demo: string; lose: string; play: string; playing: string },
): Promise<void> {
  await film.act(rigged.demo);
  await act(film.page, rigged.lose);
  await film.click('lounge_door');
  await film.until(`lounge_ui_${table}`);
  await film.skip(300);
  await film.click(`lounge_ui_${table}`);
  await film.until(rigged.playing);
  await film.until(rigged.playing, false);
  await film.skip(600);
  await film.click('table_ui_close');
  await film.skip(TOAST_MS);
  await act(film.page, rigged.play);
  await film.click(`lounge_ui_${table}`);
  await film.skip(400);
}

const GIFS: Record<string, (film: Film) => Promise<void>> = {
  /** La calle, y entrar al casino. */
  async menu(film) {
    film.frameMs = PICTURE_FRAME_MS;
    await toMenu(film);
    await film.roll(1500);
    await film.click('menu_play');
    await film.roll(3900);
    film.hold(900);
  },

  /** Lo de siempre: unos clicks, un huevo, un gatito, monedas. */
  async eggs(film) {
    await film.quiet(await film.layEgg(() => film.skip(120)));
    await film.roll(300);
    const egg = await film.layEgg(() => film.roll(120));
    await film.roll(900);
    await film.click(egg);
    await film.roll(2100);
    if ((await film.points()).includes('card')) await film.click('card');
    await film.roll(1500);
    film.hold(500);
  },

  async legendary(film) {
    await film.act('showcase');
    await film.quiet('egg_1');
    await film.roll(300);
    await film.click('egg_4');
    await film.roll(300);
    await film.click('egg_4');
    await film.roll(revealTier('legendary').cardAtMs + 1500);
    film.hold(900);
  },

  async slots(film) {
    await openTable(film, 'slots', {
      demo: 'slotsDemo',
      lose: 'slotsLose',
      play: 'slotsJackpot',
      playing: 'table_ui_machine',
    });
    await film.roll(6500);
    film.hold(900);
  },

  /** Un pleno al 17: la cámara se acerca cuando la bola va a caer. */
  async roulette(film) {
    await openTable(film, 'roulette', {
      demo: 'rouletteDemo',
      lose: 'rouletteLose',
      play: 'rouletteNumber',
      playing: 'table_ui_wheel',
    });
    await film.rollWhile('table_ui_wheel');
    await film.roll(2200);
    film.hold(900);
  },

  /** 11 contra un 7: doblar, y ver qué saca la casa. */
  async blackjack(film) {
    await openTable(film, 'blackjack', {
      demo: 'blackjackDemo',
      lose: 'blackjackBust',
      play: 'blackjackDouble',
      playing: 'table_ui_hurry',
    });
    await film.rollWhile('table_ui_double', false);
    await film.roll(900);
    await film.click('table_ui_double');
    await film.roll(300);
    await film.rollWhile('table_ui_hurry');
    await film.roll(2200);
    film.hold(900);
  },

  /** La página de la intro donde aparece el Barón. */
  async shadow(film) {
    film.frameMs = PICTURE_FRAME_MS;
    await film.page.evaluate(() =>
      (
        window as unknown as { __gc: { actions: Record<string, (n: number) => void> } }
      ).__gc.actions.intro?.(5),
    );
    await film.until('intro_ready');
    // La sombra ya está sentada: abre los ojos, y sonríe.
    await film.roll(500);
    for (let step = 0; step < 2; step++) {
      await film.click('intro');
      await film.roll(200);
      await film.rollStep();
    }
    film.hold(900);
  },
};

/** De a 1280×720, en los dos idiomas. Cada una deja el juego en el momento de la foto. */
const SHOTS: Record<string, (film: Film) => Promise<void>> = {
  '1-menu': toMenu,

  async '2-casino'(film) {
    await film.act('showcase');
    await film.quiet('egg_1');
    for (let i = 0; i < 14; i++) {
      await film.click('mom');
      await film.skip(90);
    }
  },

  async '3-cosmic'(film) {
    await film.act('showcase');
    await film.quiet('egg_1');
    for (let i = 0; i < 3; i++) {
      await film.click('egg_6');
      await film.skip(300);
    }
    await film.until('card');
    await film.skip(900);
  },

  async '4-roulette'(film) {
    await film.act('rouletteDemo');
    await film.act('rouletteNumber');
    await film.click('lounge_door');
    await film.until('lounge_ui_roulette');
    await film.skip(300);
    await film.click('lounge_ui_roulette');
    await film.until('table_ui_wheel');
    await film.until('table_ui_wheel', false);
    await film.skip(TOAST_MS);
  },

  async '5-collection'(film) {
    await film.act('showcase');
    await film.click('catdex');
    await film.skip(900);
  },
};

async function gif(film: Film, name: string): Promise<void> {
  await GIFS[name]?.(film);
  await film.page.close();
  const data = encodeGif(film.frames);
  const seconds = film.frames.reduce((sum, { ms }) => sum + ms, 0) / 1000;
  save(`${name}.gif`, data, `${seconds.toFixed(1)} s`);
  if (data.length > MAX_MB * 1024 * 1024) console.warn(`  ⚠ ${name}.gif pesa más de ${MAX_MB} MB`);
}

async function shot(film: Film, name: string, lang: Lang): Promise<void> {
  await SHOTS[name]?.(film);
  save(`${lang}/${name}.png`, encodePng(decodePng(await film.page.screenshot())));
  await film.page.close();
}

function save(file: string, data: Uint8Array, detail = ''): void {
  const to = path.join(OUT, file);
  mkdirSync(path.dirname(to), { recursive: true });
  writeFileSync(to, data);
  console.log(`  ✓ ${file} · ${Math.round(data.length / 1024)} KB ${detail}`);
}

function cover(): void {
  const def = itchCover(findSprite);
  const canvas = new PixelCanvas(...def.size);
  def.draw(canvas);
  save('cover.png', encodePng(renderCanvas(canvas, def.scale)));
}

const wanted = process.argv.slice(2);
const wants = (name: string): boolean => wanted.length === 0 || wanted.includes(name);

if (wants('cover')) cover();
const jobs = [
  ...Object.keys(GIFS)
    .filter(wants)
    .map((name) => ({ lang: 'en', scale: 1, run: (film: Film) => gif(film, name) }) as const),
  ...(['es', 'en'] as const).flatMap((lang) =>
    Object.keys(SHOTS)
      .filter((name) => wants(name) || wants('shots'))
      .map((name) => ({ lang, scale: 2, run: (film: Film) => shot(film, name, lang) }) as const),
  ),
];
if (jobs.length > 0) {
  const server = await createServer({
    logLevel: 'error',
    server: { port: 8191, strictPort: false, open: false },
  });
  await server.listen();
  const url = new URL('?nointro', server.resolvedUrls?.local[0]).href;
  const browser = await chromium.launch({ args: BROWSER_ARGS });
  try {
    // Con el reloj parado no importa que vayan lento, así que se trabaja de a varios; pero abrir sí va de a uno.
    let opening: Promise<unknown> = Promise.resolve();
    const worker = async (): Promise<void> => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const { lang, scale, run } = job;
        const film = opening.then(() => open(browser, url, lang, scale));
        opening = film.catch(() => null);
        await run(await film);
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));
  } finally {
    await browser.close();
    await server.close();
  }
}
