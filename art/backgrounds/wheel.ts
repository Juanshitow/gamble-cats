/**
 * Rueda de la Fortuna (164×164): casillas rojas y oscuras (la del Legendario, dorada), separadas
 * por rayos dorados, un aro dorado con los zócalos de los focos y un centro con una patita.
 * Cada casilla ocupa lo mismo que su probabilidad (sale de src/data/events.ts): si cambia la
 * tabla, `npm run art` redibuja la rueda.
 *
 * Los íconos de los premios y los focos los pone el juego encima (tienen que poder animarse).
 */
import { wheelLayout } from '../../src/core/minigames/wheel.ts';
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND, art } from '../sprites/dsl.ts';
import { WHEEL, wheelPoint } from './wheelLayout.ts';

interface SliceColors {
  base: PaletteName;
  deep: PaletteName;
}

const RED: SliceColors = { base: 'velvet_2', deep: 'velvet_1' };
const DARK: SliceColors = { base: 'night_2', deep: 'night_1' };
const GOLD: SliceColors = { base: 'gold_2', deep: 'gold_1' };

/** Patita dorada del centro (9×8). */
const hubPaw = art`
  .y.y.y.y.
  .y.y.y.y.
  .........
  ...yyy...
  ..yyyyy..
  ..yyyyy..
  ...yyy...
  .........
`;

function draw(c: PixelCanvas): void {
  const slices = wheelLayout();
  const colors = slices.map((s, i) => (s.id === 'legendary_egg' ? GOLD : i % 2 === 0 ? RED : DARK));
  const bounds = slices.map((s) => s.start);
  const { center: C, outer, rimInner, hub } = WHEEL;

  for (let y = 0; y < WHEEL.size; y++) {
    for (let x = 0; x < WHEEL.size; x++) {
      const dx = x + 0.5 - C;
      const dy = y + 0.5 - C;
      const d = Math.hypot(dx, dy);
      // Vueltas desde arriba, en sentido horario.
      const turns = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;

      if (d > outer + 1.3) continue;
      if (d > outer) {
        c.set(x, y, 'ink');
        continue;
      }
      if (d > rimInner) {
        // Aro dorado: bordes oscuros, brillo arriba a la izquierda.
        const edge = d > outer - 1 || d < rimInner + 1;
        const lit = dx + dy < -40 && d > rimInner + 2 && d < rimInner + 4;
        c.set(x, y, edge ? 'gold_1' : lit ? 'gold_3' : 'gold_2');
        continue;
      }
      if (d > hub) {
        // Rayo dorado en cada borde entre casillas.
        const onLine = bounds.some((b) => {
          const diff = Math.min(Math.abs(turns - b), 1 - Math.abs(turns - b));
          return diff * Math.PI * 2 * d < 0.75;
        });
        if (onLine) {
          c.set(x, y, 'gold_3');
          continue;
        }
        const i = slices.findIndex((s) => turns >= s.start && turns < s.end);
        const col = colors[i === -1 ? colors.length - 1 : i] as SliceColors;
        // Sombra junto al aro y tramado hacia el centro: da volumen.
        if (d > rimInner - 1.5) c.set(x, y, 'ink');
        else if (d < hub + 10 && (x + y) % 2 === 0) c.set(x, y, col.deep);
        else if (d < hub + 5) c.set(x, y, col.deep);
        else c.set(x, y, col.base);
        continue;
      }
      // Centro: aro dorado y terciopelo.
      if (d > hub - 1) c.set(x, y, 'gold_1');
      else if (d > hub - 3) c.set(x, y, 'gold_2');
      else c.set(x, y, 'velvet_1');
    }
  }

  // Zócalos de los focos (el juego pone encima el foco, prendido o apagado).
  for (let i = 0; i < WHEEL.bulbs; i++) {
    const p = wheelPoint((i + 0.5) / WHEEL.bulbs, WHEEL.bulbRadius);
    c.ellipse(Math.round(p.x), Math.round(p.y), 3, 3, 'gold_1');
  }

  c.stamp(hubPaw, STD_LEGEND, C - 4, C - 4);
}

export const wheelBackground = defineBackground({
  id: 'bg_wheel',
  size: [WHEEL.size, WHEEL.size],
  transparent: true,
  draw,
});
