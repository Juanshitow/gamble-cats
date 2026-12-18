/**
 * Rueda de la Fortuna: tres dibujos que el juego apila (src/minigames/wheelModal.ts).
 *
 * - `bg_wheel` (240×280): la rueda sobre su pedestal. Casillas rojas y oscuras (la del Legendario,
 *   dorada) separadas por rayos dorados, un aro dorado con los zócalos de los focos, un centro con
 *   una patita y, abajo, el poste y la base de terciopelo. Cada casilla ocupa lo mismo que su
 *   probabilidad (sale de src/data/events.ts): si cambia la tabla, `npm run art` redibuja la rueda.
 * - `bg_wheel_burst` (360×360): rayos de luz tramados detrás de la rueda, que se apagan hacia afuera.
 * - `bg_wheel_ribbon` (300×36): la cinta de terciopelo del título, con las colas dobladas.
 *
 * Los íconos de los premios y los focos los pone el juego encima (tienen que poder animarse).
 */
import { wheelLayout } from '../../src/core/minigames/wheel.ts';
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND, art } from '../sprites/dsl.ts';
import { WHEEL, WHEEL_BURST, WHEEL_RIBBON, wheelPoint } from './wheelLayout.ts';

interface SliceColors {
  base: PaletteName;
  deep: PaletteName;
  light: PaletteName;
}

const RED: SliceColors = { base: 'velvet_2', deep: 'velvet_1', light: 'velvet_3' };
const DARK: SliceColors = { base: 'night_2', deep: 'night_1', light: 'night_3' };
const GOLD: SliceColors = { base: 'gold_2', deep: 'gold_1', light: 'gold_3' };

/** Tramado ordenado 4×4 (Bayer): un píxel se pinta si su umbral queda bajo la densidad. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dithered = (x: number, y: number, density: number): boolean =>
  ((BAYER[(y % 4) * 4 + (x % 4)] as number) + 0.5) / 16 < density;

/** Patita dorada del centro (13×11). */
const hubPaw = art`
  ....yy.yy....
  ...yyy.yyy...
  .y.yyy.yyy.y.
  yyy.Y...Y.yyy
  yyy.......yyy
  .Y..yyyyy..Y.
  ...ylyyyyyy..
  ..ylyyyyyyyy.
  ..yyyyyyyyyY.
  ...yyyyyyyY..
  ....YYYYY....
`;

/** Cuánto le da la luz (de arriba a la izquierda) a un punto del círculo: de -1 a 1. */
const lightAt = (dx: number, dy: number, d: number): number => -(dx + dy) / (d * Math.SQRT2);

function drawStand(c: PixelCanvas): void {
  const C = WHEEL.center;
  // Poste: sale de atrás de la rueda y baja hasta la base.
  const postTone = (off: number): PaletteName =>
    Math.abs(off) === 8 ? 'ink' : off < -4 ? 'gold_3' : off < 3 ? 'gold_2' : 'gold_1';
  for (let y = C + WHEEL.outer - 6; y < 264; y++) {
    for (let off = -8; off <= 8; off++) c.set(C + off, y, postTone(off));
  }
  // Nudo del poste.
  for (let y = 247; y < 254; y++) {
    for (let off = -12; off <= 12; off++) {
      const edge = Math.abs(off) === 12 || y === 247 || y === 253;
      c.set(C + off, y, edge ? 'ink' : y === 248 ? 'gold_4' : off < -6 ? 'gold_3' : 'gold_2');
    }
  }
  // Base: un trapecio de terciopelo con ribetes dorados y tachas.
  const top = 262;
  for (let y = top; y < WHEEL.height; y++) {
    const row = y - top;
    const half = Math.round(46 + row * 1.6);
    for (let x = C - half; x <= C + half; x++) {
      const edge = x === C - half || x === C + half || y === top || y === WHEEL.height - 1;
      let col: PaletteName;
      if (edge) col = 'ink';
      else if (row <= 2) col = row === 1 ? 'gold_3' : 'gold_2';
      else if (row >= 14) col = row === 14 ? 'gold_2' : 'gold_1';
      else if (row === 3) col = 'velvet_3';
      else if (row >= 11) col = 'velvet_1';
      else col = 'velvet_2';
      c.set(x, y, col);
    }
  }
  for (let x = C - 48; x <= C + 48; x += 16) {
    c.set(x, 270, 'gold_3');
    c.set(x + 1, 270, 'gold_2');
    c.set(x, 271, 'gold_2');
    c.set(x + 1, 271, 'gold_1');
  }
}

function drawWheel(c: PixelCanvas): void {
  const slices = wheelLayout();
  const colors = slices.map((s, i) => (s.id === 'legendary_egg' ? GOLD : i % 2 === 0 ? RED : DARK));
  const bounds = slices.map((s) => s.start);
  const { center: C, outer, rimInner, hub } = WHEEL;

  for (let y = 0; y <= C + outer + 2; y++) {
    for (let x = 0; x < WHEEL.width; x++) {
      const dx = x + 0.5 - C;
      const dy = y + 0.5 - C;
      const d = Math.hypot(dx, dy);
      // Vueltas desde arriba, en sentido horario.
      const turns = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;

      if (d > outer + 1.4) continue;
      if (d > outer) {
        c.set(x, y, 'ink');
        continue;
      }
      if (d > rimInner) {
        // Aro dorado: bordes oscuros, luz arriba a la izquierda y un brillo fino.
        const lit = lightAt(dx, dy, d);
        let col: PaletteName = 'gold_2';
        if (d > outer - 1.2 || d < rimInner + 1.2) col = 'gold_1';
        else if (lit > 0.78 && d > rimInner + 2.5 && d < rimInner + 4.5) col = 'gold_4';
        else if (lit > 0.45) col = 'gold_3';
        else if (lit < -0.55) col = 'gold_1';
        c.set(x, y, col);
        continue;
      }
      if (d > hub) {
        const i = slices.findIndex((s) => turns >= s.start && turns < s.end);
        const col = colors[i === -1 ? colors.length - 1 : i] as SliceColors;
        // Rayo dorado en cada borde entre casillas (con canto, para que tenga volumen).
        const ray = Math.min(
          ...bounds.map((b) => {
            const diff = Math.min(Math.abs(turns - b), 1 - Math.abs(turns - b));
            return diff * Math.PI * 2 * d;
          }),
        );
        if (ray < 0.8) c.set(x, y, 'gold_3');
        else if (ray < 1.6) c.set(x, y, 'gold_1');
        // Sombra bajo el aro, un canto de luz y tramado hacia el centro: da volumen.
        else if (d > rimInner - 2) c.set(x, y, 'ink');
        else if (d > rimInner - 3.2) c.set(x, y, col.light);
        else if (d < hub + 2.5) c.set(x, y, 'ink');
        else if (d < hub + 9) c.set(x, y, col.deep);
        else if (d < hub + 20)
          c.set(x, y, dithered(x, y, (hub + 20 - d) / 11) ? col.deep : col.base);
        else c.set(x, y, col.base);
        continue;
      }
      // Centro: aro dorado y terciopelo.
      const lit = lightAt(dx, dy, Math.max(d, 1));
      if (d > hub - 1.2) c.set(x, y, 'gold_1');
      else if (d > hub - 4) c.set(x, y, lit > 0.4 ? 'gold_3' : lit < -0.5 ? 'gold_1' : 'gold_2');
      else if (d > hub - 5) c.set(x, y, 'gold_1');
      else c.set(x, y, dithered(x, y, 0.35 + lit * 0.3) ? 'velvet_2' : 'velvet_1');
    }
  }

  // Una tacha dorada en cada casilla, junto al aro.
  for (const s of slices) {
    const p = wheelPoint((s.start + s.end) / 2, rimInner - 8);
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    c.set(px - 1, py - 1, 'gold_4');
    c.set(px, py - 1, 'gold_3');
    c.set(px - 1, py, 'gold_3');
    c.set(px, py, 'gold_1');
  }

  // Zócalos de los focos (el juego pone encima el foco, prendido o apagado).
  for (let i = 0; i < WHEEL.bulbs; i++) {
    const p = wheelPoint((i + 0.5) / WHEEL.bulbs, WHEEL.bulbRadius);
    c.ellipse(Math.round(p.x), Math.round(p.y), 4.2, 4.2, 'ink');
  }

  c.stamp(hubPaw, STD_LEGEND, C - 6, C - 5);
}

export const wheelBackground = defineBackground({
  id: 'bg_wheel',
  size: [WHEEL.width, WHEEL.height],
  transparent: true,
  draw: (c) => {
    drawStand(c);
    drawWheel(c);
  },
});

/** Rayos alternados (claros y oscuros) que se desvanecen con la distancia. */
export const wheelBurst = defineBackground({
  id: 'bg_wheel_burst',
  size: [WHEEL_BURST.size, WHEEL_BURST.size],
  transparent: true,
  draw: (c) => {
    const C = WHEEL_BURST.size / 2;
    const R = C - 2;
    c.forEach((x, y) => {
      const dx = x + 0.5 - C;
      const dy = y + 0.5 - C;
      const d = Math.hypot(dx, dy);
      if (d > R) return;
      const turns = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
      const ray = Math.floor(turns * WHEEL_BURST.rays * 2) % 2 === 0;
      const fade = 1 - d / R;
      if (ray && dithered(x, y, fade * 1.7)) c.set(x, y, d < R * 0.62 ? 'night_3' : 'night_2');
      else if (!ray && dithered(x, y, fade * 0.55)) c.set(x, y, 'night_2');
    });
  },
});

export const wheelRibbon = defineBackground({
  id: 'bg_wheel_ribbon',
  size: [WHEEL_RIBBON.width, WHEEL_RIBBON.height],
  transparent: true,
  draw: (c) => {
    const { width: W, height: H, tail, bandTop, bandBottom } = WHEEL_RIBBON;
    // Colas: más oscuras, con un corte en V en la punta. Van detrás de la banda.
    const mid = (bandTop + H) / 2 + 4;
    const inNotch = (x: number, y: number): boolean => Math.abs(y + 0.5 - mid) < (10 - x) * 1.1;
    for (let y = bandTop + 8; y < H; y++) {
      for (let x = 0; x < tail; x++) {
        if (inNotch(x, y)) continue;
        const edge =
          y === bandTop + 8 ||
          y === H - 1 ||
          x === 0 ||
          inNotch(x - 1, y) ||
          inNotch(x, y - 1) ||
          inNotch(x, y + 1);
        const col: PaletteName = edge ? 'ink' : y > H - 5 ? 'velvet_1' : 'velvet_2';
        c.set(x, y, col);
        c.set(W - 1 - x, y, col);
      }
    }
    // Pliegue: un triangulito oscuro donde la cola pasa por detrás.
    for (let y = bandBottom; y < bandBottom + 5; y++) {
      for (let x = tail - 10; x < tail - 10 + (y - bandBottom + 1) * 2 && x < tail; x++) {
        c.set(x, y, 'ink');
        c.set(W - 1 - x, y, 'ink');
      }
    }
    // Banda central.
    const left = tail - 10;
    const right = W - 1 - left;
    for (let y = bandTop; y <= bandBottom; y++) {
      for (let x = left; x <= right; x++) {
        let col: PaletteName;
        if (y === bandTop || y === bandBottom || x === left || x === right) col = 'ink';
        else if (y === bandTop + 1 || y === bandBottom - 1)
          col = y === bandTop + 1 ? 'gold_3' : 'gold_1';
        else if (y === bandTop + 2 || y === bandBottom - 2) col = 'gold_2';
        else if (x === left + 1 || x === right - 1) col = 'gold_2';
        else if (y === bandTop + 3) col = 'velvet_3';
        else if (y >= bandBottom - 5) col = 'velvet_1';
        else col = 'velvet_2';
        c.set(x, y, col);
      }
    }
    // Tachas doradas en las puntas de la banda.
    for (const x of [left + 6, right - 7]) {
      const y = Math.round((bandTop + bandBottom) / 2) - 1;
      c.set(x, y, 'gold_4');
      c.set(x + 1, y, 'gold_3');
      c.set(x, y + 1, 'gold_3');
      c.set(x + 1, y + 1, 'gold_1');
    }
  },
});
