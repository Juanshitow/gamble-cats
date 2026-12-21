/**
 * La mesa de Dados grande (244×178): baranda acolchada de terciopelo, tapete con la mitad de la casa
 * arriba y la tuya abajo, el recuadro de lo que está en juego en el medio y, en el frente, el hueco
 * de la escalera de premios. Los dados, los escalones, las bombitas y los textos los pone el juego
 * (src/minigames/diceModal.ts).
 */
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import type { PaletteName } from '../palette.ts';
import { DICE_POT, DICE_SIDES, DICE_STEP, DICE_SUM_BOX, DICE_TABLE } from './diceLayout.ts';
import { feltTable, plaque, roundedBox } from './pieces.ts';

function drawFront(c: PixelCanvas): void {
  const { w, h, topH } = DICE_TABLE;
  const top = topH - 34;
  roundedBox(c, 5, top, w - 10, h - top, 12, (y, x, rw) => {
    c.hline(x, y, rw, 'velvet_2');
    c.hline(x, y, 3, 'gold_3');
    c.hline(x + 3, y, 4, 'velvet_3');
    c.hline(x + rw - 3, y, 3, 'gold_1');
    c.hline(x + rw - 8, y, 5, 'velvet_1');
  });
  c.ditherOver(12, topH, w - 24, 4, 'ink', 8);
  // El hueco oscuro de la escalera.
  c.rect(8, DICE_STEP.y - 12, w - 16, 24, 'ink');
  c.rect(9, DICE_STEP.y - 11, w - 18, 22, 'gold_2');
  c.hline(9, DICE_STEP.y - 11, w - 18, 'gold_4');
  c.hline(9, DICE_STEP.y + 10, w - 18, 'gold_1');
  c.rect(11, DICE_STEP.y - 10, w - 22, 20, 'night_1');
}

function drawTop(c: PixelCanvas): void {
  const { w, topH: h, r, rim } = DICE_TABLE;
  feltTable(c, w, h, r, rim);
  // Línea dorada que separa las dos mitades, cortada por el recuadro del medio.
  const mid = DICE_POT.y + DICE_POT.h / 2;
  c.hline(rim + 5, mid - 1, w - rim * 2 - 10, 'gold_3');
  c.hline(rim + 5, mid, w - rim * 2 - 10, 'gold_1');
}

/** Donde caen los dados de cada lado: un marco fino, del color de sus dados. */
function ring(c: PixelCanvas, cx: number, cy: number, color: PaletteName): void {
  const w = 100;
  const h = 46;
  const x = cx - w / 2;
  const y = cy - h / 2;
  c.hline(x + 4, y, w - 8, color);
  c.hline(x + 4, y + h - 1, w - 8, color);
  c.vline(x, y + 4, h - 8, color);
  c.vline(x + w - 1, y + 4, h - 8, color);
  for (const [dx, dy] of [
    [1, 3],
    [2, 2],
    [3, 1],
  ] as const) {
    for (const px of [x + dx, x + w - 1 - dx]) {
      for (const py of [y + dy, y + h - 1 - dy]) c.set(px, py, color);
    }
  }
}

export const diceTableBackground = defineBackground({
  id: 'bg_dice_table',
  size: [DICE_TABLE.w, DICE_TABLE.h],
  transparent: true,
  draw: (c) => {
    drawFront(c);
    drawTop(c);
    const { house, you } = DICE_SIDES;
    for (const side of [house, you]) {
      ring(c, (side.dice[0] + side.dice[1]) / 2, side.y, side === house ? 'velvet_3' : 'cream');
      const { w, h } = DICE_SUM_BOX;
      plaque(c, side.sum - w / 2, side.y - h / 2, w, h);
    }
    plaque(c, DICE_POT.x, DICE_POT.y, DICE_POT.w, DICE_POT.h);
  },
});
