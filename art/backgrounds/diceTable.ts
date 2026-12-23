/**
 * La mesa de Dados grande (244×178): baranda acolchada de terciopelo, paño con la mitad de la casa
 * arriba y la tuya abajo, el recuadro de lo que está en juego en el medio y, en el frente, el hueco
 * de la escalera de premios entre dos patitas. Los dados, los escalones, las bombitas y los textos los
 * pone el juego (src/minigames/diceModal.ts).
 */
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import type { PaletteName } from '../palette.ts';
import { STD_LEGEND } from '../sprites/dsl.ts';
import { PAW_FOOT } from '../sprites/objectKit.ts';
import { DICE_POT, DICE_SIDES, DICE_STEP, DICE_SUM_BOX, DICE_TABLE } from './diceLayout.ts';
import { darkenFelt } from './light.ts';
import { feltTable, plaque, roundedBox } from './pieces.ts';

function drawFront(c: PixelCanvas): void {
  const { w, h, topH } = DICE_TABLE;
  const top = topH - 34;
  // Esmalte turquesa, como el puesto de la sala, entre dos cantos de oro.
  roundedBox(c, 5, top, w - 10, h - top, 12, (y, x, rw) => {
    c.hline(x, y, rw, y > h - 5 ? 'gold_1' : 'teal_1');
    c.hline(x, y, 1, 'gold_4');
    c.hline(x + 1, y, 2, 'gold_3');
    c.hline(x + 3, y, 2, 'teal_2');
    c.hline(x + rw - 3, y, 3, 'gold_1');
  });
  c.hline(8, topH, w - 16, 'ink');
  c.hline(9, topH + 1, w - 18, 'night_1');
  // El hueco oscuro de la escalera, con marco escalonado.
  const y = DICE_STEP.y - 12;
  c.rect(8, y, w - 16, 24, 'ink');
  c.rect(9, y + 1, w - 18, 22, 'gold_2');
  c.hline(9, y + 1, w - 18, 'gold_4');
  c.vline(9, y + 1, 22, 'gold_3');
  c.vline(w - 10, y + 1, 22, 'gold_1');
  c.hline(9, y + 22, w - 18, 'gold_1');
  c.rect(11, y + 2, w - 22, 20, 'night_1');
  c.hline(11, y + 2, w - 22, 'ink');
  c.stamp(PAW_FOOT, STD_LEGEND, 1, h - 9);
  c.stamp(PAW_FOOT, STD_LEGEND, w - 16, h - 9);
}

/** Donde caen los dados de cada lado: paño hundido con un marco escalonado del color de sus dados. */
function ring(
  c: PixelCanvas,
  cx: number,
  cy: number,
  color: PaletteName,
  shade: PaletteName,
): void {
  const [w, h] = [100, 46];
  const [x, y] = [cx - w / 2, cy - h / 2];
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      const ex = Math.min(px - x, x + w - 1 - px);
      const ey = Math.min(py - y, y + h - 1 - py);
      // Esquinas en dos escalones de 3 px.
      const at = (d: number): boolean =>
        ex >= d && ey >= d && ex + ey >= d * 2 + 3 && (ex >= d + 3 || ey >= d + 3);
      if (!at(0)) continue;
      if (!at(1)) c.set(px, py, py < cy ? color : shade);
      else if (at(2) && !at(3)) darkenFelt(c, px, py);
    }
  }
}

export const diceTableBackground = defineBackground({
  id: 'bg_dice_table',
  size: [DICE_TABLE.w, DICE_TABLE.h],
  transparent: true,
  draw: (c) => {
    const { w, topH, r, rim } = DICE_TABLE;
    drawFront(c);
    feltTable(c, w, topH, r, rim);
    // Galón de oro que separa las dos mitades, cortado por el recuadro del medio, con un rombo por lado.
    const mid = DICE_POT.y + DICE_POT.h / 2;
    c.hline(rim + 5, mid - 1, w - rim * 2 - 10, 'gold_3');
    c.hline(rim + 5, mid, w - rim * 2 - 10, 'gold_1');
    for (const cx of [rim + 22, w - rim - 23]) {
      for (let k = -3; k <= 3; k++) {
        const half = 3 - Math.abs(k);
        c.hline(cx - half - 1, mid + k, half * 2 + 3, 'ink');
      }
      for (let k = -2; k <= 2; k++) {
        const half = 2 - Math.abs(k);
        c.hline(cx - half, mid + k, half * 2 + 1, k < 0 ? 'gold_4' : 'gold_2');
      }
    }
    const { house, you } = DICE_SIDES;
    for (const side of [house, you]) {
      const cx = (side.dice[0] + side.dice[1]) / 2;
      if (side === house) ring(c, cx, side.y, 'velvet_3', 'velvet_2');
      else ring(c, cx, side.y, 'cream', 'fur_cream_1');
      const box = DICE_SUM_BOX;
      plaque(c, side.sum - box.w / 2, side.y - box.h / 2, box.w, box.h);
    }
    plaque(c, DICE_POT.x, DICE_POT.y, DICE_POT.w, DICE_POT.h);
  },
});
