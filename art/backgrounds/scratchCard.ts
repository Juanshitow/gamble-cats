/**
 * La tarjeta de Rasca y Gana (160×196): un boleto de cartón crema con el borde picado, la banda de
 * terciopelo del título, con dos cabezas de gato, y los 9 huecos donde van los símbolos. Los símbolos y la
 * lámina plateada los pone el juego encima (src/minigames/scratchModal.ts).
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND } from '../sprites/dsl.ts';
import { catMark } from '../sprites/objectKit.ts';
import { drawFanWallpaper, type FanTones } from './deco.ts';
import { mod } from './pieces.ts';
import { SCRATCH_CARD, SCRATCH_GRID, SCRATCH_HEADER, scratchCell } from './scratchLayout.ts';

/** Abanicos apenas marcados: el cartón tiene que seguir siendo claro para leer el resultado. */
const PAPER: FanTones = {
  edge: 'fur_cream',
  side: 'fur_cream',
  ring: 'cream',
  base: 'cream',
  pearl: 'fur_cream_1',
};

function drawPaper(c: PixelCanvas): void {
  const { w, h } = SCRATCH_CARD;
  c.rect(4, 4, w - 8, h - 8, 'cream');
  drawFanWallpaper(c, 4, h - 4, PAPER);
  // Borde de tinta, canto de oro con luz arriba-izquierda y un filete por dentro.
  for (const [i, light, dark] of [
    [0, 'ink', 'ink'],
    [1, 'gold_4', 'gold_1'],
    [2, 'gold_3', 'gold_2'],
    [3, 'gold_1', 'gold_0'],
  ] as const) {
    c.hline(i, i, w - i * 2, light);
    c.vline(i, i, h - i * 2, light);
    c.hline(i, h - 1 - i, w - i * 2, dark);
    c.vline(w - 1 - i, i, h - i * 2, dark);
  }
  c.vline(w - 5, 4, h - 8, 'fur_cream_1');
  c.hline(4, h - 5, w - 8, 'fur_cream_1');
  // Borde picado, como un boleto arrancado del talonario.
  for (let x = 8; x < w - 6; x += 8) {
    for (const y of [0, h - 3]) {
      c.rect(x, y, 3, 3, null);
      c.hline(x - 1, y === 0 ? 3 : h - 4, 5, 'ink');
      c.set(x - 1, y === 0 ? 2 : h - 3, 'ink');
      c.set(x + 3, y === 0 ? 2 : h - 3, 'ink');
    }
  }
}

/** Banda del título: terciopelo con ribetes de oro y una cabeza de gato a cada lado. */
function drawHeader(c: PixelCanvas): void {
  const { w } = SCRATCH_CARD;
  const { y, h } = SCRATCH_HEADER;
  const rows: readonly PaletteName[] = ['ink', 'gold_4', 'gold_2', 'velvet_0', 'velvet_1'];
  for (let i = 0; i < h; i++) {
    const up = h - 1 - i;
    const color =
      rows[i] ??
      (['ink', 'gold_1', 'gold_3', 'velvet_3'] as const)[up] ??
      (up < 8 ? 'velvet_2' : i < 8 ? 'velvet_1' : 'velvet_2');
    c.hline(4, y + i, w - 8, color);
  }
  for (const x of [11, w - 17]) {
    c.stamp(catMark(6, 'U'), STD_LEGEND, x + 1, y + 12);
    c.stamp(catMark(6, 'y'), STD_LEGEND, x, y + 11);
  }
}

/** Marco escalonado de la grilla y los huecos, con un sol déco grabado en el fondo de cada uno. */
function drawGrid(c: PixelCanvas): void {
  const { x: gx, y: gy, cell, gap, cols } = SCRATCH_GRID;
  const side = cols * cell + (cols - 1) * gap;
  const box = (d: number, light: PaletteName, dark: PaletteName): void => {
    const s = side + d * 2;
    c.hline(gx - d, gy - d, s, light);
    c.vline(gx - d, gy - d, s, light);
    c.hline(gx - d, gy + side + d - 1, s, dark);
    c.vline(gx + side + d - 1, gy - d, s, dark);
  };
  c.rect(gx - 5, gy - 5, side + 10, side + 10, 'ink');
  box(4, 'gold_4', 'gold_1');
  box(3, 'gold_3', 'gold_2');
  box(2, 'gold_1', 'gold_3');
  c.rect(gx - 1, gy - 1, side + 2, side + 2, 'velvet_0');
  // Rombos de oro donde se cruzan los separadores.
  for (let i = 1; i < cols; i++)
    for (let j = 1; j < cols; j++) {
      const x = gx + i * (cell + gap) - gap;
      const y = gy + j * (cell + gap) - gap;
      c.rect(x + 1, y, 2, 4, 'gold_2');
      c.rect(x, y + 1, 4, 2, 'gold_2');
      c.rect(x + 1, y + 1, 1, 1, 'gold_4');
    }
  for (let i = 0; i < cols * cols; i++) {
    const p = scratchCell(i);
    const mid = cell / 2 - 0.5;
    for (let y = 0; y < cell; y++) {
      for (let x = 0; x < cell; x++) {
        const ray = mod(Math.floor((Math.atan2(y - mid, x - mid) / Math.PI) * 12 + 0.5), 2) === 0;
        const d = Math.hypot(x - mid, y - mid);
        c.set(p.x + x, p.y + y, d > 7 && ray ? 'fur_cream' : 'cream');
      }
    }
    // Hundido: sombra arriba y a la izquierda.
    c.hline(p.x, p.y, cell, 'fur_cream_0');
    c.vline(p.x, p.y, cell, 'fur_cream_0');
    c.hline(p.x + 1, p.y + 1, cell - 1, 'fur_cream_1');
    c.vline(p.x + 1, p.y + 1, cell - 1, 'fur_cream_1');
  }
}

export const scratchCardBackground = defineBackground({
  id: 'bg_scratch_card',
  size: [SCRATCH_CARD.w, SCRATCH_CARD.h],
  transparent: true,
  draw: (c) => {
    drawPaper(c);
    drawHeader(c);
    drawGrid(c);
  },
});
