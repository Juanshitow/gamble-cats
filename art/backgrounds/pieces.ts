/**
 * Piezas de fondo compartidas por las dos vistas del casino: tragamonedas, cenefa de terciopelo
 * y papel tapiz. Todas dibujan sobre un PixelCanvas con colores de la paleta.
 */
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from '../sprites/canvas.ts';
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

/** Recuadro hundido con marco dorado y rayas (los de los Dados y el marcador de la Ruleta). */
export function plaque(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  solid(c, x, y, w, h, 3, 'gold_2');
  c.hline(x + 2, y + 1, w - 4, 'gold_4');
  c.hline(x + 2, y + h - 2, w - 4, 'gold_1');
  c.rect(x + 3, y + 3, w - 6, h - 6, 'ink');
  c.rect(x + 4, y + 4, w - 8, h - 8, 'night_1');
  for (let i = y + 4; i < y + h - 4; i += 2) c.hline(x + 4, i, w - 8, 'night_2');
}

/** Mesa de casino vista desde arriba: baranda de terciopelo con canto dorado y tapete verde. */
export function feltTable(c: PixelCanvas, w: number, h: number, r: number, rim: number): void {
  // Baranda: canto dorado y terciopelo abombado (claro arriba, oscuro abajo).
  roundedBox(c, 0, 0, w, h, r, (y, x, rw) => {
    c.hline(x, y, rw, y < 3 ? 'gold_4' : y > h - 5 ? 'gold_1' : 'gold_2');
    c.set(x, y, 'gold_3');
  });
  solid(c, 2, 2, w - 4, h - 4, r - 2, 'velvet_2');
  roundedBox(c, 3, 3, w - 6, h - 6, r - 3, (y, x, rw) => {
    c.hline(x, y, rw, y < 7 ? 'velvet_3' : y > h - 8 ? 'velvet_1' : 'velvet_2');
    c.hline(x, y, 2, 'velvet_3');
    c.hline(x + rw - 2, y, 2, 'velvet_1');
  });
  // Tapete: más claro en el medio, con sombra bajo la baranda.
  solid(c, rim, rim, w - rim * 2, h - rim * 2, r - rim + 2, 'felt_2');
  c.ditherEllipse(w / 2, h / 2, w / 2 - 22, h / 2 - 18, 'felt_3', 3);
  c.ditherEllipse(w / 2, h / 2, w / 2 - 54, h / 2 - 34, 'felt_3', 5);
  c.ditherOver(rim + 4, rim + 1, w - rim * 2 - 8, 4, 'felt_1', 11);
  c.ditherOver(rim + 1, rim + 6, 3, h - rim * 2 - 12, 'felt_1', 9);
}
