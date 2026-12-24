/**
 * Piezas de fondo compartidas por las dos vistas del casino: tragamonedas, cenefa de terciopelo
 * y papel tapiz. Todas dibujan sobre un PixelCanvas con colores de la paleta.
 */
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from '../sprites/canvas.ts';
import { darkenFelt, GREEN_LIGHT, relight } from './light.ts';
import { SCREEN, TOP_SLOT_MACHINE } from './casinoLayout.ts';

const W = SCREEN.width;

export interface Scheme {
  base: PaletteName;
  light: PaletteName;
  dark: PaletteName;
}

const RED: Scheme = { base: 'velvet_2', light: 'velvet_3', dark: 'velvet_1' };

/** Colores de gabinete: rojo, morado y verde, alternados. */
export const SCHEMES: readonly Scheme[] = [
  RED,
  { base: 'night_3', light: 'rare_epic', dark: 'night_2' },
  { base: 'felt_2', light: 'felt_3', dark: 'felt_1' },
];

export function schemeAt(i: number): Scheme {
  return SCHEMES[i % SCHEMES.length] ?? RED;
}

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function outlineRect(
  c: PixelCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  color: PaletteName,
): void {
  c.hline(x, y, w, color);
  c.hline(x, y + h - 1, w, color);
  c.vline(x, y, h, color);
  c.vline(x + w - 1, y, h, color);
}

/** Papel tapiz: rombos de líneas punteadas con un remache dorado en cada cruce. */
export function drawWallpaper(c: PixelCanvas, y0: number, y1: number): void {
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < W; x++) {
      const a = mod(x + y, 16);
      const b = mod(x - y, 16);
      if (a === 0 && b === 0) c.set(x, y, 'gold_1');
      else if ((a === 0 || b === 0) && y % 2 === 0) c.set(x, y, 'night_3');
    }
  }
}

/** Cenefa de terciopelo con festones y flecos dorados, de lado a lado (alto ≈ 30 px). */
export function drawValance(c: PixelCanvas, bottom = 16): void {
  c.rect(0, 0, W, 3, 'gold_2');
  c.hline(0, 0, W, 'gold_3');
  c.hline(0, 3, W, 'ink');
  for (let x = 0; x < W; x++) {
    const t = (mod(x, 32) - 16) / 16;
    const depth = Math.round(10 * Math.sqrt(Math.max(0, 1 - t * t)));
    const edge = bottom + depth;
    for (let y = 4; y < edge; y++) {
      const crease = mod(x, 32) === 0;
      c.set(x, y, crease ? 'velvet_1' : y < 7 ? 'velvet_3' : 'velvet_2');
    }
    c.set(x, edge - 1, 'velvet_1');
    c.set(x, edge, x % 2 === 0 ? 'gold_4' : 'gold_2');
    c.set(x, edge + 1, 'gold_2');
    c.set(x, edge + 2, x % 2 === 0 ? 'gold_1' : 'ink');
  }
}

/** Tragamonedas de frente (36×82 + palanca a la derecha). Las bombillas se dibujan apagadas. */
export function drawSlotMachine(c: PixelCanvas, x: number, y: number, s: Scheme): void {
  const w = TOP_SLOT_MACHINE.w;
  const h = TOP_SLOT_MACHINE.h;
  const center = x + w / 2 - 1;

  // Marquesina dorada (las bombillas encendidas son el sprite animado `bg_slot_lights`).
  c.rect(x + 3, y, w - 6, 1, 'ink');
  c.rect(x + 2, y + 1, w - 4, 11, 'ink');
  c.rect(x + 3, y + 1, w - 6, 10, 'gold_2');
  c.hline(x + 4, y + 1, w - 8, 'gold_3');
  c.vline(x + 3, y + 2, 8, 'gold_3');
  c.vline(x + w - 4, y + 2, 9, 'gold_1');
  c.rect(x + 5, y + 3, w - 10, 6, 'night_1');
  for (let i = 0; i < 7; i++) c.rect(x + 6 + i * 4, y + 4, 2, 2, 'gold_1');

  // Gabinete.
  c.rect(x, y + 12, w, h - 12, 'ink');
  c.rect(x + 1, y + 13, w - 2, h - 14, s.base);
  c.rect(x + 1, y + 13, 2, h - 14, s.light);
  c.rect(x + w - 4, y + 13, 3, h - 14, s.dark);

  // Pantalla con tres rodillos: 7, cereza y campana.
  const sx = x + 5;
  const sy = y + 16;
  c.rect(sx, sy, 26, 22, 'gold_2');
  c.hline(sx, sy, 26, 'gold_3');
  c.vline(sx, sy, 22, 'gold_3');
  c.hline(sx, sy + 21, 26, 'gold_1');
  c.vline(sx + 25, sy, 22, 'gold_1');
  c.rect(sx + 1, sy + 1, 24, 20, 'ink');
  for (let i = 0; i < 3; i++) {
    const rx = sx + 3 + i * 7;
    c.rect(rx, sy + 3, 6, 16, 'cream');
    c.hline(rx, sy + 3, 6, 'rare_common');
    c.hline(rx, sy + 18, 6, 'rare_common');
    c.dither(rx, sy + 4, 6, 2, 'cream', 'rare_common', 6);
    c.dither(rx, sy + 16, 6, 2, 'cream', 'rare_common', 6);
  }
  drawSeven(c, sx + 4, sy + 8);
  drawCherry(c, sx + 10, sy + 8);
  drawBell(c, sx + 17, sy + 8);
  c.set(sx + 2, sy + 10, 'velvet_3');
  c.set(sx + 23, sy + 10, 'velvet_3');

  // Botonera.
  c.hline(x + 1, y + 41, w - 2, 'ink');
  c.hline(x + 1, y + 42, w - 2, s.light);
  const buttons: PaletteName[] = ['rare_special', 'rare_uncommon', 'velvet_3'];
  buttons.forEach((color, i) => {
    const bx = x + 7 + i * 8;
    c.rect(bx - 1, y + 44, 6, 4, 'ink');
    c.rect(bx, y + 45, 4, 2, color);
    c.set(bx, y + 45, 'white');
  });

  // Panel inferior con un rombo dorado.
  c.rect(x + 5, y + 51, w - 10, 18, 'ink');
  c.rect(x + 6, y + 52, w - 12, 16, s.dark);
  for (let i = 0; i <= 6; i++) {
    c.hline(center - i, y + 53 + i, i * 2 + 1, 'gold_3');
    c.hline(center - i, y + 66 - i, i * 2 + 1, 'gold_2');
  }

  // Bandeja de monedas y base.
  c.rect(x + 9, y + 72, w - 18, 4, 'ink');
  c.hline(x + 10, y + 75, w - 20, 'gold_1');
  c.rect(x + 1, y + h - 5, w - 2, 4, 'gold_2');
  c.hline(x + 1, y + h - 5, w - 2, 'gold_3');

  // Palanca.
  c.rect(x + w, y + 22, 2, 20, 'ink');
  c.vline(x + w, y + 23, 18, 'gold_2');
  c.rect(x + w - 1, y + 16, 4, 6, 'ink');
  c.rect(x + w - 1, y + 17, 3, 4, 'velvet_3');
  c.set(x + w - 1, y + 17, 'white');
  c.rect(x + w - 1, y + 40, 3, 4, 'grey_1');
}

function drawSeven(c: PixelCanvas, x: number, y: number): void {
  c.hline(x, y, 4, 'velvet_3');
  c.set(x + 3, y + 1, 'velvet_3');
  c.set(x + 2, y + 2, 'velvet_3');
  c.set(x + 2, y + 3, 'velvet_2');
  c.set(x + 1, y + 4, 'velvet_2');
  c.set(x + 1, y + 5, 'velvet_2');
}

function drawCherry(c: PixelCanvas, x: number, y: number): void {
  c.set(x + 2, y, 'felt_2');
  c.set(x + 1, y + 1, 'felt_2');
  c.set(x + 3, y + 1, 'felt_2');
  c.rect(x, y + 2, 2, 2, 'velvet_3');
  c.rect(x + 3, y + 3, 2, 2, 'velvet_2');
  c.set(x, y + 2, 'white');
}

function drawBell(c: PixelCanvas, x: number, y: number): void {
  c.set(x + 2, y, 'gold_2');
  c.rect(x + 1, y + 1, 3, 3, 'gold_3');
  c.hline(x, y + 4, 5, 'gold_2');
  c.set(x + 2, y + 5, 'gold_1');
  c.set(x + 1, y + 1, 'gold_4');
}

/** Caja con las esquinas recortadas `r` px y contorno de tinta; devuelve el hueco de adentro. */
export function roundedBox(
  c: PixelCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  row: (y: number, x: number, w: number) => void,
): void {
  for (let i = 0; i < h; i++) {
    const edge = Math.min(i, h - 1 - i);
    const cut = edge < r ? Math.round(r - Math.sqrt(r * r - (r - edge) * (r - edge))) : 0;
    c.hline(x + cut, y + i, w - cut * 2, 'ink');
    if (edge > 0) row(y + i, x + cut + 1, w - cut * 2 - 2);
  }
}

/** Caja maciza: contorno de tinta y relleno. */
export function solid(
  c: PixelCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: PaletteName,
): void {
  roundedBox(c, x, y, w, h, r, (ry, rx, rw) => c.hline(rx, ry, rw, color));
}

/** Recuadro hundido con marco de oro (los de los Dados y el marcador de la Ruleta). */
export function plaque(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  solid(c, x, y, w, h, 3, 'gold_2');
  c.hline(x + 2, y + 1, w - 4, 'gold_4');
  c.vline(x + 1, y + 2, h - 4, 'gold_3');
  c.vline(x + w - 2, y + 2, h - 4, 'gold_1');
  c.hline(x + 2, y + h - 2, w - 4, 'gold_1');
  c.rect(x + 3, y + 3, w - 6, h - 6, 'ink');
  c.rect(x + 4, y + 4, w - 8, h - 8, 'night_1');
  c.hline(x + 4, y + h - 5, w - 8, 'plum_1');
}

/** Rectángulo redondeado liso, sin contorno, metido `inset` px hacia adentro de uno de w×h. */
function insetFill(
  c: PixelCanvas,
  inset: number,
  w: number,
  h: number,
  r: number,
  color: (y: number) => PaletteName,
): void {
  const radius = Math.max(0, r - inset);
  for (let y = inset; y < h - inset; y++) {
    const edge = Math.min(y - inset, h - inset - 1 - y);
    const cut =
      edge < radius
        ? Math.round(radius - Math.sqrt(radius * radius - (radius - edge) * (radius - edge)))
        : 0;
    c.hline(inset + cut, y, w - (inset + cut) * 2, color(y));
  }
}

/** La baranda, del canto hacia el paño: un rollo de terciopelo con el lomo iluminado. */
const ROLL: readonly PaletteName[] = [
  'velvet_1',
  'velvet_2',
  'velvet_3',
  'velvet_3',
  'velvet_2',
  'velvet_2',
  'velvet_1',
  'velvet_0',
];
const ROLL_SHADE: Partial<Record<PaletteName, PaletteName>> = {
  velvet_3: 'velvet_2',
  velvet_2: 'velvet_1',
  velvet_1: 'velvet_0',
};

/**
 * Mesa de casino vista desde arriba: canto de oro, baranda de terciopelo y paño verde con luz en el
 * medio, un hilo bordado que sigue el borde y un abanico en cada esquina.
 */
export function feltTable(c: PixelCanvas, w: number, h: number, r: number, rim: number): void {
  roundedBox(c, 0, 0, w, h, r, (y, x, rw) => {
    c.hline(x, y, rw, y < 2 ? 'gold_4' : y < 4 ? 'gold_3' : y > h - 4 ? 'gold_1' : 'gold_2');
    c.set(x, y, 'gold_4');
    c.set(x + rw - 1, y, 'gold_1');
  });
  const last = rim - 2;
  for (let i = 3; i <= last; i++) {
    const tone = ROLL[Math.round(((i - 3) / (last - 3)) * (ROLL.length - 1))] ?? 'velvet_2';
    insetFill(c, i, w, h, r, (y) => (y > h - rim ? (ROLL_SHADE[tone] ?? tone) : tone));
  }
  insetFill(c, rim - 1, w, h, r, (y) => (y < rim ? 'gold_1' : 'gold_2'));
  solid(c, rim, rim, w - rim * 2, h - rim * 2, r - rim + 2, 'felt_2');

  // La luz: un óvalo más claro en el medio, con el borde limpio.
  const [cx, cy] = [w / 2, h / 2];
  relight(
    c,
    rim + 1,
    rim + 1,
    w - rim - 1,
    h - rim - 1,
    GREEN_LIGHT,
    (x, y) => {
      const d = Math.hypot((x + 0.5 - cx) / (cx - rim), (y + 0.5 - cy) / (cy - rim));
      return Math.max(0, Math.min(1, (1.35 - d) * 1.1));
    },
    0.06,
  );
  // Hilo bordado y abanicos de las esquinas.
  const inset = rim + 5;
  const thread = (x: number, y: number): void => darkenFelt(c, x, y);
  for (let x = inset + 12; x < w - inset - 12; x++)
    for (const y of [inset, h - 1 - inset]) thread(x, y);
  for (let y = inset + 12; y < h - inset - 12; y++)
    for (const x of [inset, w - 1 - inset]) thread(x, y);
  for (let y = 0; y <= 13; y++) {
    for (let x = 0; x <= 13; x++) {
      const d = Math.round(Math.hypot(x, y));
      if (d !== 12 && d !== 8 && d !== 4) continue;
      for (const px of [inset + x, w - 1 - inset - x])
        for (const py of [inset + y, h - 1 - inset - y]) thread(px, py);
    }
  }
  // La baranda da sombra arriba y a la izquierda.
  for (let y = rim + 1; y < h - rim - 1; y++)
    for (let x = rim + 1; x < w - rim - 1; x++) if (y < rim + 4 || x < rim + 3) darkenFelt(c, x, y);
}
