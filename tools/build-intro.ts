/**
 * Las capas de la intro y del final (`npm run intro`): toma las ilustraciones de `bocetos/gemini` (no están en el repo) y las separa
 * en las piezas que el juego mueve. Escribe `public/assets/intro/*.webp` y dónde va cada una en
 * `src/scenes/intro/layers.json`. De cada escena hay una imagen principal y variantes con un solo cambio: la diferencia
 * entre las dos es la pieza. Cada escena está en su archivo de `tools/intro/`.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { blackjack } from './intro/blackjack.ts';
import { chips } from './intro/chips.ts';
import { contract } from './intro/contract.ts';
import { ENDING_BORROWS, ENDING_SCENES } from './intro/ending.ts';
import { hall } from './intro/hall.ts';
import { toWebp, type Borrowed, type Scene } from './intro/kit.ts';
import { lever } from './intro/lever.ts';
import { locked } from './intro/locked.ts';
import { shadow } from './intro/shadow.ts';
import { street } from './intro/street.ts';
import type { Rect } from './lib/layers.ts';

const OUT = 'public/assets/intro';
const LAYOUT = 'src/scenes/intro/layers.json';

const SCENES: Record<string, (page: Page) => Promise<Scene>> = {
  street,
  hall,
  lever,
  chips,
  shadow,
  blackjack,
  contract,
  locked,
  ...ENDING_SCENES,
};
const BORROWS: Readonly<Record<string, Borrowed>> = ENDING_BORROWS;

type Place = Rect & { from?: string };

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const only = process.argv.slice(2);
  const before: Record<string, Record<string, Place>> = existsSync(LAYOUT)
    ? (JSON.parse(readFileSync(LAYOUT, 'utf8')) as Record<string, Record<string, Place>>)
    : {};
  const layout: typeof before = {};
  mkdirSync(OUT, { recursive: true });
  for (const [id, build] of Object.entries(SCENES)) {
    if (only.length && !only.includes(id)) {
      if (before[id]) layout[id] = before[id];
      continue;
    }
    console.log(`  ${id}`);
    for (const [old, { from }] of Object.entries(before[id] ?? {}))
      if (!from) rmSync(`${OUT}/${id}-${old}.webp`, { force: true });
    const places: Record<string, Place> = {};
    let bytes = 0;
    for (const [name, from] of Object.entries(BORROWS[id] ?? {})) {
      const [owner = '', piece = ''] = from.split('-');
      const at = (layout[owner] ?? before[owner])?.[piece];
      if (!at) throw new Error(`${id}: no existe la pieza ${from}`);
      places[name] = { x: at.x, y: at.y, w: at.w, h: at.h, from };
    }
    for (const [name, layer] of Object.entries(await build(page))) {
      const webp = await toWebp(page, layer.image);
      writeFileSync(`${OUT}/${id}-${name}.webp`, webp);
      places[name] = { x: layer.x, y: layer.y, w: layer.w, h: layer.h };
      bytes += webp.length;
    }
    layout[id] = places;
    console.log(`    ${Object.keys(places).length} capas, ${Math.round(bytes / 1024)} KB`);
  }
  writeFileSync(LAYOUT, `${JSON.stringify(layout, null, 2)}\n`);
} finally {
  await browser.close();
}
