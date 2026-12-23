/**
 * La mesa de Dados grande (512×236): baranda acolchada de terciopelo, paño con la mitad de la casa a
 * la izquierda y la tuya a la derecha, el recuadro de lo que está en juego en el medio y, en el frente, el
 * hueco de la escalera de premios entre dos patitas. Los dados, los escalones, las bombitas y los textos los
 * pone el juego (src/minigames/diceModal.ts).
 */
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import type { PaletteName } from '../palette.ts';
import { recolor, STD_LEGEND } from '../sprites/dsl.ts';
import { CAT_STAMP, PAW_FOOT } from '../sprites/objectKit.ts';
import {
  DICE_POT,
  DICE_RING,
  DICE_ROWS,
  DICE_SIDES,
  DICE_STEP,
  DICE_SUM_BOX,
  DICE_TABLE,
} from './diceLayout.ts';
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
  const sh = DICE_STEP.h + 6;
  const y = DICE_STEP.y - sh / 2;
  c.rect(8, y, w - 16, sh, 'ink');
  c.rect(9, y + 1, w - 18, sh - 2, 'gold_2');
  c.hline(9, y + 1, w - 18, 'gold_4');
  c.vline(9, y + 1, sh - 2, 'gold_3');
  c.vline(w - 10, y + 1, sh - 2, 'gold_1');
  c.hline(9, y + sh - 2, w - 18, 'gold_1');
  c.rect(11, y + 2, w - 22, sh - 4, 'night_1');
  c.hline(11, y + 2, w - 22, 'ink');
  c.stamp(PAW_FOOT, STD_LEGEND, 1, h - 9);
  c.stamp(PAW_FOOT, STD_LEGEND, w - 16, h - 9);
}

/**
 * Donde caen los dados de cada lado: paño hundido con un marco escalonado del color de sus dados y dos orejas.
 * `tones`: luz, medio y sombra del marco.
 */
function ring(
  c: PixelCanvas,
  cx: number,
  cy: number,
  tones: readonly [PaletteName, PaletteName, PaletteName],
): void {
  const { w, h } = DICE_RING;
  const [x, y] = [cx - w / 2, cy - h / 2];
  // Las orejas asoman por detrás del marco.
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 9; i++) {
      for (let k = 0; k <= i + 1; k++) {
        const edge = k === 0 || k === i + 1;
        const px = side < 0 ? x + 7 + k : x + w - 8 - k;
        c.set(
          px,
          y - 7 + i,
          edge ? 'ink' : i > 4 && k > 2 && k < i - 1 ? 'pink' : tones[side < 0 ? 0 : 1],
        );
      }
    }
  }
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      const ex = Math.min(px - x, x + w - 1 - px);
      const ey = Math.min(py - y, y + h - 1 - py);
      // Esquinas en dos escalones de 4 px.
      const at = (d: number): boolean =>
        ex >= d && ey >= d && ex + ey >= d * 2 + 4 && (ex >= d + 4 || ey >= d + 4);
      if (!at(0)) continue;
      const lit = px - x < w - 5 && py - y < h - 5;
      if (!at(1)) c.set(px, py, 'ink');
      else if (!at(2)) c.set(px, py, lit ? tones[0] : tones[2]);
      else if (!at(3)) c.set(px, py, lit ? tones[1] : tones[2]);
      // Adentro el paño está hundido: sombra arriba y a la izquierda.
      else if (!at(7) && lit) darkenFelt(c, px, py);
    }
  }
}

/** El galón de oro que separa las dos mitades, con la medalla de gato en el medio. */
function divider(c: PixelCanvas): void {
  const { w, rim } = DICE_TABLE;
  const cx = w / 2;
  const cy = DICE_ROWS.dice;
  for (let y = rim + 7; y < DICE_POT.y; y++) {
    c.set(cx - 1, y, 'gold_3');
    c.set(cx, y, 'gold_1');
  }
  const rhombus = (r: number, color: (k: number) => PaletteName): void => {
    for (let k = -r; k <= r; k++) {
      const half = r - Math.abs(k);
      c.hline(cx - 1 - half, cy + k, half * 2 + 2, color(k));
    }
  };
  rhombus(21, () => 'ink');
  rhombus(20, (k) => (k < 0 ? 'gold_4' : 'gold_1'));
  rhombus(18, (k) => (k < 0 ? 'gold_3' : 'gold_2'));
  rhombus(16, () => 'ink');
  rhombus(15, () => 'velvet_1');
  c.stamp(recolor(CAT_STAMP, { '#': 'U' }), STD_LEGEND, cx - 8, cy - 6);
  c.stamp(recolor(CAT_STAMP, { '#': 'y' }), STD_LEGEND, cx - 9, cy - 7);
  for (const y of [rim + 12, cy + 34]) {
    for (let k = -3; k <= 3; k++) c.hline(cx - 4 + Math.abs(k), y + k, 8 - Math.abs(k) * 2, 'ink');
    for (let k = -2; k <= 2; k++)
      c.hline(cx - 3 + Math.abs(k), y + k, 6 - Math.abs(k) * 2, k < 0 ? 'gold_4' : 'gold_2');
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
    divider(c);
    // Un galón bajo, de suma a suma, que pasa por detrás de los recuadros.
    c.hline(rim + 14, DICE_ROWS.sum - 1, w - rim * 2 - 28, 'gold_3');
    c.hline(rim + 14, DICE_ROWS.sum, w - rim * 2 - 28, 'gold_1');
    const box = DICE_SUM_BOX;
    for (const side of [DICE_SIDES.house, DICE_SIDES.you]) {
      const house = side === DICE_SIDES.house;
      ring(
        c,
        side.x,
        DICE_ROWS.dice,
        house ? ['velvet_3', 'velvet_2', 'velvet_1'] : ['cream', 'fur_cream_1', 'fur_cream_0'],
      );
      plaque(c, side.x - box.w / 2, DICE_ROWS.sum - box.h / 2, box.w, box.h);
    }
    plaque(c, DICE_POT.x, DICE_POT.y, DICE_POT.w, DICE_POT.h);
  },
});
