/**
 * Siestas (Común): atigrado gris hecho un ovillo sobre su cojín de terciopelo. Con cada ronquido infla
 * una burbuja que al final revienta. "Ha dormido 20 horas hoy. Récord personal."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  overlay,
  recolor,
  stroke,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume, type Ramps } from '../volume.ts';
import {
  DECO,
  FUR,
  cheek,
  finish,
  iconEyeShut,
  iconFace,
  litHead,
  litIcon,
  pair,
  stripes,
} from './deco.ts';

const W = 48;
const STRIPED: Ramps = FUR.grey;

// ---- Cojín de terciopelo con ribete y borlas doradas ---------------------------------------------
const cushion = finish(
  art`
    ................................................
    .......tttttttttttttttttttttttttttttttt.........
    ....ttttttttttttttttttttttttttttrrrrrrrrrr......
    ..tttttttttttttttttttttrrrrrrrrrrrrrrrrrrrrR....
    .lyylyylyylyylyylyylyylyylyyYyyYyyYyyYyyYyyYUU..
    .tttrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrRRRRRRRR..
    ..trrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrRRRRRRRRRv...
    ...rrrrrrrrRRrrrrrrrrrrrrrrrRRRRRRRRRRRRRvvv....
    .....RRRRRRRRRRRRRRRRRRRRRRRRRRRRvvvvvvvvv......
    ................................................
  `,
  { left: null, right: 'm', y0: 5, y1: 8 },
);
const tassel = finish(
  art`
    ......
    ..ly..
    ..yY..
    .lyYY.
    .lyyY.
    .yUyU.
    ......
  `,
  { left: null, right: null },
);

// ---- Cuerpo enroscado y cola ------------------------------------------------------------------------
const body = (breath: number): Rows => {
  const shape = ellipse(W, W, 29, 30 - breath * 0.5, 17, 11 + breath * 0.5, 's');
  const drop = stripes(W, W, [
    [
      [27, 18],
      [29, 23],
      [28, 26],
    ],
    [
      [34, 19],
      [36, 24],
      [35, 28],
    ],
    [
      [40, 22],
      [42, 26],
      [41, 30],
    ],
  ]);
  return finish(
    volume(shape, { cx: 28, cy: 30, rx: 18, ry: 12.5 }, STRIPED, drop, {
      light: 0.9,
      base: 0.25,
      shade: -0.1,
    }),
    { left: null, y0: 22, y1: 38 },
  );
};
const tail = (() => {
  let t = stroke(
    W,
    W,
    [
      [45, 31],
      [44, 36],
      [38, 38.5],
      [30, 38.5],
      [25, 37.5],
    ],
    2.7,
    's',
  );
  t = t.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== 's') return c;
        const band = x % 6 < 2;
        if (y > 39) return band ? 'n' : 'S';
        return band ? 'S' : y < 37 ? 'q' : 's';
      })
      .join(''),
  );
  return finish(t, { left: null, right: null });
})();

// ---- Cabeza (32×25), apoyada en el cojín -------------------------------------------------------------
const HEAD = { w: 32, h: 25 } as const;
const headBase = litHead({
  ch: 's',
  ramps: STRIPED,
  half: HEAD.w / 2,
  h: HEAD.h,
  inset: 1,
  top: 5,
  bottom: 23,
  nBottom: 2.4,
  ear: [
    [3, 1],
    [1.5, 11],
    [12, 7],
  ],
  inner: [
    [4, 4],
    [3.6, 10],
    [9, 7],
  ],
  drop: stripes(HEAD.w, HEAD.h, [
    [
      [16, 5],
      [16, 10],
    ],
    [
      [11.5, 6],
      [12.5, 9.5],
    ],
    [
      [20.5, 6],
      [19.5, 9.5],
    ],
    [
      [1, 15],
      [4, 15.5],
    ],
    [
      [1, 18.5],
      [4, 18],
    ],
    [
      [31, 15],
      [28, 15.5],
    ],
    [
      [31, 18.5],
      [28, 18],
    ],
  ]),
});
const lid = art`
  k......k
  kk....kk
  .kkkkkk.
`;
const snout = art`
  .wwwwwwww.
  wwwPppPwww
  wwwwPPwwwq
  wwKwKKwKqq
  .wwKKqKKq.
`;
const head = (earTwitch: boolean): Rows => {
  let h = pair(headBase, lid, 5, 14);
  h = overlay(h, snout, 11, 16);
  h = pair(h, cheek, 5, 18);
  h = finish(h, { y0: 9, y1: 22 });
  // La oreja derecha da un tironcito cuando revienta la burbuja.
  return earTwitch
    ? h.map((row, y) => (y < 6 ? row.slice(0, 16) + ('.' + row.slice(16, 31)) : row))
    : h;
};
const pawSide = finish(
  art`
    ...........
    ..qqqqqss..
    .qqqqqqsss.
    .qKqqKqssS.
    ...........
  `,
  { left: null, right: null },
);

// ---- Burbuja, reventón y zetas ---------------------------------------------------------------------
function bubble(r: number): Rows {
  const n = r * 2 + 1;
  return Array.from({ length: n }, (_, y) => {
    let row = '';
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - r, y - r);
      const glint = x - r < -r * 0.2 && y - r < -r * 0.2 && d > r * 0.35 && d < r * 0.8;
      row += d > r + 0.3 ? '.' : d > r - 0.75 ? (x + y > n ? 'L' : 'i') : glint ? 'w' : '#';
    }
    return row;
  });
}
const pop = art`
  .i...i.
  ..w.w..
  i.....i
  .......
  i.....L
  ..w.w..
  .L...L.
`;
const zBig = art`
  kkkkkkk
  kllllyk
  kkkklyk
  .kklykk
  kklykkk
  klllyyk
  kkkkkkk
`;
const zSmall = art`
  kkkkk
  kllyk
  kklkk
  klyyk
  kkkkk
`;

/** La burbuja deja ver lo de abajo un tono más claro. */
const GLASS: Readonly<Record<string, string>> = {
  S: 's',
  s: 'q',
  q: 'i',
  n: 's',
  w: 'w',
  '.': 'i',
};

interface Pose {
  breath?: number;
  bubble?: number;
  popped?: boolean;
  z?: readonly (readonly [big: boolean, x: number, y: number])[];
}

function frame({ breath = 0, bubble: r = 0, popped = false, z = [] }: Pose): Rows {
  let f = compose(W, W, [
    { rows: cushion, x: 0, y: 37 },
    { rows: tassel, x: 0, y: 41 },
    { rows: tassel, x: 41, y: 41 },
    { rows: body(breath), x: 0, y: 0 },
    { rows: tail, x: 0, y: 1 },
    { rows: head(popped), x: 0, y: 16 - breath },
    { rows: pawSide, x: 2, y: 36 },
    { rows: pawSide, x: 17, y: 36 },
  ]);
  const nose = { x: 19, y: 33 - breath };
  if (r > 0) {
    const b = bubble(r);
    const bx = nose.x;
    const by = nose.y - r - 1;
    const seen = b.map((row, y) =>
      [...row].map((c, x) => (c === '#' ? (GLASS[f[by + y]?.[bx + x] ?? '.'] ?? '.') : c)).join(''),
    );
    f = overlay(f, seen, bx, by);
  }
  const layers: Layer[] = [{ rows: f, x: 0, y: 0 }];
  if (popped) layers.push({ rows: pop, x: nose.x + 2, y: nose.y - 9 });
  for (const [big, x, y] of z) layers.push({ rows: big ? zBig : zSmall, x, y });
  return compose(W, W, layers);
}

export const siestas = defineSprite({
  id: 'cat_siestas',
  group: 'gatos',
  size: [W, W],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Inspira y la burbuja crece; las zetas suben; revienta, mueve la oreja y sigue durmiendo.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({ z: [[false, 30, 11]] }), 420),
        hold(frame({ bubble: 2, z: [[false, 31, 9]] }), 320),
        hold(frame({ breath: 1, bubble: 3, z: [[true, 32, 6]] }), 380),
        hold(frame({ breath: 1, bubble: 4, z: [[true, 34, 4]] }), 420),
        hold(
          frame({
            bubble: 3,
            z: [
              [true, 36, 2],
              [false, 30, 11],
            ],
          }),
          420,
        ),
        hold(
          frame({
            breath: 1,
            bubble: 5,
            z: [
              [true, 38, 1],
              [false, 31, 9],
            ],
          }),
          460,
        ),
        hold(frame({ breath: 1, bubble: 6, z: [[true, 32, 6]] }), 260),
        hold(frame({ popped: true, z: [[true, 34, 4]] }), 120),
        hold(frame({ z: [[true, 36, 2]] }), 500),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 's',
    ramps: STRIPED,
    top: 9,
    bottom: 22,
    ear: [
      [2.5, 5],
      [2, 13],
      [9, 10],
    ],
    inner: [
      [3.4, 7.5],
      [3.4, 11.5],
      [7, 10],
    ],
    drop: stripes(24, 24, [
      [
        [12, 9],
        [12, 12],
      ],
      [
        [8.5, 10],
        [9, 12],
      ],
      [
        [15.5, 10],
        [15, 12],
      ],
    ]),
  });
  h = overlay(
    h,
    art`
    .wwww.
    wwwwww
    wwwwwq
    .wwqq.
  `,
    9,
    17,
  );
  h = finish(iconFace(h, iconEyeShut), { y0: 10, y1: 21 });
  const b = recolor(bubble(3), { '#': 'i' });
  return compose(24, 24, [
    { rows: h, x: 0, y: 0 },
    { rows: b, x: 13, y: 10 },
    { rows: zSmall, x: 12, y: 0 },
  ]);
})();

export const siestasIcon = defineSprite({
  id: 'cat_siestas_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
