/**
 * Fondo del casino, vista FRONTAL (640×360). Capas, de atrás hacia adelante:
 * pared con papel tapiz → foco de luz sobre Mamá → tragamonedas → cortinas y cenefa de
 * terciopelo → baranda dorada → mesa de fieltro. Las luces de las tragamonedas se animan
 * aparte (sprite `bg_slot_lights`), encima de este fondo.
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { CUSHION_SIZE, FRONT, RAIL_H, RAIL_Y, SCREEN, STAGE_X } from './casinoLayout.ts';
import {
  drawSlotMachine,
  drawValance,
  drawWallpaper,
  mod,
  outlineRect,
  schemeAt,
} from './pieces.ts';

const W = SCREEN.width;
const H = SCREEN.height;
const CHAIR_RAIL_Y = 148;

// ---- Pared -------------------------------------------------------------------------------------
function drawWall(c: PixelCanvas): void {
  c.fill('night_2');
  // Arriba más oscuro: degradado tramado hacia night_1.
  for (let i = 0; i < 5; i++) c.dither(0, i * 8, W, 8, 'night_1', 'night_2', 3 + i * 3);
  drawWallpaper(c, 24, CHAIR_RAIL_Y);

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
    const half = Math.round(12 + (y - top) * 0.42);
    c.ditherOver(STAGE_X - half, y, half * 2, 1, 'night_3', 4);
    const core = Math.round(half * 0.55);
    c.ditherOver(STAGE_X - core, y, core * 2, 1, 'night_3', 8);
  }
  // Lámpara colgante.
  c.rect(STAGE_X - 1, 24, 2, 4, 'gold_1');
  c.rect(STAGE_X - 6, 28, 12, 1, 'ink');
  c.rect(STAGE_X - 7, 29, 14, 3, 'gold_2');
  c.hline(STAGE_X - 6, 29, 6, 'gold_3');
  c.rect(STAGE_X - 8, 32, 16, 1, 'ink');
  c.rect(STAGE_X - 5, 33, 10, 1, 'gold_4');
  c.rect(STAGE_X - 3, 34, 6, 1, 'white');
}

// ---- Cortinas ----------------------------------------------------------------------------------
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

  // Lazos dorados con borla.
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
    const tx = side === 0 ? cw - 4 : W - cw;
    c.rect(tx - 1, CHAIR_RAIL_Y + 4, 6, 14, 'ink');
    c.rect(tx, CHAIR_RAIL_Y + 5, 4, 12, 'gold_2');
    c.vline(tx, CHAIR_RAIL_Y + 5, 12, 'gold_3');
    c.vline(tx + 3, CHAIR_RAIL_Y + 5, 12, 'gold_1');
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
  c.ditherEllipse(STAGE_X, top + 20, 160, 34, 'felt_3', 5);
  c.ditherEllipse(STAGE_X, top + 18, 84, 18, 'felt_3', 8);
  for (let a = 0; a <= 180; a += 0.25) {
    const rad = (a * Math.PI) / 180;
    const x = Math.round(STAGE_X + Math.cos(rad) * 220);
    const y = Math.round(top + Math.sin(rad) * 100);
    if (y > top + 2 && mod(x, 6) < 4) c.set(x, y, 'felt_3');
  }
  // Sombra del cojín sobre el fieltro.
  const cushionBottom = FRONT.cushion.y + CUSHION_SIZE.h;
  c.ditherEllipse(STAGE_X, cushionBottom - 3, CUSHION_SIZE.w / 2 + 6, 6, 'felt_1', 12);
}

export const casinoBackground = defineBackground({
  id: 'bg_casino',
  size: [W, H],
  draw(c) {
    drawWall(c);
    drawSpotlight(c);
    FRONT.slotMachines.forEach((m, i) => drawSlotMachine(c, m.x, m.y, schemeAt(i)));
    drawCurtains(c);
    drawValance(c);
    drawTable(c);
  },
});
