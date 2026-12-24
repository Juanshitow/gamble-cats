/**
 * Sprites dibujados con el lienzo (PixelCanvas) en vez de carácter por carácter: los muebles grandes
 * de la Sala VIP. El lienzo se convierte a filas del DSL con una leyenda propia (un carácter por
 * color de la paleta), así pasan por la misma validación y el mismo atlas que los demás.
 */
import { PALETTE_NAMES, type PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { TRANSPARENT, type Legend, type Rows } from './dsl.ts';

const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const CHAR_OF = new Map<PaletteName, string>(
  PALETTE_NAMES.map((name, i) => [name, CHARS.charAt(i)]),
);

export const CANVAS_LEGEND: Legend = Object.fromEntries(
  [...CHAR_OF].map(([name, ch]) => [ch, name] as const),
);

export function canvasRows(canvas: PixelCanvas): Rows {
  const rows: string[] = [];
  for (let y = 0; y < canvas.height; y++) {
    let row = '';
    for (let x = 0; x < canvas.width; x++) {
      const color = canvas.get(x, y);
      row += color === null ? TRANSPARENT : (CHAR_OF.get(color) ?? TRANSPARENT);
    }
    rows.push(row);
  }
  return rows;
}

/** Un frame de w×h dibujado con `draw`. */
export function drawn(w: number, h: number, draw: (c: PixelCanvas) => void): Rows {
  const canvas = new PixelCanvas(w, h);
  draw(canvas);
  return canvasRows(canvas);
}

/** Contorno de tinta de 1 px alrededor de lo dibujado (hacia afuera, dentro del lienzo). */
export function inkOutline(c: PixelCanvas): void {
  const edge: [number, number][] = [];
  c.forEach((x, y, color) => {
    if (color !== null) return;
    const touches = [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ].some(([nx = 0, ny = 0]) => c.get(nx, ny) !== null);
    if (touches) edge.push([x, y]);
  });
  for (const [x, y] of edge) c.set(x, y, 'ink');
}

/** Con las luces apagadas: cada color baja a uno más oscuro de la misma familia. */
const DIM: Readonly<Partial<Record<PaletteName, PaletteName>>> = {
  white: 'grey_2',
  cream: 'grey_1',
  fur_cream: 'grey_1',
  rare_common: 'grey_1',
  grey_2: 'grey_1',
  grey_1: 'night_2',
  gold_4: 'gold_2',
  gold_3: 'gold_1',
  rare_legendary: 'gold_1',
  gold_2: 'gold_1',
  gold_1: 'gold_0',
  gold_0: 'velvet_0',
  velvet_3: 'velvet_1',
  velvet_2: 'velvet_1',
  velvet_1: 'velvet_0',
  velvet_0: 'night_1',
  felt_3: 'felt_1',
  felt_lit: 'felt_1',
  felt_2: 'felt_1',
  felt_1: 'felt_0',
  night_3: 'night_2',
  night_2: 'night_1',
  neon_orange: 'gold_1',
  fur_orange_1: 'gold_1',
  fur_orange_2: 'gold_1',
  pink: 'grey_1',
  rare_uncommon: 'felt_1',
  rare_special: 'night_3',
  rare_epic: 'night_2',
  rare_mythic: 'velvet_1',
  pastel_blue: 'grey_1',
  pastel_lilac: 'night_3',
  pastel_mint: 'felt_1',
  plum_3: 'plum_1',
  plum_2: 'plum_1',
  plum_1: 'night_1',
  teal_2: 'teal_1',
  teal_1: 'night_2',
  fur_cream_1: 'grey_1',
  fur_cream_0: 'night_3',
};

export function dimmed(rows: Rows): Rows {
  const map = new Map<string, string>();
  for (const [from, to] of Object.entries(DIM) as [PaletteName, PaletteName][]) {
    const a = CHAR_OF.get(from);
    const b = CHAR_OF.get(to);
    if (a !== undefined && b !== undefined) map.set(a, b);
  }
  return rows.map((row) => [...row].map((ch) => map.get(ch) ?? ch).join(''));
}
