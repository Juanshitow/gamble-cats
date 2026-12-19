/**
 * Piezas sueltas de la Tragamonedas grande (medidas en art/backgrounds/slotsLayout.ts):
 *
 * - `slots_lever` (26×84): la palanca con su bola roja. `idle` · `pull` (baja y vuelve sola).
 * - `slots_bulb` (4×4): una bombita de la marquesina. `off` · `on`.
 */
import { SLOTS_BULB, SLOTS_LEVER } from '../backgrounds/slotsLayout.ts';
import { drawn, inkOutline } from './canvasSprite.ts';
import type { Rows, SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';

const { w: LW, h: LH } = SLOTS_LEVER;
/** El eje, donde la palanca entra en la máquina. */
const PIVOT = { x: 9, y: 54 };

/** La palanca con la bola en `y`: de frente, bajarla la acerca (la bola crece un poco). */
function lever(y: number): Rows {
  return drawn(LW, LH, (c) => {
    const near = y > PIVOT.y - 12;
    const r = near ? 8 : 7;
    const bx = 16;
    const steps = Math.max(1, Math.abs(y - PIVOT.y));
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const x = Math.round(PIVOT.x + (bx - 2 - PIVOT.x) * Math.min(1, k * 1.6));
      const py = Math.round(PIVOT.y + (y - PIVOT.y) * k);
      c.rect(x, py, 4, 2, 'rare_common');
      c.rect(x, py, 1, 2, 'white');
      c.rect(x + 3, py, 1, 2, 'grey_1');
    }
    // Caja del mecanismo, pegada al gabinete.
    c.rect(0, PIVOT.y - 12, 11, 26, 'gold_2');
    c.hline(0, PIVOT.y - 12, 11, 'gold_4');
    c.vline(10, PIVOT.y - 11, 25, 'gold_1');
    c.hline(0, PIVOT.y + 13, 11, 'gold_1');
    c.ellipse(5, PIVOT.y + 1, 4, 4, 'gold_1');
    c.ellipse(5, PIVOT.y + 1, 3, 3, 'gold_3');
    c.set(4, PIVOT.y - 1, 'gold_4');
    if (near) {
      // Abajo, la varilla pasa por delante de la caja.
      c.rect(PIVOT.x - 1, PIVOT.y - 1, 5, 3, 'rare_common');
      c.hline(PIVOT.x - 1, PIVOT.y - 1, 5, 'white');
    }
    c.ellipse(bx, y, r, r, 'velvet_3');
    c.ditherEllipse(bx + 2, y + 2, r - 2, r - 2, 'velvet_2', 9);
    c.ellipse(bx - 2, y - 3, 2, 2, 'pink');
    c.set(bx - 3, y - 3, 'white');
    c.set(bx - 2, y - 4, 'white');
    inkOutline(c);
  });
}

const bulb = (on: boolean): Rows =>
  drawn(SLOTS_BULB, SLOTS_BULB, (c) => {
    c.rect(0, 0, 4, 4, 'ink');
    c.rect(1, 0, 2, 4, on ? 'neon_orange' : 'gold_1');
    c.rect(0, 1, 4, 2, on ? 'neon_orange' : 'gold_1');
    c.rect(1, 1, 2, 2, on ? 'white' : 'gold_2');
  });

const UP = 10;
const DOWN = 72;

export const SLOTS_SPRITES: readonly SpriteDef[] = [
  canvasSprite('slots_lever', [LW, LH], {
    idle: still(lever(UP)),
    pull: {
      fps: 22,
      loop: false,
      frames: [lever(22), lever(42), lever(62), lever(DOWN), lever(DOWN), lever(DOWN)].concat([
        lever(58),
        lever(34),
        lever(14),
        lever(UP - 2),
        lever(UP),
      ]),
    },
  }),
  canvasSprite('slots_bulb', [SLOTS_BULB, SLOTS_BULB], {
    off: still(bulb(false)),
    on: still(bulb(true)),
  }),
];
