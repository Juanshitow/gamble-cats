/**
 * La tarjeta de Rasca y Gana (160×196): un boleto de cartón crema con el borde picado, la banda de
 * terciopelo del título y los 9 huecos donde van los símbolos. Los símbolos y la lámina plateada los
 * pone el juego encima (src/minigames/scratchModal.ts).
 */
import { SCRATCH_CARD, SCRATCH_GRID, SCRATCH_HEADER, scratchCell } from './scratchLayout.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';

function drawCard(c: PixelCanvas): void {
  const { w, h } = SCRATCH_CARD;
  // Cartón con borde de tinta, filete dorado y sombra del lado derecho.
  c.rect(0, 0, w, h, 'ink');
  c.rect(1, 1, w - 2, h - 2, 'gold_2');
  c.hline(1, 1, w - 2, 'gold_3');
  c.vline(1, 1, h - 2, 'gold_3');
  c.rect(3, 3, w - 6, h - 6, 'gold_1');
  c.rect(4, 4, w - 8, h - 8, 'cream');
  c.dither(4, 4, w - 8, h - 8, 'cream', 'fur_cream', 5);
  c.vline(w - 5, 4, h - 8, 'fur_orange_2');
  c.hline(4, h - 5, w - 8, 'fur_orange_2');
  // Borde picado, como un boleto arrancado del talonario.
  for (let x = 8; x < w - 6; x += 8) {
    for (const y of [0, h - 3]) {
      c.rect(x, y, 3, 3, null);
      c.hline(x - 1, y === 0 ? 3 : h - 4, 5, 'ink');
      c.set(x - 1, y === 0 ? 2 : h - 3, 'ink');
      c.set(x + 3, y === 0 ? 2 : h - 3, 'ink');
    }
  }

  // Banda del título: terciopelo con ribetes dorados.
  const { y, h: bh } = SCRATCH_HEADER;
  c.rect(4, y, w - 8, bh, 'velvet_2');
  c.hline(4, y, w - 8, 'gold_3');
  c.hline(4, y + 1, w - 8, 'gold_1');
  c.hline(4, y + 2, w - 8, 'velvet_3');
  c.dither(4, y + bh - 8, w - 8, 5, 'velvet_2', 'velvet_1', 8);
  c.hline(4, y + bh - 3, w - 8, 'velvet_1');
  c.hline(4, y + bh - 2, w - 8, 'gold_3');
  c.hline(4, y + bh - 1, w - 8, 'gold_1');

  // Marco de la grilla y los huecos (crema, hundidos).
  const { x: gx, y: gy, cell, gap, cols } = SCRATCH_GRID;
  const side = cols * cell + (cols - 1) * gap;
  c.rect(gx - 5, gy - 5, side + 10, side + 10, 'ink');
  c.rect(gx - 4, gy - 4, side + 8, side + 8, 'gold_2');
  c.hline(gx - 4, gy - 4, side + 8, 'gold_4');
  c.vline(gx - 4, gy - 4, side + 8, 'gold_3');
  c.rect(gx - 2, gy - 2, side + 4, side + 4, 'night_2');
  for (let i = 0; i < cols * cols; i++) {
    const p = scratchCell(i);
    c.rect(p.x - 1, p.y - 1, cell + 2, cell + 2, 'ink');
    c.rect(p.x, p.y, cell, cell, 'cream');
    c.hline(p.x, p.y, cell, 'fur_orange_2');
    c.vline(p.x, p.y, cell, 'fur_orange_2');
    c.ditherEllipse(p.x + cell / 2, p.y + cell / 2, 17, 17, 'gold_4', 7);
  }
}

export const scratchCardBackground = defineBackground({
  id: 'bg_scratch_card',
  size: [SCRATCH_CARD.w, SCRATCH_CARD.h],
  transparent: true,
  draw: drawCard,
});
