/**
 * Vista previa rápida del arte, sin regenerar el atlas: dibuja sprites (o un pedazo de un fondo)
 * ampliados en un PNG. Para mirar mientras se dibuja; lo definitivo sigue siendo `npm run art`.
 *
 *   npm run peek -- <escala> <id[:anim[:frame]]>...      sprites, uno al lado del otro
 *   npm run peek -- <escala> bg:<id> [x y w h]           un fondo, entero o recortado
 *
 * Sin `anim` toma la primera animación; `anim:*` muestra todos sus frames. Sale en
 * `screenshots/peek.png` (o donde diga `--out=ruta.png`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { ALL_BACKGROUNDS, ALL_SPRITES } from '../art/index.ts';
import { PALETTE } from '../art/palette.ts';
import { PixelCanvas } from '../art/sprites/canvas.ts';
import { frameRows, type FrameDef } from '../art/sprites/dsl.ts';
import { encodePng } from './lib/png.ts';

const GAP = 3;
/** Ancho de la hoja (en píxeles del juego) antes de pasar a la fila siguiente. */
const SHEET_W = 220;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function background(id: string, area: readonly number[]): PixelCanvas {
  const def = ALL_BACKGROUNDS.find((b) => b.id === id) ?? fail(`No existe el fondo "${id}".`);
  const full = new PixelCanvas(def.size[0], def.size[1]);
  def.draw(full);
  const [x = 0, y = 0, w = full.width, h = full.height] = area;
  const cut = new PixelCanvas(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cut.set(i, j, full.get(x + i, y + j));
  return cut;
}

function sheet(queries: readonly string[]): PixelCanvas {
  const items = queries.flatMap((query) => {
    const [id = '', animName, which = '0'] = query.split(':');
    const def = ALL_SPRITES.find((s) => s.id === id) ?? fail(`No existe el sprite "${id}".`);
    const anim =
      def.animations[animName ?? Object.keys(def.animations)[0] ?? ''] ??
      fail(`"${id}" no tiene la animación "${animName ?? ''}".`);
    const frame = anim.frames[Number(which)];
    const frames: readonly FrameDef[] =
      which === '*' ? anim.frames : [frame ?? fail(`"${query}": no existe ese frame.`)];
    return frames.map((f) => ({ rows: frameRows(f), def }));
  });
  const width = Math.max(SHEET_W, ...items.map(({ def }) => def.size[0] + GAP * 2));
  let x = GAP;
  let y = GAP;
  let rowH = 0;
  const placed = items.map((item) => {
    const [w, h] = item.def.size;
    if (x + w + GAP > width) {
      x = GAP;
      y += rowH + GAP;
      rowH = 0;
    }
    const at = { ...item, x, y };
    x += w + GAP;
    rowH = Math.max(rowH, h);
    return at;
  });
  const canvas = new PixelCanvas(width, y + rowH + GAP, 'felt_2');
  for (const { rows, def, x: px, y: py } of placed) canvas.stamp(rows, def.legend, px, py);
  return canvas;
}

const args = process.argv.slice(2);
const out =
  args.find((a) => a.startsWith('--out='))?.slice('--out='.length) ?? 'screenshots/peek.png';
const [scaleArg, first, ...rest] = args.filter((a) => !a.startsWith('--'));
const scale = Number(scaleArg);
if (!Number.isInteger(scale) || scale < 1 || first === undefined)
  fail('Uso: npm run peek -- <escala> <id[:anim[:frame]]>...  |  <escala> bg:<id> [x y w h]');

const canvas = first.startsWith('bg:')
  ? background(first.slice('bg:'.length), rest.map(Number))
  : sheet([first, ...rest]);
const width = canvas.width * scale;
const height = canvas.height * scale;
const data = new Uint8Array(width * height * 4);
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const color = canvas.get(Math.floor(x / scale), Math.floor(y / scale));
    if (color === null) continue;
    const rgb = parseInt(PALETTE[color].slice(1), 16);
    data.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], (y * width + x) * 4);
  }
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, encodePng({ width, height, data }));
console.log(`${out} (${canvas.width}×${canvas.height} a ${scale}×)`);
