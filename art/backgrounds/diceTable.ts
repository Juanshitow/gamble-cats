/**
 * La mesa de Dados grande (244×178): baranda acolchada de terciopelo, tapete con la mitad de la casa
 * arriba y la tuya abajo, el recuadro de lo que está en juego en el medio y, en el frente, el hueco
 * de la escalera de premios. Los dados, los escalones, las bombitas y los textos los pone el juego
 * (src/minigames/diceModal.ts).
 */
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import type { PaletteName } from '../palette.ts';
import { DICE_POT, DICE_SIDES, DICE_STEP, DICE_SUM_BOX, DICE_TABLE } from './diceLayout.ts';
import { roundedBox } from './pieces.ts';

/** Caja maciza: contorno de tinta y relleno. */
function solid(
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
  // Línea dorada que separa las dos mitades, cortada por el recuadro del medio.
  const mid = DICE_POT.y + DICE_POT.h / 2;
  c.hline(rim + 5, mid - 1, w - rim * 2 - 10, 'gold_3');
  c.hline(rim + 5, mid, w - rim * 2 - 10, 'gold_1');
}

/** Recuadro hundido con marco dorado: el de lo que está en juego y los de las sumas. */
function plaque(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  solid(c, x, y, w, h, 3, 'gold_2');
  c.hline(x + 2, y + 1, w - 4, 'gold_4');
  c.hline(x + 2, y + h - 2, w - 4, 'gold_1');
  c.rect(x + 3, y + 3, w - 6, h - 6, 'ink');
  c.rect(x + 4, y + 4, w - 8, h - 8, 'night_1');
  for (let i = y + 4; i < y + h - 4; i += 2) c.hline(x + 4, i, w - 8, 'night_2');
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
