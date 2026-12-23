/**
 * Gatasma (Especial): un gato-fantasma de sábana blanca con orejas, ojazos de borde ámbar, un remiendo y
 * la cola asomando por la derecha. Flota, el ruedo ondula y cada tanto se le levanta la sábana y se le ven
 * las patitas. "Se apostó las siete vidas. Sigue jugando." (Boceto del dueño.)
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  mirror,
  overlay,
  recolor,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import { DECO, cheek, eyeSleepy, finish, muzzle, pair, pawFront, poly, tube } from './deco.ts';

const SIZE = 48;

// ---- La sábana ----------------------------------------------------------------------------------------------------
const SHEET = { cx: 23, top: 6, head: 13.5, flare: 5, hem: 39 } as const;

/** Dónde termina la sábana en cada columna: 5 puntas que ondulan; `lift` levanta el lado izquierdo. */
function hemAt(x: number, phase: number, lift: number): number {
  const half = SHEET.head + SHEET.flare;
  const t = (x - (SHEET.cx - half) + phase * 1.6) / ((2 * half) / 5);
  const up = lift * Math.max(0, 1 - Math.abs(x - (SHEET.cx - 5)) / 14);
  return SHEET.hem - up + Math.round(Math.abs(Math.sin(t * Math.PI)) * 3.2);
}

const ear = [
  [1, 12],
  [3, 0],
  [13, 8],
] as const;
const inner = art`
  P...
  pP..
  ppP.
  pppp
`;
/** Ojo de 9×9: negro con borde ámbar y dos brillos. */
const eye = art`
  ..xoooo..
  .xkkkkko.
  xkwwwkkko
  xkwwkkkko
  xkwkkkkkO
  okkkkkkkO
  okkkkLwkO
  .okkLLkO.
  ..oOOOO..
`;
/** Pliegues: bajan de la panza a las puntas. [x arriba, x abajo, y donde empieza] */
const FOLDS: readonly (readonly [number, number, number])[] = [
  [13, 9, 26],
  [18, 16, 30],
  [27, 29, 30],
  [32, 37, 26],
];
const SHADE: Readonly<Record<string, string>> = { w: 'q', q: 'L', L: 's' };

function sheet(shut: boolean, phase: number, lift: number): Rows {
  const headCy = SHEET.top + SHEET.head;
  let s: Rows = Array.from({ length: SIZE }, (_, y) => {
    let row = '';
    for (let x = 0; x < SIZE; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const k = Math.max(0, (py - headCy) / (SHEET.hem - headCy));
      const half = SHEET.head + SHEET.flare * k ** 1.5;
      const inHead = py <= headCy && Math.hypot(px - SHEET.cx, py - headCy) <= SHEET.head;
      const inBody = py > headCy && Math.abs(px - SHEET.cx) <= half && y < hemAt(x, phase, lift);
      row += inHead || inBody ? 'w' : '.';
    }
    return row;
  });
  const left = poly(14, 13, ear, 'w');
  s = overlay(s, left, 8, SHEET.top - 4);
  s = overlay(s, mirror(left), 24, SHEET.top - 4);
  s = volume(s, { cx: 22, cy: 21, rx: 19, ry: 24 }, { w: ['w', 'w', 'q', 'L'] }, undefined, {
    light: 0.95,
    base: 0.1,
    shade: -0.2,
  });
  // Pliegues que bajan hasta el ruedo, un tono más oscuros; se ensanchan abajo.
  s = s.map((row, y) =>
    [...row]
      .map((c, x) => {
        const inFold = FOLDS.some(([x0, x1, y0]) => {
          const t = (y - y0) / (SHEET.hem + 2 - y0);
          const at = x0 + (x1 - x0) * t;
          return t >= 0 && x >= Math.round(at) && x < Math.round(at + 0.6 + t * 1.8);
        });
        return inFold ? (SHADE[c] ?? c) : c;
      })
      .join(''),
  );
  s = overlay(s, inner, 11, SHEET.top);
  s = overlay(s, mirror(inner), 31, SHEET.top);
  s = overlay(s, shut ? eyeSleepy : eye, 12, 14);
  s = overlay(s, shut ? eyeSleepy : eye, 26 - (shut ? 0 : 1), 14);
  s = overlay(s, muzzle, 19, 23);
  s = overlay(s, cheek, 10, 23);
  s = overlay(s, cheek, 33, 23);
  // Remiendo cosido.
  s = overlay(
    s,
    art`
      .Z.Z.Z.
      ZEEEEEZ
      .ELEEE.
      ZEEEEEZ
      .EEEZE.
      ZEEEEEZ
      .Z.Z.Z.
    `,
    28,
    29,
  );
  return finish(s, { left: 'N', right: 'm', y0: 5, y1: 40 });
}

/** La cola sale por la derecha, sube y hace un ganchito. */
const tail = (curl: number): Rows =>
  finish(
    tube(
      SIZE,
      SIZE,
      [
        [35, 34, 2],
        [40, 32, 2],
        [42, 27, 1.9],
        [41, 22, 1.8],
        [42.5 + curl, 18.5, 1.6],
        [45.5 + curl * 0.5, 19, 1.2],
      ],
      'w',
    ).map((row) => [...row].map((c, x) => (c !== '.' && x > 41 ? 'q' : c)).join('')),
    { left: null, right: 'm', y0: 17, y1: 34 },
  );

/** Patitas de fantasma: celestes y medio transparentes. */
const ghostPaw = recolor(pawFront('i', 'N'), { K: 'T', k: 'T' });

// ---- Destellos cian ---------------------------------------------------------------------------------------------------
const sparkBig = art`
  ..N..
  ..w..
  NwwwN
  ..w..
  ..N..
`;
const sparkSmall = art`
  .N.
  NwN
  .N.
`;
const SPARKS: readonly (readonly (readonly [x: number, y: number, big: boolean])[])[] = [
  [
    [1, 19, true],
    [42, 6, false],
    [2, 33, false],
  ],
  [
    [2, 18, false],
    [41, 8, true],
    [0, 31, true],
  ],
  [
    [0, 22, true],
    [43, 5, true],
    [3, 32, false],
  ],
  [
    [2, 20, false],
    [42, 7, false],
    [1, 30, true],
  ],
];

interface Pose {
  bob?: number;
  step: number;
  shut?: boolean;
  /** Cuánto se levantó la sábana y cómo patalean las patitas. */
  lift?: number;
  kick?: number;
}

function frame({ bob = 0, step, shut = false, lift = 0, kick = 0 }: Pose): Rows {
  const layers: Layer[] = [{ rows: tail(step % 2), x: 0, y: bob }];
  if (lift > 0) {
    layers.push({ rows: ghostPaw, x: 10, y: 38 + bob + kick });
    layers.push({ rows: ghostPaw, x: 19, y: 38 + bob + 1 - kick });
  }
  layers.push({ rows: sheet(shut, step, lift), x: 0, y: bob });
  for (const [x, y, big] of SPARKS[step % 4] ?? [])
    layers.push({ rows: big ? sparkBig : sparkSmall, x, y });
  return compose(SIZE, SIZE, layers);
}

export const gatasma = defineSprite({
  id: 'cat_gatasma',
  group: 'gatos',
  size: [SIZE, SIZE],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Flota (2 px), ondula el ruedo, se le levanta la sábana, patalea, y vuelve a taparse.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({ step: 0, bob: 2 }), 380),
        hold(frame({ step: 1, bob: 1 }), 340),
        hold(frame({ step: 2, bob: 0 }), 340),
        hold(frame({ step: 3, bob: 0, lift: 4 }), 130),
        hold(frame({ step: 0, bob: 0, lift: 8 }), 160),
        hold(frame({ step: 1, bob: 0, lift: 8, kick: 1 }), 160),
        hold(frame({ step: 2, bob: 1, lift: 8 }), 160),
        hold(frame({ step: 3, bob: 1, lift: 4, kick: 1 }), 130),
        hold(frame({ step: 0, bob: 2 }), 320),
        hold(frame({ step: 1, bob: 2, shut: true }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let s: Rows = Array.from({ length: 24 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 24; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const inHead = py <= 12 && Math.hypot(px - 11.5, py - 12) <= 9;
      const hem = 20 + Math.round(Math.abs(Math.sin(((x - 2) / 6) * Math.PI)) * 2);
      const inBody = py > 12 && Math.abs(px - 11.5) <= 9 + (py - 12) * 0.12 && y < hem;
      row += inHead || inBody ? 'w' : '.';
    }
    return row;
  });
  const small = poly(
    9,
    9,
    [
      [0.6, 8],
      [1.6, 0],
      [8, 5],
    ],
    'w',
  );
  s = overlay(s, small, 1, 0);
  s = overlay(s, mirror(small), 13, 0);
  s = volume(s, { cx: 11, cy: 12, rx: 11, ry: 12 }, { w: ['w', 'w', 'q', 'L'] }, undefined, {
    light: 0.95,
    base: 0.08,
    shade: -0.25,
  });
  s = overlay(s, ['P.', 'pp', 'pp'], 3, 3);
  s = overlay(s, ['.P', 'pp', 'pp'], 18, 3);
  const iconEye = art`
    .xoo.
    xwwkO
    xwkkO
    okkkO
    .oOO.
  `;
  s = pair(s, iconEye, 4, 9, iconEye);
  s = overlay(s, ['.pp.', 'K..K', '.KK.'], 10, 14);
  s = finish(s, { left: 'N', right: 'm', y0: 4, y1: 20 });
  return overlay(s, sparkSmall, 21, 9);
})();

export const gatasmaIcon = defineSprite({
  id: 'cat_gatasma_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
