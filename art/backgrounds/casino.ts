/**
 * Fondo del casino v1 (640×360). Capas, de atrás hacia adelante:
 * pared con papel tapiz → foco de luz sobre el escenario → tragamonedas → cortinas y cenefa
 * de terciopelo → baranda dorada → mesa de fieltro. Las luces de las tragamonedas se animan
 * aparte (sprite `bg_slot_lights`), encima de este fondo.
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { RAIL_H, RAIL_Y, SCREEN, SLOT_MACHINE, SLOT_MACHINES, STAGE_X } from './casinoLayout.ts';

const W = SCREEN.width;
const H = SCREEN.height;
const CHAIR_RAIL_Y = 148;
const VALANCE_BOTTOM = 16;

// ---- Pared -------------------------------------------------------------------------------------
function drawWall(c: PixelCanvas): void {
  c.fill('night_2');
  // Arriba más oscuro: degradado tramado hacia night_1.
  for (let i = 0; i < 5; i++) c.dither(0, i * 8, W, 8, 'night_1', 'night_2', 3 + i * 3);

  // Papel tapiz: rombos de líneas punteadas con un remache dorado en cada cruce.
  for (let y = 24; y < CHAIR_RAIL_Y; y++) {
    for (let x = 0; x < W; x++) {
      const a = mod(x + y, 16);
      const b = mod(x - y, 16);
      if (a === 0 && b === 0) c.set(x, y, 'gold_1');
      else if ((a === 0 || b === 0) && y % 2 === 0) c.set(x, y, 'night_3');
    }
  }

  // Moldura dorada a media pared y zócalo oscuro con paneles.
  c.hline(0, CHAIR_RAIL_Y, W, 'gold_3');
  c.hline(0, CHAIR_RAIL_Y + 1, W, 'gold_2');
  c.hline(0, CHAIR_RAIL_Y + 2, W, 'gold_1');
  c.hline(0, CHAIR_RAIL_Y + 3, W, 'ink');
  c.rect(0, CHAIR_RAIL_Y + 4, W, RAIL_Y - CHAIR_RAIL_Y - 4, 'night_1');
  for (let x = 4; x < W; x += 46) {
    outlineRect(c, x, CHAIR_RAIL_Y + 10, 38, RAIL_Y - CHAIR_RAIL_Y - 16, 'night_2');
  }
}

// ---- Foco de luz sobre Mamá ----------------------------------------------------------------
function drawSpotlight(c: PixelCanvas): void {
  const top = 32;
  for (let y = top; y < RAIL_Y; y++) {
    const half = Math.round(10 + (y - top) * 0.34);
    c.ditherOver(STAGE_X - half, y, half * 2, 1, 'night_3', 4);
    const core = Math.round(half * 0.55);
    c.ditherOver(STAGE_X - core, y, core * 2, 1, 'night_3', 8);
  }
  // Lámpara colgante.
  c.rect(STAGE_X - 1, VALANCE_BOTTOM + 8, 2, 4, 'gold_1');
  c.rect(STAGE_X - 6, 28, 12, 1, 'ink');
  c.rect(STAGE_X - 7, 29, 14, 3, 'gold_2');
  c.hline(STAGE_X - 6, 29, 6, 'gold_3');
  c.rect(STAGE_X - 8, 32, 16, 1, 'ink');
  c.rect(STAGE_X - 5, 33, 10, 1, 'gold_4');
  c.rect(STAGE_X - 3, 34, 6, 1, 'white');
}

// ---- Tragamonedas ----------------------------------------------------------------------------
interface Scheme {
  base: PaletteName;
  light: PaletteName;
  dark: PaletteName;
}

const RED: Scheme = { base: 'velvet_2', light: 'velvet_3', dark: 'velvet_1' };
const SCHEMES: readonly Scheme[] = [
  RED,
  { base: 'night_3', light: 'rare_epic', dark: 'night_2' },
  { base: 'felt_2', light: 'felt_3', dark: 'felt_1' },
];

function drawSlotMachine(c: PixelCanvas, x: number, y: number, s: Scheme): void {
  const w = SLOT_MACHINE.w;
  const h = SLOT_MACHINE.h;

  // Marquesina dorada con bombillas (apagadas; las encendidas son el sprite animado).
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
    c.hline(machineCenter(x) - i, y + 53 + i, i * 2 + 1, 'gold_3');
    c.hline(machineCenter(x) - i, y + 66 - i, i * 2 + 1, 'gold_2');
  }

  // Bandeja de monedas y base.
  c.rect(x + 9, y + 72, w - 18, 4, 'ink');
  c.hline(x + 10, y + 75, w - 20, 'gold_1');
  c.rect(x + 1, y + h - 5, w - 2, 4, 'gold_2');
  c.hline(x + 1, y + h - 5, w - 2, 'gold_3');

  // Palanca a la derecha.
  c.rect(x + w, y + 22, 2, 20, 'ink');
  c.vline(x + w, y + 23, 18, 'gold_2');
  c.rect(x + w - 1, y + 16, 4, 6, 'ink');
  c.rect(x + w - 1, y + 17, 3, 4, 'velvet_3');
  c.set(x + w - 1, y + 17, 'white');
  c.rect(x + w - 1, y + 40, 3, 4, 'grey_1');
}

/** Centro horizontal de un gabinete. */
function machineCenter(x: number): number {
  return x + SLOT_MACHINE.w / 2 - 1;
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

// ---- Cortinas y cenefa ---------------------------------------------------------------------
const FOLD_COLORS: readonly PaletteName[] = [
  'velvet_1',
  'velvet_2',
  'velvet_2',
  'velvet_3',
  'velvet_3',
  'velvet_2',
  'velvet_2',
  'velvet_1',
];

/** Ancho de la cortina a cada altura: se estrecha hacia el lazo y se abre abajo. */
function curtainWidth(y: number): number {
  const tie = CHAIR_RAIL_Y;
  return y < tie
    ? Math.round(48 - (y / tie) * 16)
    : Math.round(32 + ((y - tie) / (RAIL_Y - tie)) * 12);
}

function drawCurtains(c: PixelCanvas): void {
  for (let y = 0; y < RAIL_Y; y++) {
    const cw = curtainWidth(y);
    for (let x = 0; x < cw; x++) {
      const fold = Math.floor(((x / cw) * 4 * FOLD_COLORS.length) % FOLD_COLORS.length);
      const color = FOLD_COLORS[fold] ?? 'velvet_2';
      c.set(x, y, color);
      c.set(W - 1 - x, y, color === 'velvet_3' ? 'velvet_2' : color);
    }
    // Borde interior: sombra y contorno.
    c.set(cw - 2, y, 'velvet_1');
    c.set(cw - 1, y, 'ink');
    c.set(W - cw + 1, y, 'velvet_1');
    c.set(W - cw, y, 'ink');
  }

  // Lazos dorados.
  for (const side of [0, 1]) {
    const cw = curtainWidth(CHAIR_RAIL_Y);
    const x0 = side === 0 ? 0 : W - cw;
    for (let y = CHAIR_RAIL_Y - 3; y <= CHAIR_RAIL_Y + 3; y++) {
      for (let x = x0; x < x0 + cw; x++) {
        c.set(x, y, mod(x + y, 4) < 2 ? 'gold_3' : 'gold_2');
      }
    }
    c.hline(x0, CHAIR_RAIL_Y - 4, cw, 'ink');
    c.hline(x0, CHAIR_RAIL_Y + 4, cw, 'ink');
    // Borla.
    const tx = side === 0 ? cw - 4 : W - cw;
    c.rect(tx - 1, CHAIR_RAIL_Y + 4, 6, 14, 'ink');
    c.rect(tx, CHAIR_RAIL_Y + 5, 4, 12, 'gold_2');
    c.vline(tx, CHAIR_RAIL_Y + 5, 12, 'gold_3');
    c.vline(tx + 3, CHAIR_RAIL_Y + 5, 12, 'gold_1');
  }

  // Cenefa: barra dorada + terciopelo con festones + flecos dorados.
  c.rect(0, 0, W, 3, 'gold_2');
  c.hline(0, 0, W, 'gold_3');
  c.hline(0, 3, W, 'ink');
  for (let x = 0; x < W; x++) {
    const t = (mod(x, 32) - 16) / 16;
    const depth = Math.round(10 * Math.sqrt(Math.max(0, 1 - t * t)));
    const bottom = VALANCE_BOTTOM + depth;
    for (let y = 4; y < bottom; y++) {
      const crease = mod(x, 32) === 0;
      c.set(x, y, crease ? 'velvet_1' : y < 7 ? 'velvet_3' : 'velvet_2');
    }
    c.set(x, bottom - 1, 'velvet_1');
    c.set(x, bottom, x % 2 === 0 ? 'gold_4' : 'gold_2');
    c.set(x, bottom + 1, 'gold_2');
    c.set(x, bottom + 2, x % 2 === 0 ? 'gold_1' : 'ink');
  }
}

// ---- Mesa: baranda dorada y fieltro ---------------------------------------------------------
function drawTable(c: PixelCanvas): void {
  const ry = RAIL_Y;
  c.hline(0, ry, W, 'ink');
  c.rect(0, ry + 1, W, 2, 'gold_3');
  c.rect(0, ry + 3, W, 2, 'gold_2');
  c.hline(0, ry + 5, W, 'gold_1');
  c.hline(0, ry + RAIL_H - 1, W, 'ink');
  for (let x = 12; x < W; x += 40) c.hline(x, ry + 1, 3, 'gold_4');

  const top = ry + RAIL_H;
  c.rect(0, top, W, H - top, 'felt_2');
  c.dither(0, top, W, 3, 'felt_2', 'felt_1', 10);
  // Más oscuro hacia abajo y hacia los costados.
  for (let i = 0; i < 6; i++) c.ditherOver(0, 300 + i * 10, W, 10, 'felt_1', 2 + i * 2);
  for (let i = 0; i < 5; i++) {
    c.ditherOver(i * 12, top, 12, H - top, 'felt_1', 10 - i * 2);
    c.ditherOver(W - (i + 1) * 12, top, 12, H - top, 'felt_1', 10 - i * 2);
  }
  // Charco de luz del foco y línea impresa de la mesa.
  c.ditherEllipse(STAGE_X, top + 16, 130, 28, 'felt_3', 5);
  c.ditherEllipse(STAGE_X, top + 14, 70, 14, 'felt_3', 8);
  for (let a = 0; a <= 180; a += 0.25) {
    const rad = (a * Math.PI) / 180;
    const x = Math.round(STAGE_X + Math.cos(rad) * 190);
    const y = Math.round(top + Math.sin(rad) * 92);
    if (y > top + 2 && mod(x, 6) < 4) c.set(x, y, 'felt_3');
  }
  // Sombra del cojín sobre el fieltro.
  c.ditherEllipse(STAGE_X, top + 6, 44, 5, 'felt_1', 12);
}

// ---- Utilidades -----------------------------------------------------------------------------
function outlineRect(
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

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export const casinoBackground = defineBackground({
  id: 'bg_casino',
  size: [W, H],
  draw(c) {
    drawWall(c);
    drawSpotlight(c);
    SLOT_MACHINES.forEach((m, i) =>
      drawSlotMachine(c, m.x, m.y, SCHEMES[i % SCHEMES.length] ?? RED),
    );
    drawCurtains(c);
    drawTable(c);
  },
});
