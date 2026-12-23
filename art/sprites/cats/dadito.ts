/**
 * Dadito (Poco común): gato blanco de cabeza cuadradona sentado en su propio cuerpo de dado. Pega un
 * saltito, los puntos cambian y siempre cae en 6. "Hoy le salió un 6. Mañana, quién sabe."
 */
import { art, compose, defineSprite, hold, mirror, overlay, recolor, type Rows } from '../dsl.ts';
import {
  DECO,
  FUR,
  cheek,
  eyeGlossy,
  eyeHappy,
  eyeSleepy,
  finish,
  iconEye,
  iconFace,
  litHead,
  litIcon,
  muzzle,
  pair,
  pawFront,
  tube,
  type Pt,
} from './deco.ts';

// ---- Cabeza (36×26): casi un cubo de puntas redondas -------------------------------------------------------
/** Las puntas de las orejas y una mancha en la frente son "puntos" negros. */
const headBase = (() => {
  const h = litHead({
    ch: 'w',
    ramps: FUR.white,
    half: 18,
    h: 26,
    inset: 1,
    top: 5,
    bottom: 24,
    nTop: 3.6,
    nBottom: 3.6,
    ear: [
      [3, 0],
      [1.5, 11],
      [12, 6],
    ],
    inner: [
      [4, 3.5],
      [3.8, 9],
      [9, 6.8],
    ],
    cuts: { light: 0.94, base: 0.08, shade: -0.25 },
  });
  const tips = recolor(h, { w: 'b', q: 'b', s: 'B' }, { x: 0, y: 0, w: 36, h: 4 });
  return overlay(
    tips,
    art`
      .nb.
      nbbb
      bbbb
      .bB.
    `,
    16,
    7,
  );
})();

const EYES = { open: eyeGlossy('t', 'R'), happy: eyeHappy, shut: eyeSleepy } as const;

function head(eyes: keyof typeof EYES): Rows {
  let h = pair(headBase, EYES[eyes], 6, 11);
  h = overlay(h, muzzle, 14, 18);
  h = pair(h, cheek, 5, 19);
  return finish(h, { y0: 5, y1: 23 });
}

// ---- Cuerpo de dado (32×24): cara de frente y costado en sombra ----------------------------------------------
const DIE = { front: 23, side: 6, h: 22 } as const;
const PIPS: Readonly<Record<number, readonly Pt[]>> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
};
const pip = art`
  .bb.
  bbbk
  bbbk
  .kk.
`;
/** El 1 es rojo y grande, como en los dados de casino antiguos; el 6 premiado se enciende en oro. */
const pipOne = art`
  .trr.
  trrrR
  trrrR
  rrrRR
  .RRR.
`;

function die(value: number, lit: boolean, flip: number): Rows {
  const w = DIE.front + DIE.side + 2;
  let d = Array.from({ length: DIE.h + 2 }, (_, y0) => {
    let row = '';
    const y = y0 - 1;
    for (let x0 = 0; x0 < w; x0++) {
      const x = x0 - 1;
      const inFront = x >= 0 && x < DIE.front && y >= 0 && y < DIE.h;
      const sideDrop = Math.floor((x - DIE.front) / 3);
      const inSide =
        x >= DIE.front && x < DIE.front + DIE.side && y >= 0 && y < DIE.h - 1 - sideDrop;
      const corner =
        (x < 2 && y > DIE.h - 3 && DIE.h - 1 - y + x < 2) ||
        (x < 1 && y < 1) ||
        (x === DIE.front + DIE.side - 1 && y < 1);
      if (corner || (!inFront && !inSide)) row += '.';
      else if (inSide) row += x === DIE.front ? 'q' : y > DIE.h - 7 ? 'S' : 's';
      else if (y > DIE.h - 3 || x > DIE.front - 2) row += 'q';
      else row += 'w';
    }
    return row;
  });
  const gx = [4, 10, 16];
  const gy = [6, 11, 16];
  if (value === 1) d = [...overlay(d, pipOne, 10, 10)];
  else
    for (const [cx, cy] of PIPS[value] ?? [])
      d = [
        ...overlay(
          d,
          lit ? recolor(pip, { b: 'y', k: 'Y' }) : pip,
          (gx[cx] ?? 0) + 1,
          (gy[cy] ?? 0) + (flip ? 1 : 0),
        ),
      ];
  // Puntos del costado, aplastados por la perspectiva.
  for (const y of flip ? [9, 15] : [6, 11, 16]) d = [...overlay(d, ['nb', 'bb', 'bb'], 25, y)];
  return finish(d, { left: 'i', right: 'p', y0: 3, y1: 22 });
}

const paw = pawFront('w', 'q');
const tail = (sway: number): Rows => {
  const t = tube(
    12,
    24,
    [
      [1, 20, 2],
      [6, 20, 2.1],
      [8, 15, 2],
      [7 + sway * 0.5, 9, 1.9],
      [8 + sway, 4, 1.7],
    ],
    'w',
  );
  return finish(
    t.map((row, y) =>
      [...row].map((c, x) => (c === '.' ? c : y < 8 ? 'b' : x > 7 ? 'q' : c)).join(''),
    ),
    { left: null, y0: 8, y1: 20 },
  );
};

interface Pose {
  dy?: number;
  eyes?: keyof typeof EYES;
  value?: number;
  lit?: boolean;
  /** Saltito: cuánto se despega del piso, y si el dado viene girando. */
  hop?: number;
  flip?: number;
  sway?: number;
}

function frame({
  dy = 0,
  eyes = 'open',
  value = 6,
  lit = false,
  hop = 0,
  flip = 0,
  sway = 0,
}: Pose): Rows {
  return compose(48, 48, [
    { rows: tail(sway), x: 36, y: 22 - hop },
    { rows: die(value, lit, flip), x: 8, y: 24 - hop },
    { rows: paw, x: 4, y: 42 - (hop ? hop + 1 : 0) },
    { rows: mirror(paw), x: 28, y: 42 - (hop ? hop + 1 : 0) },
    { rows: head(eyes), x: 5, y: 4 + dy - hop },
  ]);
}

export const dadito = defineSprite({
  id: 'cat_dadito',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  animations: {
    // Se agacha, salta, los puntos ruedan (2, 5, 1, 3) y cae en 6: se encienden y él festeja.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 520),
        hold(frame({ dy: 1, sway: 1 }), 420),
        hold(frame({ dy: 2, eyes: 'shut', sway: 1 }), 130),
        hold(frame({ hop: 2, value: 2, flip: 1 }), 90),
        hold(frame({ hop: 4, value: 5 }), 90),
        hold(frame({ hop: 4, value: 1, flip: 1, sway: -1 }), 90),
        hold(frame({ hop: 2, value: 3, sway: -1 }), 90),
        hold(frame({ dy: 2, eyes: 'happy', lit: true, sway: -1 }), 130),
        hold(frame({ eyes: 'happy', lit: true }), 420),
        hold(frame({ dy: 1 }), 420),
        hold(frame({ eyes: 'shut' }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'w',
    ramps: FUR.white,
    nTop: 3.4,
    nBottom: 3.4,
    ear: [
      [2.2, 1.5],
      [1.5, 10],
      [8.5, 7],
    ],
    inner: [
      [3.2, 4.5],
      [3, 8.6],
      [6.4, 7.4],
    ],
  });
  h = recolor(h, { w: 'b', q: 'b' }, { x: 0, y: 0, w: 24, h: 4 });
  h = overlay(h, ['nb', 'bB'], 11, 8);
  h = finish(iconFace(h, iconEye('t', 'R')), { y0: 6, y1: 20 });
  const small = finish(
    art`
      ..........
      .wwwwwwqs.
      .wkwwkwqs.
      .wwwwwwqs.
      .wkwwkwqs.
      .wwwwwwqs.
      .wkwwkwqS.
      .qqqqqqqS.
      ..........
    `,
    { left: null, right: null },
  );
  return overlay(h, small, 14, 15);
})();

export const daditoIcon = defineSprite({
  id: 'cat_dadito_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
