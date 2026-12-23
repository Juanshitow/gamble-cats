/**
 * Piezas sueltas de la mesa de Dados (medidas en art/backgrounds/diceLayout.ts):
 *
 * - `die_you` y `die_house` (94×94): `face` (6 frames: el 1, el 2…) · `roll` (una vuelta entera).
 * - `die_shadow` (68×20): la sombra en el tapete.
 * - `dice_step` (76×26): un escalón de la escalera. `off` · `on` · `next` (el que se está arriesgando).
 */
import { DICE_STEP, DIE, DIE_SHADOW } from '../backgrounds/diceLayout.ts';
import type { PaletteName } from '../palette.ts';
import { drawn, inkOutline } from './canvasSprite.ts';
import { DIE_HOUSE, DIE_YOU, drawBigDie, restingDie, tumblingDie, type DieColors } from './cube.ts';
import type { Rows, SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';

const ROLL_FRAMES = 12;

function die(id: string, colors: DieColors): SpriteDef {
  const { size, edge } = DIE;
  const at = (turn: Parameters<typeof drawBigDie>[4]): Rows =>
    drawn(size, size, (c) => {
      drawBigDie(c, size / 2, size / 2, edge, turn, colors);
      inkOutline(c);
    });
  const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
  return canvasSprite(id, [size, size], {
    face: { fps: 1, loop: false, frames: range(6).map((i) => at(restingDie(i + 1))) },
    roll: {
      fps: 24,
      loop: true,
      frames: range(ROLL_FRAMES).map((i) => at(tumblingDie(i / ROLL_FRAMES))),
    },
  });
}

const shadow: Rows = drawn(DIE_SHADOW.w, DIE_SHADOW.h, (c) => {
  const { w, h } = DIE_SHADOW;
  c.ellipse(w / 2, h / 2, w / 2, h / 2, 'felt_1');
  c.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 2, 'felt_0');
});

function step(fill: PaletteName, light: PaletteName, dark: PaletteName, frame: PaletteName): Rows {
  const { w, h } = DICE_STEP;
  return drawn(w, h, (c) => {
    c.rect(1, 0, w - 2, h, 'ink');
    c.rect(0, 1, w, h - 2, 'ink');
    c.rect(1, 1, w - 2, h - 2, frame);
    c.hline(1, h - 2, w - 2, 'gold_0');
    c.vline(w - 2, 1, h - 2, 'gold_0');
    c.rect(2, 2, w - 4, h - 4, 'ink');
    c.rect(3, 3, w - 6, h - 6, fill);
    c.hline(3, 3, w - 6, light);
    c.hline(3, h - 4, w - 6, dark);
  });
}

const off = step('night_1', 'ink', 'night_2', 'gold_1');

export const DICE_SPRITES: readonly SpriteDef[] = [
  die('die_you', DIE_YOU),
  die('die_house', DIE_HOUSE),
  canvasSprite('die_shadow', [DIE_SHADOW.w, DIE_SHADOW.h], { default: still(shadow) }),
  canvasSprite('dice_step', [DICE_STEP.w, DICE_STEP.h], {
    off: still(off),
    on: still(step('gold_2', 'gold_3', 'gold_1', 'gold_4')),
    next: {
      fps: 4,
      loop: true,
      frames: [off, step('velvet_2', 'velvet_3', 'velvet_1', 'rare_mythic')],
    },
  }),
];
