/**
 * Rueda de la Fortuna: tres dibujos que el juego apila (src/minigames/wheelModal.ts).
 *
 * - `bg_wheel` (240×280): la rueda sobre su pedestal. Casillas rojas y ciruela (la del Legendario,
 *   dorada) con borde de abanicos, separadas por rayos dorados; un aro de oro con un canal oscuro para los
 *   focos, un medallón con huellita en el centro y, abajo, una columna acanalada sobre una base escalonada
 *   con patitas de gato. Cada casilla ocupa lo mismo que su probabilidad (sale de src/data/events.ts): si
 *   cambia la tabla, `npm run art` redibuja la rueda.
 * - `bg_wheel_burst` (360×360): el sol déco de atrás (rayos en escalones limpios) y las dos orejas de gato
 *   con tubo de neón que asoman por detrás del aro.
 * - `bg_wheel_ribbon` (300×36): la cinta de terciopelo del título, con las colas dobladas.
 *
 * Los íconos de los premios y los focos los pone el juego encima (tienen que poder animarse).
 */
import { wheelLayout } from '../../src/core/minigames/wheel.ts';
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND, art } from '../sprites/dsl.ts';
import { foldTone, VELVET } from './deco.ts';
import { neon, NEON_PINK } from './light.ts';
import { WHEEL, WHEEL_BURST, WHEEL_RIBBON, wheelPoint } from './wheelLayout.ts';

interface SliceColors {
  base: PaletteName;
  deep: PaletteName;
  light: PaletteName;
}

const RED: SliceColors = { base: 'velvet_2', deep: 'velvet_1', light: 'velvet_3' };
const PLUM: SliceColors = { base: 'plum_1', deep: 'night_1', light: 'plum_2' };
/** Más oscura que el oro del aro, para que el huevo Legendario se despegue. */
const GOLD: SliceColors = { base: 'gold_1', deep: 'gold_0', light: 'gold_3' };

/** Huellita dorada del centro (13×11). */
const hubPaw = art`
  ....ly.ly....
  ...lyY.lyY...
  .l.yyY.yyY.l.
  lyY.Y...Y.lyY
  yyY.......yyY
  .Y..lyyyy..Y.
  ...lyyyyyY...
  ..lyyyyyyyY..
  ..yyyyyyyYY..
  ...yYYYYYY...
  ....Y...U....
`;

/** Remate de la cinta: una cabecita de gato (9×8). */
const ribbonCat = art`
  l.......Y
  ly.....yY
  lyyyyyyyY
  lyUyyyUyY
  yyUyyyUYY
  yyyyUyyYU
  .yYYYYYU.
  ..UUUUU..
`;

/** Patita de la base, vista de frente (15×9), con contorno. */
const standPaw = art`
  ....kkkkkkk....
  ..kklllyyyykk..
  .kllyyyyyyyYYk.
  .klyyyyyyyyYYk.
  klyyyyyyyyyyYUk
  klyyykyyykyyYUk
  kyyyykyyykyYYUk
  kyYYYkYYYkYYUUk
  .kkkkkkkkkkkkk.
`;

/** Cuánto le da la luz (de arriba a la izquierda) a un punto del círculo: de -1 a 1. */
const lightAt = (dx: number, dy: number, d: number): number => -(dx + dy) / (d * Math.SQRT2);
/** Oro según la luz. Los escalones se cortan con una franja angosta de tramado. */
function goldTone(lit: number, x: number, y: number): PaletteName {
  const v = lit + ((x + y) % 2 === 0 ? 0.03 : -0.03);
  return v > 0.8 ? 'gold_4' : v > 0.1 ? 'gold_3' : v > -0.6 ? 'gold_2' : 'gold_1';
}

/** Un escalón de la base: canto de luz arriba, cuerpo y sombra abajo, con contorno. */
function step(
  c: PixelCanvas,
  y0: number,
  h: number,
  half: number,
  tones: readonly [light: PaletteName, base: PaletteName, dark: PaletteName],
): void {
  const C = WHEEL.center;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = C - half; x <= C + half; x++) {
      const edge = x === C - half || x === C + half || y === y0 + h - 1;
      const right = x > C + half * 0.6;
      if (edge) c.set(x, y, 'ink');
      else if (y === y0) c.set(x, y, tones[0]);
      else if (y >= y0 + h - 2) c.set(x, y, tones[2]);
      else c.set(x, y, right ? tones[2] : tones[1]);
    }
  }
}

function drawStand(c: PixelCanvas): void {
  const C = WHEEL.center;
  // Columna acanalada: sale de atrás de la rueda y baja hasta la base.
  const flutes = 'kllyyUyyYUYYUUUk';
  for (let y = C + WHEEL.outer - 6; y < 262; y++)
    [...flutes].forEach((ch, i) => c.set(C - 8 + i, y, STD_LEGEND[ch] ?? null));
  // Collarines: arriba y a media altura.
  for (const [y0, half] of [
    [240, 11],
    [250, 13],
  ] as const) {
    c.hline(C - half, y0 - 1, half * 2, 'ink');
    step(c, y0, 6, half, ['gold_4', 'gold_3', 'gold_1']);
  }
  // Base escalonada: oro, terciopelo con un abanico y oro.
  c.hline(C - 38, 258, 77, 'ink');
  step(c, 259, 5, 38, ['gold_4', 'gold_3', 'gold_1']);
  step(c, 264, 9, 52, ['velvet_3', 'velvet_2', 'velvet_1']);
  step(c, 273, 7, 66, ['gold_4', 'gold_2', 'gold_1']);
  for (let y = 264; y < 272; y++) {
    for (let x = C - 8; x <= C + 8; x++) {
      const dx = x - C;
      const dy = 272 - y;
      const d = Math.hypot(dx, dy);
      if (d > 8.4) continue;
      const blade = Math.floor((Math.atan2(dy, dx) / Math.PI) * 9) % 2 === 0;
      c.set(x, y, d > 7 ? 'gold_4' : d < 2 ? 'gold_4' : blade ? 'gold_3' : 'gold_0');
    }
  }
  for (const side of [-1, 1])
    for (const off of [22, 34, 46]) {
      const x = C + side * off;
      for (const [dx, dy, col] of [
        [0, -1, 'gold_4'],
        [-1, 0, 'gold_3'],
        [0, 0, 'gold_3'],
        [1, 0, 'gold_2'],
        [0, 1, 'gold_1'],
      ] as const)
        c.set(x + dx, 268 + dy, col);
    }
  // Las patitas que sostienen la base.
  c.stamp(standPaw, STD_LEGEND, C - 74, 271);
  c.stamp(standPaw, STD_LEGEND, C + 60, 271);
}

function drawWheel(c: PixelCanvas): void {
  const slices = wheelLayout();
  const colors = slices.map((s, i) => (s.id === 'legendary_egg' ? GOLD : i % 2 === 0 ? RED : PLUM));
  const bounds = slices.map((s) => s.start);
  const { center: C, outer, rimInner, hub, bulbs } = WHEEL;

  for (let y = 0; y <= C + outer + 2; y++) {
    for (let x = 0; x < WHEEL.width; x++) {
      const dx = x + 0.5 - C;
      const dy = y + 0.5 - C;
      const d = Math.hypot(dx, dy);
      const lit = lightAt(dx, dy, Math.max(d, 1));
      // Vueltas desde arriba, en sentido horario.
      const turns = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;

      if (d > outer + 1.4) continue;
      if (d > outer) {
        c.set(x, y, 'ink');
        continue;
      }
      if (d > rimInner) {
        // Aro: labio de oro afuera, un canal oscuro para los focos y otro labio adentro, con la luz al
        // revés (mira hacia el centro): eso le da el bisel.
        let col: PaletteName;
        if (d > outer - 3.6) col = goldTone(lit, x, y);
        else if (d > outer - 4.6) col = 'gold_0';
        else if (d > rimInner + 3.4) col = lit > 0 ? 'velvet_0' : 'plum_1';
        else if (d > rimInner + 2.6) col = 'gold_0';
        else if (d > rimInner + 0.8) col = goldTone(-lit * 0.9, x, y);
        else col = 'gold_0';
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
        // El aro proyecta sombra adentro, del lado de la luz.
        const cast = Math.hypot(dx - 2.5, dy - 3.5) > rimInner - 1.5;
        // Borde de abanicos: una concha por foco, así ninguna queda cortada entre dos casillas.
        const mid = wheelPoint((Math.floor(turns * bulbs) + 0.5) / bulbs, rimInner - 1);
        const shell = Math.hypot(x + 0.5 - mid.x, y + 0.5 - mid.y);
        // Sol alrededor del centro.
        const sun = Math.floor(turns * bulbs * 2) % 2 === 0;
        if (ray < 0.8) c.set(x, y, 'gold_3');
        else if (ray < 1.6) c.set(x, y, 'gold_0');
        else if (d < hub + 2) c.set(x, y, 'ink');
        else if (cast) c.set(x, y, col.deep);
        else if (shell < 6.2) c.set(x, y, shell > 5.1 || shell < 2.4 ? col.light : col.deep);
        else if (d < hub + 14) c.set(x, y, sun ? col.deep : col.base);
        else if (d < hub + 15.2) c.set(x, y, col.light);
        else c.set(x, y, col.base);
        continue;
      }
      // Centro: medallón con aro de oro biselado y terciopelo.
      if (d > hub - 0.9) c.set(x, y, 'gold_0');
      else if (d > hub - 3.4) c.set(x, y, goldTone(lit, x, y));
      else if (d > hub - 5) c.set(x, y, goldTone(-lit * 0.9, x, y));
      else if (d > hub - 6) c.set(x, y, 'gold_0');
      else {
        // Pelota de terciopelo: luz arriba a la izquierda, sombra violeta abajo.
        const v = Math.hypot(dx + 5, dy + 6);
        c.set(x, y, v < 7 ? 'velvet_3' : v < 15 ? 'velvet_2' : v < 20 ? 'velvet_1' : 'velvet_0');
      }
    }
  }

  // Rombo de oro donde cada rayo toca el aro.
  for (const b of bounds) {
    const p = wheelPoint(b, rimInner - 5);
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    for (let j = -4; j <= 4; j++)
      for (let i = -4; i <= 4; i++) {
        const m = Math.abs(i) + Math.abs(j);
        if (m > 4) continue;
        c.set(
          px + i,
          py + j,
          m === 4 ? 'ink' : i + j < -1 ? 'gold_4' : i + j > 1 ? 'gold_2' : 'gold_3',
        );
      }
  }

  // Zócalos de los focos (el juego pone encima el foco, prendido o apagado).
  for (let i = 0; i < bulbs; i++) {
    const p = wheelPoint((i + 0.5) / bulbs, WHEEL.bulbRadius);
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

/** Orejas de gato detrás del aro: marco de oro, forro ciruela con pliegues y un tubo de neón rosa. */
const EAR = { from: 17, to: 69, tip: 42, base: 108, reach: 157 } as const;
function drawEar(c: PixelCanvas, side: -1 | 1): void {
  const C = WHEEL_BURST.size / 2;
  const at = (deg: number, r: number): readonly [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [C + side * Math.sin(a) * r, C - Math.cos(a) * r];
  };
  const pts = [at(EAR.from, EAR.base), at(EAR.tip, EAR.reach), at(EAR.to, EAR.base)] as const;
  /** Distancia a los dos lados que se ven (positiva = adentro). */
  const inside = (x: number, y: number): readonly [number, number] => {
    const edge = (a: readonly [number, number], b: readonly [number, number]) =>
      (((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) * side) /
      Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [edge(pts[0], pts[1]), edge(pts[1], pts[2])];
  };
  const X = pts.map((p) => p[0]);
  for (let y = Math.floor(pts[1][1]) - 2; y < C; y++) {
    for (let x = Math.floor(Math.min(...X)) - 2; x < Math.max(...X) + 2; x++) {
      const [near, far] = inside(x + 0.5, y + 0.5);
      const d = Math.min(near, far);
      if (d < 0 || Math.hypot(x - C, y - C) < EAR.base - 4) continue;
      // El lado izquierdo de cada oreja recibe la luz.
      const bright = side === 1 ? near < far : far < near;
      const fold = foldTone((near - far) / 9 + 0.3, side === 1);
      let col: PaletteName;
      if (d < 1.3) col = 'ink';
      else if (d < 2.6) col = bright ? 'gold_4' : 'gold_2';
      else if (d < 5) col = bright ? 'gold_3' : 'gold_1';
      else if (d < 6.2) col = 'gold_0';
      else col = VELVET.indexOf(fold) >= 2 ? 'plum_2' : 'plum_1';
      c.set(x, y, col);
    }
  }
  // El tubo de neón sigue el borde por dentro.
  const mid = at((EAR.from + EAR.to) / 2, EAR.base);
  const inset = (p: readonly [number, number], k: number): readonly [number, number] => [
    mid[0] + (p[0] - mid[0]) * k,
    mid[1] + (p[1] - mid[1]) * k,
  ];
  neon(c, [[inset(pts[0], 0.62), inset(pts[1], 0.7), inset(pts[2], 0.62)]], NEON_PINK, {
    reach: 16,
    power: 1.4,
  });
}

/** Sol déco: rayos largos y cortos en escalones limpios, y las orejas de neón encima. */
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
      const turns = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1 + 1 / 64) % 1;
      const wedge = turns * WHEEL_BURST.rays * 2;
      const ray = Math.floor(wedge) % 2 === 0;
      // Filete de oro en los dos cantos de cada rayo, como en el nicho de Mamá.
      const off = Math.abs(wedge - Math.round(wedge)) / (WHEEL_BURST.rays * 2);
      const thread = off * Math.PI * 2 * d < 0.6;
      if (d > (ray ? R : R - 22)) return;
      // Escalones: cada uno termina en una franja angosta de tramado.
      const soft = d + ((x + y) % 2 === 0 ? 1.5 : -1.5);
      if (thread) c.set(x, y, soft < 150 ? 'gold_1' : 'gold_0');
      else if (ray) c.set(x, y, soft < 150 ? 'plum_2' : 'plum_1');
      else c.set(x, y, soft < 126 ? 'plum_1' : 'night_1');
    });
    drawEar(c, -1);
    drawEar(c, 1);
  },
});

export const wheelRibbon = defineBackground({
  id: 'bg_wheel_ribbon',
  size: [WHEEL_RIBBON.width, WHEEL_RIBBON.height],
  transparent: true,
  draw: (c) => {
    const { width: W, height: H, tail, bandTop, bandBottom } = WHEEL_RIBBON;
    // Colas: terciopelo con pliegues, ribete de oro y un corte en V en la punta. Van detrás de la banda.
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
        const trim = y === bandTop + 10 || (y === H - 3 && x < tail - 12);
        const tone = (x > tail - 16 ? 0 : 1) + (y < H - 9 ? 1 : 0);
        for (const [px, dark] of [
          [x, 0],
          [W - 1 - x, 1],
        ] as const)
          c.set(
            px,
            y,
            edge ? 'ink' : trim ? (dark ? 'gold_1' : 'gold_2') : (VELVET[tone] ?? 'velvet_1'),
          );
      }
    }
    // Pliegue: un triangulito oscuro donde la cola pasa por detrás.
    for (let y = bandBottom; y < bandBottom + 5; y++) {
      for (let x = tail - 10; x < tail - 10 + (y - bandBottom + 1) * 2 && x < tail; x++) {
        c.set(x, y, 'ink');
        c.set(W - 1 - x, y, 'ink');
      }
    }
    // Banda central: marco de oro biselado y terciopelo que se curva (luz arriba, violeta abajo).
    const left = tail - 10;
    const right = W - 1 - left;
    for (let y = bandTop; y <= bandBottom; y++) {
      for (let x = left; x <= right; x++) {
        const v = Math.min(y - bandTop, bandBottom - y, x - left, right - x);
        const lower = y > bandBottom - 3 || x > right - 3;
        let col: PaletteName;
        if (v === 0) col = 'ink';
        else if (v === 1) col = lower ? 'gold_2' : 'gold_4';
        else if (v === 2) col = lower ? 'gold_1' : 'gold_3';
        else if (v === 3) col = 'gold_0';
        else if (y < bandTop + 7) col = 'velvet_3';
        else if (y > bandBottom - 7) col = 'velvet_0';
        else if (y > bandBottom - 12) col = 'velvet_1';
        else col = 'velvet_2';
        c.set(x, y, col);
      }
    }
    // Una cabecita de gato en cada punta de la banda.
    const y = Math.round((bandTop + bandBottom) / 2) - 3;
    c.stamp(ribbonCat, STD_LEGEND, left + 5, y);
    c.stamp(ribbonCat, STD_LEGEND, right - 13, y);
  },
});
