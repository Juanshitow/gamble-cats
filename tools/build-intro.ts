/**
 * Las capas de la intro (`npm run intro`): toma las ilustraciones de `bocetos/gemini` (no están en el repo) y las separa
 * en las piezas que el juego mueve. Escribe `public/assets/intro/*.webp` y dónde va cada una en
 * `src/scenes/intro/layers.json`. De cada escena hay una imagen principal y variantes con un solo cambio: la diferencia
 * entre las dos es la pieza. Cada escena está en su archivo de `tools/intro/`.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { blackjack } from './intro/blackjack.ts';
import { chips } from './intro/chips.ts';
import { contract } from './intro/contract.ts';
import { hall } from './intro/hall.ts';
import { toWebp } from './intro/kit.ts';
import { lever } from './intro/lever.ts';
import { locked } from './intro/locked.ts';
import { shadow } from './intro/shadow.ts';
import { street } from './intro/street.ts';
import type { Rect } from './lib/layers.ts';

const OUT = 'public/assets/intro';
const LAYOUT = 'src/scenes/intro/layers.json';

const SCENES = { street, hall, lever, chips, shadow, blackjack, contract, locked } as const;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const only = process.argv.slice(2);
  const before: Record<string, Record<string, Rect>> = existsSync(LAYOUT)
    ? (JSON.parse(readFileSync(LAYOUT, 'utf8')) as Record<string, Record<string, Rect>>)
    : {};
  const layout: typeof before = {};
  mkdirSync(OUT, { recursive: true });
  for (const [id, build] of Object.entries(SCENES)) {
    if (only.length && !only.includes(id)) {
      if (before[id]) layout[id] = before[id];
      continue;
    }
    console.log(`  ${id}`);
    for (const old of Object.keys(before[id] ?? {}))
      rmSync(`${OUT}/${id}-${old}.webp`, { force: true });
    const places: Record<string, Rect> = {};
    let bytes = 0;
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
