/**
 * Basurín (Común): una maraña de pelo gris con mugre, una espina de pescado enganchada y un boleto
 * premiado. Huele, y sigue con los ojos a la mosca que le da vueltas. "Vive en el basurero del casino.
 * Ahí encontró tres boletos premiados." (Boceto del dueño.)
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  mirror,
  overlay,
  recolor,
  stroke,
  type Layer,
  type Rows,
} from '../dsl.ts';
import {
  DECO,
  cheek,
  eyeHappy,
  finish,
  furBlob,
  iconMuzzle,
  muzzle,
  pair,
  pawFront,
  type Pt,
} from './deco.ts';

// ---- Maraña -------------------------------------------------------------------------------------------
const TANGLE = furBlob({
  w: 48,
  h: 48,
  cx: 24,
  cy: 31,
  rx: 15.5,
  ry: 12.5,
  tufts: 17,
  spin: 0.3,
  lengths: [0.3, 0.16, 0.4, 0.2, 0.26, 0.42, 0.14, 0.34],
  tones: 'sSbB',
  ends: [0.42, 0.98, 1.28],
  ruffle: 0.2,
});

/** Pelos sueltos que cruzan la maraña: claros, oscuros y con mugre. */
const HAIRS: readonly (readonly [ch: string, pts: readonly Pt[]])[] = [
  [
    'b',
    [
      [11, 24],
      [16, 21],
      [22, 22],
    ],
  ],
  [
    's',
    [
      [27, 20],
      [32, 21],
      [36, 25],
    ],
  ],
  [
    'U',
    [
      [9, 33],
      [13, 38],
      [20, 40.5],
    ],
  ],
  [
    'U',
    [
      [38, 27],
      [41, 32],
      [38, 37],
    ],
  ],
  [
    's',
    [
      [10, 29],
      [9, 34],
    ],
  ],
  [
    'B',
    [
      [28, 41],
      [34, 39],
      [38, 34],
    ],
  ],
  [
    'U',
    [
      [20, 20],
      [24, 18.5],
      [29, 19.5],
    ],
  ],
];
const tangle = HAIRS.reduce((rows, [ch, pts]) => {
  const line = stroke(
    48,
    48,
    pts.map(([x, y]) => [x, y]),
    0.7,
    ch,
  );
  return rows.map((row, y) =>
    [...row].map((c, x) => (c !== '.' && line[y]?.[x] === ch ? ch : c)).join(''),
  );
}, TANGLE);

const ear = art`
  ..s.......
  ..ss......
  .ssPs.....
  .sPpPsS...
  .sPppPSS..
  .sSppPSSS.
  ..SSpPSSSS
  ..SSSSSSSS
  ...SSSSSSS
`;

// ---- Ojos: bolas enormes con la pupila que sigue a la mosca --------------------------------------------
const ball = art`
  ..kkkkk..
  .kCwwwCk.
  kCwwwwwCk
  kwwwwwwwk
  kwwwwwwwk
  kCwwwwwCk
  kqCwwwCqk
  .kqqCqqk.
  ..kkkkk..
`;
const pupil = art`
  .kkk.
  kwwkk
  kwkkk
  kkkkk
  .kUk.
`;
function eyes(look: Pt | null): Rows {
  if (!look) return pair(blankFace, recolor(eyeHappy, { k: 'w' }), 1, 0);
  const eye = overlay(ball, pupil, 2 + look[0], 2 + look[1]);
  return pair(blankFace, eye, 0, 0);
}
const blankFace: Rows = Array.from({ length: 9 }, () => '.'.repeat(21));

// ---- Cosas enganchadas, olor y mosca --------------------------------------------------------------------
const fishbone = finish(
  art`
    ..............
    ....w.w.w.....
    .w..w.w.w.ww..
    .ww.w.w.wwwkw.
    ..wwwwwwwwwwq.
    .wq.q.q.qwwq..
    .q..q.q.q.....
    ..............
  `,
  { left: null, right: null },
);
const ticket = finish(
  art`
    ...........
    .lyyyyyyyY.
    .lytttyyYY.
    ..yyytyyY..
    .lyytyyyYY.
    .yyytyyYYU.
    ...........
  `,
  { left: null, right: null },
);

/** Olor: tres hilos verdes que ondulan y se cortan arriba. */
function stink(phase: number): Rows {
  return Array.from({ length: 15 }, (_, y) => {
    const row = [...'.'.repeat(48)];
    for (const [x0, from, to, p] of [
      [15, 3, 13, 0],
      [25, 0, 11, 2],
      [34, 2, 12, 4],
    ] as const) {
      if (y < from || y > to) continue;
      const x = x0 + Math.round(Math.sin(y * 0.6 + ((phase + p) * Math.PI) / 4) * 1.5);
      row[x] = y - from < 4 ? 'h' : 'H';
      row[x + 1] = 'h';
    }
    return row.join('');
  });
}

const FLY = [
  art`
    ww...ww
    iww.wwi
    .ikkki.
    .kmkmk.
    ..kkk..
  `,
  art`
    .......
    ..kkk..
    .kmkmk.
    iwkkkwi
    ww...ww
  `,
] as const;

interface Pose {
  dy?: number;
  phase: number;
  /** Dónde está la mosca y hacia dónde mira él. */
  fly: Pt;
  look: Pt | null;
}

function frame({ dy = 0, phase, fly, look }: Pose): Rows {
  let face = overlay(tangle, eyes(look), 13, 23);
  face = overlay(face, muzzle, 20, 32);
  face = pair(face, recolor(cheek, { p: 'P' }), 11, 33);
  const layers: Layer[] = [
    { rows: stink(phase), x: 0, y: 0 },
    {
      rows: finish(
        compose(48, 48, [
          { rows: ear, x: 8, y: 14 },
          { rows: mirror(ear), x: 30, y: 14 },
          { rows: face, x: 0, y: 0 },
        ]),
        { left: 'i', right: 'm', y0: 17, y1: 40 },
      ),
      x: 0,
      y: dy,
    },
    { rows: fishbone, x: 17, y: 13 + dy },
    { rows: ticket, x: 33, y: 34 + dy },
    { rows: pawFront('S', 'b'), x: 13, y: 41 },
    { rows: pawFront('S', 'b'), x: 26, y: 41 },
  ];
  layers.push({ rows: FLY[phase % 2] ?? FLY[0], x: fly[0], y: fly[1] });
  return compose(48, 48, layers);
}

export const basurin = defineSprite({
  id: 'cat_basurin',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // La mosca da la vuelta entera y él la persigue con la mirada; ondula el olor.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({ phase: 0, fly: [2, 14], look: [-2, -2] }), 170),
        hold(frame({ phase: 1, fly: [8, 7], look: [-2, -2] }), 170),
        hold(frame({ phase: 2, fly: [18, 4], look: [-1, -2] }), 170),
        hold(frame({ phase: 3, fly: [29, 5], look: [1, -2] }), 170),
        hold(frame({ phase: 4, fly: [38, 9], look: [2, -2], dy: 1 }), 170),
        hold(frame({ phase: 5, fly: [43, 18], look: [2, -1], dy: 1 }), 170),
        hold(frame({ phase: 6, fly: [42, 27], look: [2, 1], dy: 1 }), 170),
        hold(frame({ phase: 7, fly: [37, 20], look: [2, 0], dy: 1 }), 170),
        hold(frame({ phase: 0, fly: [26, 13], look: [0, -2] }), 170),
        hold(frame({ phase: 1, fly: [14, 10], look: [-2, -2] }), 170),
        hold(frame({ phase: 2, fly: [4, 9], look: null }), 170),
        hold(frame({ phase: 3, fly: [1, 12], look: [-2, -1] }), 170),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  const b = furBlob({
    w: 24,
    h: 24,
    cx: 12,
    cy: 14.5,
    rx: 8.4,
    ry: 7,
    tufts: 13,
    spin: 0.3,
    lengths: [0.3, 0.18, 0.4, 0.2, 0.34],
    tones: 'sSbB',
    ends: [0.42, 1, 1.3],
    ruffle: 0.18,
  });
  const iconEar = art`
    .s...
    .ss..
    sPpS.
    sppPS
    .SSSS
  `;
  let h = compose(24, 24, [
    { rows: iconEar, x: 3, y: 4 },
    { rows: mirror(iconEar), x: 16, y: 4 },
    { rows: b, x: 0, y: 0 },
  ]);
  const eye = art`
    .kkkk.
    kwwwwk
    kwwkkk
    kwwkwk
    .kkkk.
  `;
  h = pair(h, eye, 5, 10);
  h = overlay(h, iconMuzzle, 10, 15);
  h = finish(h, { left: 'i', right: 'm', y0: 8, y1: 20 });
  return compose(24, 24, [
    { rows: ['..H', '.H.', '.h.', '..h', '.h.'], x: 9, y: 0 },
    { rows: h, x: 0, y: 0 },
    { rows: FLY[0], x: 17, y: 0 },
  ]);
})();

export const basurinIcon = defineSprite({
  id: 'cat_basurin_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
