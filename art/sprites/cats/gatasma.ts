/**
 * Gatasma (Especial): un gato-fantasma de sábana blanca con orejas, ojazos de borde ámbar y la cola
 * asomando por la derecha. Flota subiendo y bajando, el borde de la sábana ondula y lo rodean
 * destellos cian. "Se apostó las siete vidas. Sigue jugando." (Boceto del dueño.)
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  mirror,
  outline,
  overlay,
  polygon,
  shade,
  stroke,
  type Rows,
} from '../dsl.ts';
import { mouth, nose } from './parts.ts';

const SIZE = 48;
const LEGEND = { N: 'rare_special' } as const;

// ---- La sábana --------------------------------------------------------------------------------
const SHEET = { cx: 24, top: 6, head: 12.5, flare: 4, hem: 39 } as const;

/** Dónde termina la sábana en cada columna: 5 puntas que ondulan con `phase`. */
function hemAt(x: number, phase: number): number {
  const left = SHEET.cx - SHEET.head - SHEET.flare;
  const t = (x - left + phase * 1.5) / ((2 * (SHEET.head + SHEET.flare)) / 5);
  return SHEET.hem + Math.round(Math.abs(Math.sin(t * Math.PI)) * 3);
}

/** Cabeza redonda arriba; abajo la sábana se abre como una campana hasta el ruedo. */
function sheetShape(phase: number): Rows {
  const headCy = SHEET.top + SHEET.head;
  return Array.from({ length: SIZE }, (_, y) => {
    let row = '';
    for (let x = 0; x < SIZE; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const k = Math.max(0, (py - headCy) / (SHEET.hem - headCy));
      const half = SHEET.head + SHEET.flare * k ** 1.6;
      const inHead = py <= headCy && Math.hypot(px - SHEET.cx, py - headCy) <= SHEET.head;
      const inBody = py > headCy && Math.abs(px - SHEET.cx) <= half && y < hemAt(x, phase);
      row += inHead || inBody ? 'w' : '.';
    }
    return row;
  });
}

const leftEar = polygon(
  14,
  12,
  [
    [1, 11],
    [3, 0],
    [12, 8],
  ],
  'w',
);
const rightEar = mirror(leftEar);
const innerEar = art`
  p..
  pp.
  ppp
`;

/** Pliegues de la sábana: bajan desde la panza hasta las puntas del ruedo. */
const FOLDS: readonly [number, number, number][] = [
  // [x arriba, x abajo, y donde empieza]
  [14, 11, 27],
  [19, 18, 30],
  [28, 29, 30],
  [33, 36, 27],
];

/** Ojo de 8×8: negro con borde ámbar y dos brillos. */
const eye = art`
  ..oooo..
  .okkkko.
  okwwkkko
  okwwkkko
  okkkkkko
  okkk3wko
  .okkkko.
  ..oooo..
`;
const eyeShut = art`
  ........
  ........
  ........
  ........
  k......k
  .kkkkkk.
  ........
  ........
`;

function sheet(eyes: Rows, phase: number): Rows {
  let s = sheetShape(phase);
  s = overlay(s, leftEar, 10, SHEET.top - 3);
  s = overlay(s, rightEar, 24, SHEET.top - 3);
  s = overlay(s, innerEar, 12, SHEET.top + 1);
  s = overlay(s, mirror(innerEar), 33, SHEET.top + 1);
  s = shade(s, { side: 'right', depth: 3, from: 'w', to: 'q' });
  s = shade(s, { side: 'right', depth: 1, from: 'q', to: 's' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  for (const [x0, x1, y0] of FOLDS) {
    const line = stroke(
      SIZE,
      SIZE,
      [
        [x0 + 0.5, y0 + 0.5],
        [x1 + 0.5, SHEET.hem + 1.5],
      ],
      0.5,
      'q',
    );
    s = s.map((row, y) =>
      [...row].map((ch, x) => (ch === 'w' && line[y]?.[x] === 'q' ? 'q' : ch)).join(''),
    );
  }
  // Cara (simétrica entre las columnas 23 y 24).
  s = overlay(s, eyes, 13, 14);
  s = overlay(s, eyes, 27, 14);
  s = overlay(s, nose, 22, 22);
  s = overlay(s, mouth, 21, 24);
  return s;
}

/** La cola sale por la derecha, sube y hace un ganchito. */
function tail(curl: number): Rows {
  let t = stroke(
    SIZE,
    SIZE,
    [
      [35, 33],
      [40.5, 31.5],
      [42, 27],
      [41.5, 22.5],
      [43 + curl, 19.5],
      [45.5 + curl, 20.5],
    ],
    1.6,
    'w',
  );
  t = shade(t, { side: 'right', depth: 1, from: 'w', to: 'q' });
  t = shade(t, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  return outline(t);
}

// ---- Destellos cian ---------------------------------------------------------------------------
const sparkBig = art`
  .N.
  NwN
  .N.
`;
const sparkSmall = art`N`;

const SPARKS: readonly (readonly [number, number, boolean])[][] = [
  [
    [3, 22, true],
    [44, 9, false],
    [6, 33, false],
  ],
  [
    [4, 20, false],
    [43, 11, true],
    [3, 34, true],
  ],
  [
    [2, 24, true],
    [45, 8, true],
    [7, 31, false],
  ],
  [
    [4, 21, false],
    [44, 10, false],
    [4, 33, true],
  ],
];

function frame(eyes: Rows, step: number, bob: number): Rows {
  const ghost = compose(SIZE, SIZE, [
    { rows: tail(step % 2), x: 0, y: 0 },
    { rows: outline(sheet(eyes, step)), x: 0, y: 0 },
  ]);
  const layers = [{ rows: ghost, x: 0, y: bob }];
  for (const [x, y, big] of SPARKS[step] ?? []) {
    layers.push({ rows: big ? sparkBig : sparkSmall, x: x - (big ? 1 : 0), y: y - (big ? 1 : 0) });
  }
  return compose(SIZE, SIZE, layers);
}

export const gatasma = defineSprite({
  id: 'cat_gatasma',
  group: 'gatos',
  size: [SIZE, SIZE],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Flota (sube y baja 2 px), el ruedo ondula, la cola se mueve y titilan los destellos.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eye, 0, 2), 450),
        hold(frame(eye, 1, 1), 450),
        hold(frame(eye, 2, 0), 450),
        hold(frame(eye, 3, 1), 450),
        hold(frame(eyeShut, 0, 2), 150),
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
      const inHead = py <= 12 && Math.hypot(px - 12, py - 12) <= 8.5;
      const hem = 20 + Math.round(Math.abs(Math.sin(((x - 3) / 6) * Math.PI)) * 2);
      const inBody = py > 12 && px >= 3.5 && px <= 20.5 && y < hem;
      row += inHead || inBody ? 'w' : '.';
    }
    return row;
  });
  const ear = polygon(
    7,
    7,
    [
      [0.5, 6.5],
      [1.5, 0],
      [6.5, 4.5],
    ],
    'w',
  );
  s = overlay(s, ear, 3, 2);
  s = overlay(s, mirror(ear), 14, 2);
  s = shade(s, { side: 'right', depth: 2, from: 'w', to: 'q' });
  s = overlay(s, art`q`, 9, 18);
  s = overlay(s, art`q`, 14, 18);
  const iconEye = art`
    .oo.
    okwo
    okko
    .oo.
  `;
  s = overlay(s, iconEye, 6, 10);
  s = overlay(s, iconEye, 14, 10);
  s = overlay(s, art`pp`, 11, 14);
  s = overlay(
    s,
    art`
      k..k
      .kk.
    `,
    10,
    15,
  );
  return compose(24, 24, [
    { rows: outline(s), x: 0, y: 0 },
    { rows: sparkBig, x: 20, y: 3 },
  ]);
})();

export const gatasmaIcon = defineSprite({
  id: 'cat_gatasma_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
