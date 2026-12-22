/**
 * Michi Pan (Común): una rebanada de pan de molde con patitas. Se ve el canto de la rebanada (tiene
 * grosor), la corteza es tostada, y arriba se le derrite un pancito de mantequilla que le hace de
 * boina. "Horneado a la perfección."
 */
import {
  art,
  blank,
  compose,
  defineSprite,
  halfShape,
  hold,
  mirror,
  outline,
  overlay,
  place,
  recolorMask,
  shade,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { rimLight, softOutline } from '../volume.ts';

const LEGEND = {
  d: 'fur_cream_1',
  D: 'fur_cream_0',
  Q: 'fur_orange_0',
  K: 'line_warm',
  i: 'pastel_blue',
  P: 'plum_3',
} as const;

// ---- Rebanada (48×34): copa inflada que sobresale y lados rectos ----------------------------
// prettier-ignore
const loafStarts = [
  null, 13, 10, 8, 7, 6, 5, 5, 5, 5, 6, 7, 8, 8, 8, 8, 8,
  8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 9, 10, null,
];
const loafShape = (ch: string): Rows => symmetric(halfShape(24, loafStarts, ch));
const crumbMask = symmetric(
  halfShape(
    24,
    loafStarts.map((s, i) => (s === null || i < 4 || i > 30 ? null : s + 3)),
    '#',
  ),
);

/** La miga: poros en racimos, con una puntita de luz cada uno. */
const PORES: readonly [x: number, y: number, rows: Rows][] = [
  [
    12,
    7,
    art`
    .DD
    dCC
  `,
  ],
  [
    33,
    9,
    art`
    DD.
    CdC
  `,
  ],
  [28, 6, art`DD`],
  [
    11,
    27,
    art`
    DD
    CC
  `,
  ],
  [34, 28, art`DD`],
  [23, 28, art`DD`],
];

const loaf = (() => {
  // El canto de la rebanada: la misma silueta corrida, en corteza oscura.
  const side = outline(shade(loafShape('O'), { side: 'right', depth: 2, from: 'O', to: 'Q' }));
  let l = recolorMask(loafShape('o'), crumbMask, 0, 0, { o: 'c' });
  for (const [x, y, rows] of PORES) l = overlay(l, rows, x, y);
  l = shade(l, { side: 'top', depth: 1, from: 'o', to: 'x' });
  l = shade(l, { side: 'right', depth: 3, from: 'o', to: 'O' });
  l = shade(l, { side: 'bottom', depth: 2, from: 'o', to: 'O' });
  // Sombra de la corteza sobre la miga, arriba y a la izquierda; y volumen abajo a la derecha.
  l = l.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch !== 'c') return ch;
        if (l[y - 1]?.[x] !== 'c' && 'oOxQ'.includes(l[y - 1]?.[x] ?? '.')) return 'd';
        if ('oOx'.includes(row[x - 1] ?? '.')) return 'd';
        return x + y * 0.7 > 54 ? 'd' : ch;
      })
      .join(''),
  );
  return { side, front: l };
})();

// ---- Cara: ojos bien separados y bajitos ----------------------------------------------------
const eyeOpen = art`
  ..kkkk..
  .kkkkkk.
  kwwwkkkk
  kwwwkkkk
  kwwkkkkk
  kUkkkkUk
  .kUYYwk.
  ..kkkk..
`;
const eyeShut = art`
  ........
  ........
  ........
  ........
  k......k
  .kk..kk.
  ...kk...
  ........
`;
const muzzle = art`
  ..PppP..
  ...PP...
  K..KK..K
  .KK..KK.
`;
const cheeks = art`
  .p.p
  p.p.
`;

function face(shut: boolean): Rows {
  const eye = shut ? eyeShut : eyeOpen;
  let f = overlay(loaf.front, eye, 12, 14);
  f = overlay(f, eye, 28, 14);
  f = overlay(f, muzzle, 20, 20);
  f = overlay(f, cheeks, 12, 23);
  f = overlay(f, mirror(cheeks), 32, 23);
  f = outline(f);
  f = rimLight(f, { side: 'left', ch: 'i', lines: 'kK', y0: 4, y1: 30 });
  return softOutline(f, 'k', 'K');
}

// ---- Orejas de corteza, mantequilla, patitas y cola ------------------------------------------
const ear = softOutline(
  outline(art`
    .............
    ...x.........
    ...xo........
    ..xooo.......
    ..xoPoo......
    ..xoppPoO....
    .xoppppPoO...
    .xooppppooO..
    .xoooooooooO.
    .............
  `),
  'k',
  'K',
);

/** Mantequilla: un cubo derretido que chorrea; la gota larga va y viene. */
const butter = (drip: number): Rows => {
  let b = art`
    ..................
    ....llllllllll....
    ...lwwllllllllY...
    ..lwllllllllyyYY..
    ..lllllllllyyyYY..
    .lyyyyyyyyyyyYYYl.
    lllyyyyyyyyyYYYlll
    .yllllyyllllyllly.
    ..yyll..lyyl..yy..
    ....ll...yy.......
    ....yy............
    ..................
    ..................
    ..................
  `;
  if (drip > 0) b = overlay(b, [...Array.from({ length: drip }, () => 'll'), 'yy'], 4, 10);
  return outline(b);
};

const paw = softOutline(
  outline(art`
    .........
    ..ccccd..
    .cccccdd.
    .cKccKdD.
    ..KddKD..
    .........
  `),
  'k',
  'K',
);

const tail = (dx: number): Rows =>
  softOutline(
    outline(
      shiftTop(
        art`
          ............
          ......ooo...
          .....oooOO..
          .....ooOO...
          ......oOO...
          ......oOO...
          .....ooOQ...
          ....ooOQ....
          ..oooOQ.....
          ..ooOQ......
          ............
        `,
        dx,
      ),
    ),
    'k',
    'K',
  );

/** Corre las filas de arriba para que la punta de la cola se meza. */
function shiftTop(rows: Rows, dx: number): Rows {
  return rows.map((row, y) => {
    const by = y < 4 ? dx : 0;
    if (by === 0) return row;
    return by > 0 ? '.'.repeat(by) + row.slice(0, -by) : row.slice(-by) + '.'.repeat(-by);
  });
}

interface Pose {
  dy?: number;
  shut?: boolean;
  drip?: number;
  tailDx?: number;
}

function frame({ dy = 0, shut = false, drip = 0, tailDx = 0 }: Pose): Rows {
  const y = 10 + dy;
  return compose(48, 48, [
    { rows: tail(tailDx), x: 36, y: 32 },
    { rows: ear, x: 5, y: y - 5 },
    { rows: mirror(ear), x: 30, y: y - 5 },
    { rows: loaf.side, x: 3, y: y + 1 },
    { rows: face(shut), x: 0, y },
    { rows: butter(drip), x: 15, y: y - 6 },
    { rows: paw, x: 13, y: 41 },
    { rows: paw, x: 26, y: 41 },
    { rows: blank(1, 1), x: 0, y: 0 },
  ]);
}

export const michiPan = defineSprite({
  id: 'cat_michi_pan',
  group: 'gatos',
  size: [48, 48],
  legend: LEGEND,
  animations: {
    // Respira, la mantequilla chorrea y se recoge, mece la cola y parpadea.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 420),
        hold(frame({ tailDx: 1 }), 320),
        hold(frame({ dy: 1, drip: 1, tailDx: 1 }), 320),
        hold(frame({ dy: 1, drip: 2 }), 420),
        hold(frame({ drip: 2, tailDx: -1 }), 320),
        hold(frame({ drip: 1, tailDx: -1, shut: true }), 140),
        hold(frame({ drip: 1 }), 320),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ----------------------------------------------------------------
const iconRows = (() => {
  const starts = [5, 3, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4];
  const shape = (ch: string): Rows => place(symmetric(halfShape(11, starts, ch)), 24, 24, 0, 6);
  const crumb = symmetric(
    halfShape(
      11,
      starts.map((s, i) => (i < 1 || i > 14 ? null : s + 2)),
      '#',
    ),
  );
  let front = recolorMask(shape('o'), crumb, 0, 6, { o: 'c' });
  front = shade(front, { side: 'top', depth: 1, from: 'o', to: 'x' });
  front = shade(front, { side: 'right', depth: 1, from: 'o', to: 'O' });
  const eye = art`
    wkk
    kkk
    kYk
  `;
  front = overlay(front, eye, 6, 13);
  front = overlay(front, eye, 13, 13);
  front = overlay(front, ['.pp.', 'K..K', '.KK.'], 9, 16);
  const earIcon = art`
    .x...
    .xo..
    xPpo.
    xpppo
  `;
  const butterIcon = art`
    ..lwllll..
    .lwllllyY.
    .yyyyyYYY.
    lllyyllyll
    .ll..ll.y.
    .yy.......
  `;
  return compose(24, 24, [
    { rows: outline(place(earIcon, 24, 24, 2, 4)), x: 0, y: 0 },
    { rows: outline(place(mirror(earIcon), 24, 24, 15, 4)), x: 0, y: 0 },
    { rows: outline(shape('O')), x: 1, y: 0 },
    { rows: softOutline(outline(front), 'k', 'K'), x: 0, y: 0 },
    { rows: outline(place(butterIcon, 24, 24, 6, 3)), x: 0, y: 0 },
  ]);
})();

export const michiPanIcon = defineSprite({
  id: 'cat_michi_pan_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
