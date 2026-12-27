/**
 * El cuadro donde habla el Crupier del tutorial: el marco (9-slice, con una gema en cada esquina), la placa con su nombre y
 * la flechita de "sigue". Sobre el boceto del dueño, con los dorados del resto de la interfaz.
 */
import { CANVAS_LEGEND, drawn } from './canvasSprite.ts';
import type { PixelCanvas } from './canvas.ts';
import type { PaletteName } from '../palette.ts';
import { defineSprite, hold, type AnimDef, type Rows, type SpriteDef } from './dsl.ts';

/** Esquinas que no se estiran, en px. */
export const GUIDE_BOX = { size: 40, corner: 16 } as const;
export const GUIDE_PLATE = { w: 40, h: 20, corner: 12 } as const;

function uiSprite(id: string, w: number, h: number, anims: Record<string, AnimDef>): SpriteDef {
  return defineSprite({
    id,
    group: 'interfaz',
    size: [w, h],
    legend: CANVAS_LEGEND,
    allowOrphans: true,
    animations: anims,
  });
}

const still = (rows: Rows): AnimDef => ({ fps: 1, loop: false, frames: [rows] });

/** Un marco rectangular de 1 px con la luz arriba y a la izquierda. */
function frame(
  c: PixelCanvas,
  [x, y, w, h]: readonly [number, number, number, number],
  light: PaletteName,
  dark: PaletteName,
): void {
  c.hline(x, y, w, light);
  c.vline(x, y, h, light);
  c.hline(x, y + h - 1, w, dark);
  c.vline(x + w - 1, y + 1, h - 1, dark);
}

/** Una gema roja engarzada en oro (9×9 con su contorno), con su centro en (cx, cy). */
function gem(c: PixelCanvas, cx: number, cy: number): void {
  c.rect(cx - 4, cy - 4, 9, 9, 'ink');
  c.rect(cx - 3, cy - 3, 7, 7, 'gold_2');
  c.hline(cx - 3, cy - 3, 6, 'gold_4');
  c.vline(cx - 3, cy - 3, 6, 'gold_4');
  for (const [r, color] of [
    [2, 'velvet_3'],
    [1, 'rare_mythic'],
  ] as const)
    for (let dy = -r; dy <= r; dy++)
      c.hline(cx - (r - Math.abs(dy)), cy + dy, (r - Math.abs(dy)) * 2 + 1, color);
  c.set(cx - 1, cy - 1, 'pink');
}

function box(): Rows {
  const n = GUIDE_BOX.size;
  return drawn(n, n, (c) => {
    // Contorno, listón de oro, ranura oscura y el filete de adentro.
    c.rect(4, 4, n - 8, n - 8, 'ink');
    c.rect(5, 5, n - 10, n - 10, 'gold_2');
    frame(c, [5, 5, n - 10, n - 10], 'gold_4', 'gold_1');
    c.rect(7, 7, n - 14, n - 14, 'ink');
    c.rect(8, 8, n - 16, n - 16, 'night_2');
    frame(c, [10, 10, n - 20, n - 20], 'gold_0', 'gold_0');
    // Escalones déco: el filete dobla antes de cada esquina.
    for (const [x, y] of [
      [10, 10],
      [n - 14, 10],
      [10, n - 14],
      [n - 14, n - 14],
    ] as const)
      c.rect(x, y, 4, 4, 'night_2');
    for (const [sx, sy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      const x = sx === 0 ? 13 : n - 14;
      const y = sy === 0 ? 13 : n - 14;
      c.vline(x, sy === 0 ? 10 : n - 14, 4, 'gold_0');
      c.hline(sx === 0 ? 10 : n - 14, y, 4, 'gold_0');
    }
    for (const x of [6, n - 7]) for (const y of [6, n - 7]) gem(c, x, y);
  });
}

function plate(): Rows {
  const { w, h } = GUIDE_PLATE;
  return drawn(w, h, (c) => {
    // Las puntas que salen a los costados, como los adornos del listón.
    for (const [x, dir] of [
      [0, 1],
      [w - 1, -1],
    ] as const)
      for (let i = 0; i < 6; i++) {
        const half = i;
        c.vline(x + dir * i, h / 2 - half - 1, half * 2 + 2, 'ink');
        if (i > 0) c.vline(x + dir * i, h / 2 - half, half * 2, dir > 0 ? 'gold_3' : 'gold_1');
      }
    c.rect(5, 0, w - 10, h, 'ink');
    c.rect(6, 1, w - 12, h - 2, 'gold_2');
    frame(c, [6, 1, w - 12, h - 2], 'gold_4', 'gold_1');
    c.rect(8, 3, w - 16, h - 6, 'ink');
    c.rect(9, 4, w - 18, h - 8, 'plum_1');
    c.rect(9, 4, w - 18, 3, 'plum_2');
  });
}

/** La flechita: un triángulo de oro que se mece. */
function arrow(dx: number): Rows {
  return drawn(11, 11, (c) => {
    for (let i = 0; i < 6; i++) c.vline(1 + dx + i, i, 11 - i * 2, 'ink');
    for (let i = 0; i < 4; i++)
      c.vline(2 + dx + i, 2 + i, 7 - i * 2, i === 0 ? 'gold_4' : i < 3 ? 'gold_3' : 'gold_2');
  });
}

export const GUIDE_UI_SPRITES: readonly SpriteDef[] = [
  uiSprite('ui_guide_box', GUIDE_BOX.size, GUIDE_BOX.size, { default: still(box()) }),
  uiSprite('ui_guide_plate', GUIDE_PLATE.w, GUIDE_PLATE.h, { default: still(plate()) }),
  uiSprite('ui_guide_next', 11, 11, {
    default: {
      fps: 3,
      loop: true,
      frames: [hold(arrow(0), 320), hold(arrow(2), 320)],
    },
  }),
];
