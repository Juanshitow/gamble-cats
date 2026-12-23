/**
 * Piezas sueltas de la Tragamonedas grande (medidas en art/backgrounds/slotsLayout.ts):
 *
 * - `slots_lever` (26×84): la palanca con su bola roja, que es una cabeza de gato. `idle` · `pull` (baja y vuelve sola).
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
    // Caja del mecanismo, pegada al gabinete: oro escalonado con un surco y el eje redondo.
    c.rect(0, PIVOT.y - 12, 11, 26, 'gold_2');
    c.rect(0, PIVOT.y - 12, 11, 2, 'gold_4');
    c.hline(0, PIVOT.y - 9, 11, 'gold_1');
    c.hline(0, PIVOT.y + 10, 11, 'gold_1');
    c.vline(9, PIVOT.y - 10, 24, 'gold_1');
    c.vline(10, PIVOT.y - 11, 25, 'gold_0');
    c.hline(0, PIVOT.y + 13, 11, 'gold_0');
    c.ellipse(5, PIVOT.y + 1, 5, 5, 'gold_0');
    c.ellipse(5, PIVOT.y + 1, 4, 4, 'gold_3');
    c.ellipse(5, PIVOT.y + 1, 2, 2, 'velvet_2');
    c.set(3, PIVOT.y - 1, 'gold_4');
    c.set(4, PIVOT.y - 2, 'gold_4');
    if (near) {
      // Abajo, la varilla pasa por delante de la caja.
      c.rect(PIVOT.x - 1, PIVOT.y - 1, 5, 3, 'rare_common');
      c.hline(PIVOT.x - 1, PIVOT.y - 1, 5, 'white');
    }
    // Orejas de la bola: puntiagudas arriba, más cortas cuando la palanca viene hacia adelante.
    const ear = near ? 3 : 4;
    for (let i = 0; i < ear + 3; i++) {
      const half = Math.min(3, Math.floor((i + 1) / 2));
      c.hline(bx - 5 - half, y - r - ear + 2 + i, half * 2 + 1, 'velvet_3');
      c.hline(bx + 4 - half, y - r - ear + 2 + i, half * 2 + 1, 'velvet_2');
      if (i < 2) continue;
      c.hline(bx - 5, y - r - ear + 2 + i, half, 'pink');
      c.hline(bx + 5 - half, y - r - ear + 2 + i, half, 'plum_3');
    }
    // Volumen: la luz viene de arriba-izquierda y la sombra se va al violeta.
    for (let py = y - r; py <= y + r; py++) {
      for (let px = bx - r; px <= bx + r; px++) {
        const [dx, dy] = [(px + 0.5 - bx) / r, (py + 0.5 - y) / r];
        if (Math.hypot(dx, dy) > 1) continue;
        const lit = Math.hypot(dx + 0.38, dy + 0.42);
        c.set(px, py, lit < 0.95 ? 'velvet_3' : lit < 1.3 ? 'velvet_2' : 'velvet_1');
      }
    }
    c.rect(bx - 4, y - 4, 3, 2, 'pink');
    c.rect(bx - 4, y - 4, 2, 1, 'white');
    c.set(bx - 4, y - 3, 'white');
    inkOutline(c);
  });
}

const bulb = (on: boolean): Rows =>
  drawn(SLOTS_BULB, SLOTS_BULB, (c) => {
    c.rect(0, 0, 4, 4, 'ink');
    c.rect(1, 0, 2, 4, on ? 'neon_orange' : 'gold_0');
    c.rect(0, 1, 4, 2, on ? 'neon_orange' : 'gold_0');
    c.rect(1, 1, 2, 2, on ? 'gold_4' : 'gold_2');
    c.set(1, 1, on ? 'white' : 'gold_3');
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
