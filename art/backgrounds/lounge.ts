/**
 * La Sala VIP (640×360, docs/GDD.md §8): pared de terciopelo con papel tapiz, focos en el techo, el
 * nicho del Crupier en el centro, tarima de fieltro con alfombra roja y el borde dorado de adelante.
 * Los haces de luz y las mesas son sprites aparte: se prenden y se apagan.
 *
 * `bg_lounge_curtain`: media cortina para entrar y salir (la otra mitad es su espejo).
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { SCREEN } from './casinoLayout.ts';
import {
  CURTAIN,
  LOUNGE_EDGE_Y,
  LOUNGE_FLOOR_Y,
  LOUNGE_LAMP_Y,
  NICHE,
  STATION_SPOTS,
} from './loungeLayout.ts';
import { drawValance, mod, outlineRect } from './pieces.ts';

const W = SCREEN.width;
const H = SCREEN.height;
const CX = W / 2;
const DADO_Y = 168;

function drawWall(c: PixelCanvas): void {
  c.rect(0, 0, W, LOUNGE_FLOOR_Y, 'velvet_1');
  for (let i = 0; i < 8; i++) c.ditherOver(0, i * 10, W, 10, 'night_1', 14 - i * 2);
  // Papel tapiz: rombos punteados con un remache dorado en cada cruce.
  for (let y = 30; y < DADO_Y; y++) {
    for (let x = 0; x < W; x++) {
      const a = mod(x + y, 24);
      const b = mod(x - y, 24);
      if (a === 0 && b === 0) c.set(x, y, 'gold_2');
      else if ((a === 0 || b === 0) && y % 2 === 0) c.set(x, y, 'velvet_2');
    }
  }
  // Friso de madera con paneles.
  c.hline(0, DADO_Y, W, 'ink');
  c.hline(0, DADO_Y + 1, W, 'gold_3');
  c.hline(0, DADO_Y + 2, W, 'gold_1');
  c.hline(0, DADO_Y + 3, W, 'ink');
  c.rect(0, DADO_Y + 4, W, LOUNGE_FLOOR_Y - DADO_Y - 4, 'night_1');
  c.ditherOver(0, DADO_Y + 4, W, LOUNGE_FLOOR_Y - DADO_Y - 4, 'velvet_1', 9);
  for (let x = 6; x < W; x += 52) {
    c.rect(x, DADO_Y + 10, 44, LOUNGE_FLOOR_Y - DADO_Y - 20, 'velvet_1');
    outlineRect(c, x, DADO_Y + 10, 44, LOUNGE_FLOOR_Y - DADO_Y - 20, 'ink');
    outlineRect(c, x + 3, DADO_Y + 13, 38, LOUNGE_FLOOR_Y - DADO_Y - 26, 'gold_1');
  }
  c.rect(0, LOUNGE_FLOOR_Y - 5, W, 4, 'gold_1');
  c.hline(0, LOUNGE_FLOOR_Y - 5, W, 'gold_2');
  c.hline(0, LOUNGE_FLOOR_Y - 1, W, 'ink');
}

// ---- Piso: fieltro, alfombra y borde de la tarima -------------------------------------------------
function drawFloor(c: PixelCanvas): void {
  const top = LOUNGE_FLOOR_Y;
  c.rect(0, top, W, LOUNGE_EDGE_Y - top, 'felt_2');
  c.ditherOver(0, top, W, 5, 'felt_1', 11);
  c.ditherOver(0, top + 5, W, 8, 'felt_1', 5);
  for (let i = 0; i < 4; i++) {
    c.ditherOver(i * 14, top, 14, LOUNGE_EDGE_Y - top, 'felt_1', 11 - i * 3);
    c.ditherOver(W - (i + 1) * 14, top, 14, LOUNGE_EDGE_Y - top, 'felt_1', 11 - i * 3);
  }
  // Sombra de cada mesa y charco de luz a su alrededor.
  for (const spot of Object.values(STATION_SPOTS)) {
    c.ditherEllipse(spot.x, spot.y - 2, 70, 17, 'felt_3', 4);
    c.ditherEllipse(spot.x, spot.y - 1, 62, 9, 'felt_1', 13);
  }

  // Borde dorado y frente de la tarima.
  const edge = LOUNGE_EDGE_Y;
  c.hline(0, edge, W, 'ink');
  c.rect(0, edge + 1, W, 2, 'gold_3');
  c.rect(0, edge + 3, W, 2, 'gold_2');
  c.hline(0, edge + 5, W, 'gold_1');
  c.hline(0, edge + 6, W, 'ink');
  for (let x = 10; x < W; x += 36) c.hline(x, edge + 1, 4, 'gold_4');
  c.rect(0, edge + 7, W, H - edge - 7, 'velvet_1');
  c.ditherOver(0, edge + 7, W, 8, 'ink', 10);
  c.ditherOver(0, edge + 15, W, H - edge - 15, 'ink', 5);
  for (let x = 0; x < W; x += 40) c.vline(x, edge + 7, H - edge - 7, 'ink');

  // La alfombra, en perspectiva, baja de la tarima hacia ti.
  for (let y = top; y < H; y++) {
    const half = Math.round(58 + ((y - top) / (H - top)) * 74);
    const x0 = CX - half;
    c.rect(x0, y, half * 2, 1, 'velvet_2');
    c.ditherOver(x0, y, half * 2, 1, 'velvet_3', y < top + 60 ? 4 : 2);
    if (y >= edge && y < edge + 7) c.ditherOver(x0, y, half * 2, 1, 'velvet_1', 9);
    for (const side of [0, 1]) {
      const at = (d: number): number => (side === 0 ? x0 + d : W - 1 - x0 - d);
      c.set(at(0), y, 'ink');
      c.set(at(1), y, 'gold_2');
      c.set(at(2), y, 'gold_3');
      c.set(at(3), y, 'velvet_1');
      c.set(at(8), y, 'gold_1');
    }
  }
}

// ---- Nicho del Crupier ------------------------------------------------------------------------------
/** Columna dorada con capitel y base, iluminada desde la izquierda. */
function drawColumn(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  c.rect(x, y, w, h, 'ink');
  c.rect(x + 1, y, w - 2, h, 'gold_2');
  c.rect(x + 2, y, 2, h, 'gold_4');
  c.vline(x + 4, y, h, 'gold_3');
  for (let i = 6; i < w - 2; i += 3) c.vline(x + i, y + 8, h - 16, 'gold_1');
  c.vline(x + w - 2, y, h, 'gold_1');
  for (const [cy, ch] of [
    [y, 6],
    [y + h - 7, 7],
  ] as const) {
    c.rect(x - 2, cy, w + 4, ch, 'ink');
    c.rect(x - 1, cy + 1, w + 2, ch - 2, 'gold_2');
    c.hline(x - 1, cy + 1, w + 2, 'gold_4');
  }
}

function drawNiche(c: PixelCanvas): void {
  const { x, y, w, h } = NICHE;
  const floor = y + h;
  // Fondo: cortina oscura recogida.
  c.rect(x + 10, y + 26, w - 20, h - 26, 'ink');
  for (let xx = x + 12; xx < x + w - 12; xx++) {
    const fold = mod(xx - CX, 12);
    const color: PaletteName =
      fold < 2 ? 'ink' : fold < 6 ? 'night_1' : fold < 9 ? 'night_2' : 'night_1';
    c.vline(xx, y + 28, h - 28, color);
  }
  c.ditherEllipse(CX, floor - 34, 36, 38, 'night_3', 5);
  c.ditherEllipse(CX, floor - 34, 24, 28, 'night_3', 8);
  drawColumn(c, x, y + 26, 14, h - 26);
  drawColumn(c, x + w - 14, y + 26, 14, h - 26);
  // Dintel.
  c.rect(x - 6, y + 12, w + 12, 16, 'ink');
  c.rect(x - 5, y + 13, w + 10, 14, 'gold_2');
  c.hline(x - 5, y + 13, w + 10, 'gold_4');
  c.hline(x - 5, y + 14, w + 10, 'gold_3');
  c.hline(x - 5, y + 25, w + 10, 'gold_1');
  c.hline(x - 5, y + 26, w + 10, 'gold_1');
  for (const ox of [x + 2, x + w - 7]) {
    c.rect(ox, y + 17, 5, 5, 'ink');
    c.rect(ox + 1, y + 18, 3, 3, 'rare_mythic');
    c.set(ox + 1, y + 18, 'white');
  }
}

// ---- Cortinas de los costados ------------------------------------------------------------------------
const FOLDS: readonly PaletteName[] = [
  'velvet_1',
  'velvet_2',
  'velvet_3',
  'velvet_3',
  'velvet_2',
  'velvet_2',
  'velvet_1',
  'ink',
];

function sideWidth(y: number): number {
  const tie = 150;
  if (y < tie) return Math.round(50 - Math.pow(y / tie, 1.6) * 37);
  return Math.round(13 + Math.min(1, (y - tie) / 60) * 9);
}

function drawSideCurtains(c: PixelCanvas): void {
  for (let y = 0; y < LOUNGE_FLOOR_Y + 6; y++) {
    const cw = sideWidth(y);
    for (let x = 0; x < cw; x++) {
      const fold = Math.floor(((x / cw) * 3 * FOLDS.length) % FOLDS.length);
      const color = FOLDS[fold] ?? 'velvet_2';
      c.set(x, y, color);
      c.set(W - 1 - x, y, color);
    }
    c.set(cw, y, 'ink');
    c.set(W - 1 - cw, y, 'ink');
  }
  for (const side of [0, 1]) {
    const cw = sideWidth(150) + 2;
    const x0 = side === 0 ? 0 : W - cw;
    c.rect(x0, 146, cw, 8, 'ink');
    for (let y = 147; y < 153; y++)
      for (let x = x0; x < x0 + cw; x++) c.set(x, y, mod(x + y, 4) < 2 ? 'gold_3' : 'gold_2');
  }
}

/** Lámpara colgante sobre cada mesa; su haz (`lounge_beam`) se prende aparte. */
function drawLamps(c: PixelCanvas): void {
  for (const { x } of Object.values(STATION_SPOTS)) {
    const y = LOUNGE_LAMP_Y - 7;
    c.rect(x - 2, 18, 4, y - 18, 'ink');
    c.rect(x - 1, 18, 2, y - 18, 'gold_2');
    c.rect(x - 7, y, 14, 3, 'ink');
    c.rect(x - 9, y + 2, 18, 6, 'ink');
    c.rect(x - 6, y + 1, 12, 2, 'gold_2');
    c.rect(x - 8, y + 3, 16, 3, 'gold_2');
    c.hline(x - 7, y + 3, 8, 'gold_4');
    c.hline(x - 8, y + 6, 16, 'gold_1');
  }
}

export const loungeBackground = defineBackground({
  id: 'bg_lounge',
  size: [W, H],
  draw(c) {
    drawWall(c);
    drawFloor(c);
    drawNiche(c);
    drawLamps(c);
    drawSideCurtains(c);
    drawValance(c);
  },
});

export const loungeCurtain = defineBackground({
  id: 'bg_lounge_curtain',
  size: [CURTAIN.w, CURTAIN.h],
  draw(c) {
    const { w, h } = CURTAIN;
    for (let x = 0; x < w; x++) {
      // Pliegues anchos y suaves, un poco irregulares.
      const wave = Math.sin(x * 0.2) * 0.7 + Math.sin(x * 0.087 + 1) * 0.3;
      const color: PaletteName = wave > 0.1 ? 'velvet_2' : 'velvet_1';
      c.vline(x, 0, h, color);
      const next: PaletteName = wave > 0.1 ? 'velvet_3' : 'velvet_2';
      const level = wave > 0.1 ? Math.round((wave - 0.1) * 16) : Math.round((wave + 1) * 9);
      c.ditherOver(x, 0, 1, h, next, level);
      if (wave < -0.82) c.ditherOver(x, 0, 1, h, 'ink', 8);
    }
    // Más oscuro arriba; ruedo dorado con flecos abajo.
    for (let i = 0; i < 4; i++) c.ditherOver(0, i * 12, w, 12, 'velvet_1', 12 - i * 3);
    c.rect(0, h - 26, w, 2, 'gold_1');
    c.rect(0, h - 24, w, 3, 'gold_3');
    c.hline(0, h - 21, w, 'gold_2');
    for (let x = 0; x < w; x++)
      c.vline(x, h - 14, 14, x % 3 === 0 ? 'ink' : x % 3 === 1 ? 'gold_2' : 'gold_3');
    c.hline(0, h - 14, w, 'gold_1');
    // Borde de adentro: galón dorado.
    c.rect(w - 9, 0, 9, h, 'ink');
    c.rect(w - 8, 0, 6, h, 'gold_2');
    c.rect(w - 7, 0, 2, h, 'gold_3');
    for (let y = 0; y < h; y += 8) c.rect(w - 6, y + 2, 3, 3, 'gold_4');
  },
});
