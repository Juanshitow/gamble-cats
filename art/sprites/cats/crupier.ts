/**
 * Crupier (Especial): gato esmoquin de mirada pícara, con visera verde translúcida, camisa blanca con
 * ligas doradas, chaleco de terciopelo y un abanico de cartas que abre y cierra. "Reparte cartas y
 * ronroneos."
 */
import {
  art,
  blobStarts,
  compose,
  defineSprite,
  ellipse,
  halfShape,
  hold,
  mirror,
  outline,
  overlay,
  polygon,
  recolor,
  recolorMask,
  shade,
  stroke,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { rimLight, volume, type Ramps } from '../volume.ts';

const LEGEND = {
  B: 'night_2',
  n: 'fur_black_1',
  i: 'rare_special',
  m: 'rare_mythic',
  P: 'plum_3',
  H: 'rare_uncommon',
  v: 'velvet_0',
  D: 'fur_cream_0',
} as const;

const FUR: Ramps = { b: ['n', 'b', 'b', 'B'], w: ['w', 'w', 'q', 's'] };

// ---- Cabeza (38×28): más ancha en los cachetes, con mechones en punta -------------------------
const HALF = 19;
const HEAD_W = HALF * 2;
const HEAD_H = 28;

const headBase = (() => {
  let half = halfShape(
    HALF,
    blobStarts(HALF - 2, HEAD_H, 6, 26, 2.2, 2.7).map((s) => (s === null ? null : s + 2)),
    'b',
  );
  half = overlay(
    half,
    polygon(
      HALF,
      HEAD_H,
      [
        [4.5, 0.5],
        [3, 12],
        [14.5, 8],
      ],
      'b',
    ),
  );
  half = overlay(
    half,
    polygon(
      HALF,
      HEAD_H,
      [
        [4, 16],
        [0.5, 21],
        [6, 22],
      ],
      'b',
    ),
  );
  half = overlay(
    half,
    polygon(
      HALF,
      HEAD_H,
      [
        [4, 20],
        [2, 25],
        [9, 25],
      ],
      'b',
    ),
  );
  let h = symmetric(half);
  // Antifaz blanco: hocico ancho y una línea que sube por la frente.
  h = recolorMask(h, ellipse(HEAD_W, HEAD_H, HALF, 22.5, 10, 5.4, '#'), 0, 0, { b: 'w' });
  h = recolorMask(
    h,
    polygon(
      HEAD_W,
      HEAD_H,
      [
        [HALF, 9],
        [15, 20],
        [23, 20],
      ],
      '#',
    ),
    0,
    0,
    { b: 'w' },
  );
  h = volume(h, { cx: HALF - 1, cy: 16, rx: 19, ry: 14 }, FUR, undefined, {
    light: 0.93,
    base: 0.12,
    shade: -0.2,
  });
  const inner = art`
    P...
    PP..
    pPP.
    ppPP
    .pp.
  `;
  h = overlay(h, inner, 5, 4);
  return overlay(h, mirror(inner), HEAD_W - 9, 4);
})();

// Ojos entrecerrados: el párpado cae y el iris dorado brilla debajo.
const eyeOpen = art`
  kkkkkkk.
  kllkkyyk
  kllkkyyk
  klykkyYk
  kyYkkYYk
  .kkkkkk.
`;
const eyeShut = art`
  ........
  ........
  n......n
  nn....nn
  .nnnnnn.
  ........
`;
const muzzle = art`
  ..PppP..
  ...PP...
  k..kk..k
  .kk..kk.
  ........
`;

/** Visera: banda oscura con filo dorado y el ala de acrílico verde, que deja pasar un brillo. */
function visor(glint: number): Rows {
  let v = art`
    ........................................
    .......GGGGGGGGGGGGGGGGGGGGGGGGGG.......
    .....yyyyyyyyyyyyyyyyyyyyyyYYYYYYYYY....
    ....hhhhhhhhhhhhhhhhhhhhhhhhgggggggggg..
    ..hhhhhhhhhhhhhhhhhhhhhhhhhggggggggggg..
    .hhhhhhhhhhhhhhhhhhhhhhhhhggggggggggggg.
    .HHHHHHHHHHHHHHHHHHHHHHHHhhhhhhhhhhhhhh.
    ........................................
  `;
  for (let y = 3; y < 6; y++)
    v = recolor(v, { h: 'H', g: 'h' }, { x: glint + (6 - y), y, w: 4, h: 1 });
  return outline(v);
}

function head(shut: boolean, glint: number): Rows {
  const eye = shut ? eyeShut : eyeOpen;
  let h = overlay(headBase, eye, 7, 14);
  h = overlay(h, mirror(recolor(eye, { l: 'y', y: 'l' })), HEAD_W - 15, 14);
  h = overlay(h, muzzle, HALF - 4, 19);
  h = outline(h);
  h = rimLight(h, { side: 'left', ch: 'i', lines: 'k', y0: 2, y1: 25 });
  h = rimLight(h, { side: 'right', ch: 'm', lines: 'k', y0: 2, y1: 25 });
  return compose(HEAD_W + 2, HEAD_H, [
    { rows: h, x: 1, y: 0 },
    { rows: visor(glint), x: 0, y: 6 },
  ]);
}

// ---- Cuerpo (34×22): camisa, chaleco con solapas doradas y moño --------------------------------
const body = (() => {
  let b = symmetric(
    halfShape(
      17,
      // prettier-ignore
      [null, 7, 5, 4, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 4, null],
      'w',
    ),
  );
  b = recolorMask(
    b,
    polygon(
      34,
      21,
      [
        [8, 0],
        [26, 0],
        [28, 21],
        [6, 21],
      ],
      '#',
    ),
    0,
    0,
    { w: 'r' },
  );
  b = recolorMask(
    b,
    polygon(
      34,
      21,
      [
        [11, 0],
        [23, 0],
        [17, 12],
      ],
      '#',
    ),
    0,
    0,
    { r: 'w' },
  );
  b = b.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === 'r') return x < 10 ? 't' : x > 24 ? 'v' : x > 20 || y > 18 ? 'R' : 'r';
        if (ch === 'w') return x > 27 || (x < 8 && y > 14) ? 's' : x > 24 || y < 3 ? 'q' : 'w';
        return ch;
      })
      .join(''),
  );
  // Solapas doradas en V, línea del medio y botones.
  b = overlay(
    b,
    stroke(
      34,
      21,
      [
        [10.5, 1],
        [16.8, 12.5],
      ],
      0.75,
      'y',
    ),
  );
  b = overlay(
    b,
    stroke(
      34,
      21,
      [
        [23.5, 1],
        [17.2, 12.5],
      ],
      0.75,
      'Y',
    ),
  );
  for (const y of [14, 17]) b = overlay(b, ['ly'], 16, y);
  // Ligas doradas en las mangas.
  b = recolor(b, { w: 'y', q: 'Y', s: 'U' }, { x: 0, y: 8, w: 8, h: 2 });
  b = recolor(b, { w: 'y', q: 'Y', s: 'U' }, { x: 26, y: 8, w: 8, h: 2 });
  b = outline(b);
  b = rimLight(b, { side: 'left', ch: 'i', lines: 'k', y0: 9, y1: 19 });
  return rimLight(b, { side: 'right', ch: 'm', lines: 'k', y0: 9, y1: 19 });
})();

const bow = art`
  kkk....kkk
  kbbkkkkbbk
  knbbkybbBk
  kbbbkYbBBk
  kbbkkkkbBk
  kkk....kkk
`;

// ---- Abanico de cartas (26×20): tres cartas que giran alrededor de la patita --------------------
const PIPS: readonly [rows: Rows, ch: string][] = [
  [
    art`
    .#.
    ###
    .#.
  `,
    't',
  ],
  [
    art`
    .#.
    ###
    #.#
  `,
    'k',
  ],
  [
    art`
    #.#
    ###
    .#.
  `,
    't',
  ],
];

function fan(spread: number): Rows {
  const w = 28;
  const h = 22;
  let out: Rows = Array.from({ length: h }, () => '.'.repeat(w));
  PIPS.forEach(([pip, ch], i) => {
    const a = (((i - 1) * spread + 6) * Math.PI) / 180;
    const at = (x: number, y: number): [number, number] => [
      13 + x * Math.cos(a) - y * Math.sin(a),
      19 + x * Math.sin(a) + y * Math.cos(a),
    ];
    let card = polygon(w, h, [at(-4.5, -17), at(4.5, -17), at(4.5, -3), at(-4.5, -3)], 'w');
    card = shade(card, { side: 'right', depth: 1, from: 'w', to: 'q' });
    const [px, py] = at(-1.5, -13);
    card = overlay(card, recolor(pip, { '#': ch }), Math.round(px) - 1, Math.round(py) - 1);
    out = overlay(out, outline(card));
  });
  return out;
}

const paw = outline(art`
  ........
  ..bbbb..
  .nbbbbB.
  .bbbbbB.
  .wwqwwq.
  ..wwwq..
  ........
`);

/** Cola en gancho: se mece de lado a lado. */
const tail = (sway: number): Rows =>
  rimLight(
    outline(
      recolor(
        stroke(
          14,
          22,
          [
            [12, 20],
            [7, 19],
            [4, 14],
            [5 + sway * 0.5, 8],
            [4 + sway, 4],
          ],
          2.1,
          'b',
        ),
        { b: 'w' },
        { x: 0, y: 0, w: 14, h: 5 },
      ),
    ),
    { side: 'left', ch: 'i', lines: 'k', y0: 6, y1: 20 },
  );

interface Pose {
  dy?: number;
  shut?: boolean;
  spread?: number;
  sway?: number;
  glint?: number;
}

function frame({ dy = 0, shut = false, spread = 27, sway = 0, glint = -9 }: Pose): Rows {
  return compose(48, 48, [
    { rows: tail(sway), x: 0, y: 24 },
    { rows: body, x: 5, y: 28 },
    { rows: head(shut, glint), x: 1, y: 2 + dy },
    { rows: bow, x: 17, y: 28 + dy },
    { rows: fan(spread), x: 21, y: 24 },
    { rows: paw, x: 31, y: 39 },
    { rows: paw, x: 7, y: 40 },
  ]);
}

export const crupier = defineSprite({
  id: 'cat_crupier',
  group: 'gatos',
  size: [48, 48],
  legend: LEGEND,
  animations: {
    // Respira, cierra y abre el abanico, le cruza un brillo por la visera y parpadea.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 500),
        hold(frame({ dy: 1, sway: 1 }), 380),
        hold(frame({ dy: 1, spread: 16, sway: 2 }), 110),
        hold(frame({ dy: 1, spread: 5, sway: 2 }), 220),
        hold(frame({ spread: 18, sway: 1 }), 90),
        hold(frame({ spread: 32 }), 160),
        hold(frame({ glint: 8 }), 90),
        hold(frame({ glint: 16, sway: -1 }), 90),
        hold(frame({ glint: 25, sway: -1 }), 90),
        hold(frame({ sway: -1 }), 420),
        hold(frame({ shut: true }), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ----------------------------------------------------------------
const iconRows = (() => {
  let half = halfShape(
    12,
    blobStarts(11, 24, 5, 22, 2.2, 2.6).map((s) => (s === null ? null : s + 1)),
    'b',
  );
  half = overlay(
    half,
    polygon(
      12,
      24,
      [
        [2.5, 1],
        [2, 10],
        [9, 6],
      ],
      'b',
    ),
  );
  half = overlay(
    half,
    polygon(
      12,
      24,
      [
        [3, 14],
        [0.8, 19],
        [5, 20],
      ],
      'b',
    ),
  );
  let h = symmetric(half);
  h = recolorMask(h, ellipse(24, 24, 12, 19, 6, 3.6, '#'), 0, 0, { b: 'w' });
  h = recolorMask(
    h,
    polygon(
      24,
      24,
      [
        [12, 10],
        [9.5, 18],
        [14.5, 18],
      ],
      '#',
    ),
    0,
    0,
    { b: 'w' },
  );
  h = volume(h, { cx: 11.5, cy: 14, rx: 12, ry: 10 }, FUR, undefined, {
    light: 0.94,
    base: 0.05,
    shade: -0.25,
  });
  h = overlay(h, ['P.', 'pP'], 4, 4);
  h = overlay(h, ['.P', 'Pp'], 18, 4);
  const eye = art`
    kkkk
    lkyk
    ykYk
  `;
  h = overlay(h, eye, 4, 12);
  h = overlay(h, eye, 15, 12);
  h = overlay(h, ['.pp.', 'k..k', '.kk.'], 10, 16);
  h = outline(h);
  h = rimLight(h, { side: 'left', ch: 'i', lines: 'k', y0: 3, y1: 21 });
  h = rimLight(h, { side: 'right', ch: 'm', lines: 'k', y0: 3, y1: 21 });
  const visorIcon = art`
    ........................
    ....yyyyyyyyyyyyyYYY....
    ..hhhhhhhhhhhhhhhggggg..
    .hhhhhhhhhhhhhhhggggggg.
    .HHHHHHHHHHHHHHhhhhhhhh.
    ........................
  `;
  return overlay(h, outline(visorIcon), 0, 6);
})();

export const crupierIcon = defineSprite({
  id: 'cat_crupier_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
