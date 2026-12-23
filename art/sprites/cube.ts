/**
 * Dados en 3D hechos píxel por píxel: para cada píxel del cuadro se busca qué cara del cubo se ve y
 * en qué punto, y se pinta el color de la paleta que toca (luz, medio o sombra, o un punto). Así los
 * dados ruedan de verdad, con las caras en su lugar, sin rotar el sprite en el juego.
 *
 * Ejes: x a la derecha, y hacia abajo, z hacia quien mira.
 */
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from './canvas.ts';

type Vec = readonly [number, number, number];
type Mat = readonly [Vec, Vec, Vec];

export interface DieColors {
  /** Cara a la luz, de costado y en sombra. */
  faces: readonly [PaletteName, PaletteName, PaletteName];
  edge: PaletteName;
  pip: PaletteName;
  /** La cabeza de gato del 1. */
  one: PaletteName;
}

const mul = (a: Mat, b: Mat): Mat =>
  [0, 1, 2].map((i) =>
    [0, 1, 2].map((j) => [0, 1, 2].reduce((s, k) => s + a[i]![k]! * b[k]![j]!, 0)),
  ) as unknown as Mat;

/** Giro de `deg` grados alrededor de un eje cualquiera (fórmula de Rodrigues). */
export function rotation(axis: Vec, deg: number): Mat {
  const len = Math.hypot(...axis);
  const [x, y, z] = axis.map((v) => v / len) as unknown as Vec;
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}

/** Las caras opuestas suman 7: 1 adelante y 6 atrás, 2 abajo y 5 arriba, 3 a la derecha y 4 a la izquierda. */
const FACES: readonly { value: number; normal: Vec }[] = [
  { value: 1, normal: [0, 0, 1] },
  { value: 6, normal: [0, 0, -1] },
  { value: 2, normal: [0, 1, 0] },
  { value: 5, normal: [0, -1, 0] },
  { value: 3, normal: [1, 0, 0] },
  { value: 4, normal: [-1, 0, 0] },
];

/** Dónde van los puntos de cada cara (−1 a 1). */
const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = (() => {
  const d = 0.52;
  const two = [
    [-d, -d],
    [d, d],
  ] as const;
  const four = [...two, [d, -d], [-d, d]] as const;
  return {
    1: [[0, 0]],
    2: two,
    3: [...two, [0, 0]],
    4: four,
    5: [...four, [0, 0]],
    6: [...four, [-d, 0], [d, 0]],
  };
})();

/** El dado apoyado en la mesa con `value` arriba: se ve esa cara y un poco del frente. */
const TILT = rotation([1, 0, 0], 27);
const TO_FRONT: Readonly<Record<number, Mat>> = {
  1: rotation([1, 0, 0], 0),
  6: rotation([1, 0, 0], 180),
  2: rotation([1, 0, 0], 90),
  5: rotation([1, 0, 0], -90),
  3: rotation([0, 1, 0], -90),
  4: rotation([0, 1, 0], 90),
};
export function restingDie(value: number): Mat {
  return mul(TILT, TO_FRONT[value] ?? TILT);
}

/** Un momento del giro: `k` de 0 a 1 es la vuelta entera. */
export function tumblingDie(k: number): Mat {
  return mul(rotation([1, 0.6, 0.25], k * 360), restingDie(5));
}

/** El 1 es una cabeza de gato: óvalo con dos orejas (`u`, `v` de −1 a 1 en la cara). */
function catPip(u: number, v: number): boolean {
  if (Math.hypot(u / 0.42, (v - 0.08) / 0.34) < 1) return true;
  // Oreja: triángulo que se afina hacia arriba y hacia afuera.
  const t = (v + 0.5) / 0.45;
  return t > 0 && t < 1 && Math.abs(u) < 0.42 && Math.abs(u) > 0.42 - t * 0.3;
}

const LIGHT: Vec = [-0.41, -0.57, 0.71];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function drawDie(
  c: PixelCanvas,
  cx: number,
  cy: number,
  edge: number,
  turn: Mat,
  colors: DieColors,
): void {
  const half = edge / 2;
  const faces = FACES.map((f) => ({
    value: f.value,
    local: f.normal,
    n: turn.map((row) => dot(row, f.normal)) as unknown as Vec,
  })).filter((f) => f.n[2] > 0.02);
  const reach = Math.ceil(edge * 0.9);
  const body: [number, number, PaletteName][] = [];
  for (let py = -reach; py < reach; py++) {
    for (let px = -reach; px < reach; px++) {
      const x = px + 0.5;
      const y = py + 0.5;
      // De las caras que miran hacia acá, la que primero corta la línea de visión.
      let z = Infinity;
      let face = faces[0];
      for (const f of faces) {
        const fz = (half - f.n[0] * x - f.n[1] * y) / f.n[2];
        if (fz < z) [z, face] = [fz, f];
      }
      if (!face) continue;
      // El mismo punto, visto desde el dado sin girar (−1 a 1).
      const p = [0, 1, 2].map(
        (i) => (turn[0][i]! * x + turn[1][i]! * y + turn[2][i]! * z) / half,
      ) as unknown as Vec;
      if (p.some((v) => Math.abs(v) > 1.001)) continue;
      const axis = face.local.findIndex((v) => v !== 0);
      const [u = 0, v = 0] = p.filter((_, i) => i !== axis);
      const shine = dot(face.n, LIGHT);
      let color = colors.faces[shine > 0.55 ? 0 : shine > 0.05 ? 1 : 2];
      if (Math.max(Math.abs(u), Math.abs(v)) > 1 - 1.9 / half && shine > 0.05) color = colors.edge;
      const r = Math.max(0.2, 1.1 / half);
      // De canto, los puntos serían rayitas sueltas: esa cara va lisa.
      const pips = face.n[2] > 0.48 ? (PIPS[face.value] ?? []) : [];
      const marked =
        face.value === 1
          ? pips.length > 0 && catPip(u, v)
          : pips.some(([a, b]) => Math.hypot(u - a, v - b) < r);
      if (marked) color = face.value === 1 ? colors.one : colors.pip;
      body.push([px, py, color]);
    }
  }
  // Puntas redondeadas: se sacan los píxeles casi sueltos del contorno.
  const taken = new Set(body.map(([x, y]) => `${x},${y}`));
  for (const [x, y, color] of body) {
    let around = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if (taken.has(`${x + dx},${y + dy}`)) around++;
    if (around > 4) c.set(Math.round(cx) + x, Math.round(cy) + y, color);
  }
}

/** Los tuyos, blancos con puntos negros; los de la casa, rojos con puntos crema. */
export const DIE_YOU: DieColors = {
  faces: ['cream', 'fur_cream_1', 'fur_cream_0'],
  edge: 'white',
  pip: 'ink',
  one: 'velvet_3',
};
export const DIE_HOUSE: DieColors = {
  faces: ['velvet_3', 'velvet_2', 'velvet_1'],
  edge: 'pink',
  pip: 'cream',
  one: 'gold_4',
};
