/**
 * Trébol (Especial): gatito marrón plantado en una maceta déco, con un trébol de cuatro hojas que le
 * brota de la cabeza. El trébol se mece, pierde una hojita y le rebrota al instante. "La suerte le crece
 * en la cabeza. Literalmente."
 */
import {
  art,
  compose,
  defineSprite,
  flipV,
  halfShape,
  hold,
  mirror,
  overlay,
  recolor,
  symmetric,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  GLINT,
  cheek,
  eyeHappy,
  eyeIris,
  eyeSleepy,
  finish,
  iconEyeIris,
  iconFace,
  line,
  litHead,
  litIcon,
  muzzle,
  pair,
  pawFront,
  stripes,
} from './deco.ts';

// ---- Trébol ------------------------------------------------------------------------------------------------
/** Hoja de arriba a la izquierda: un corazón que apunta al centro. */
const leaf = art`
  ....HHh.
  ...HHhhh
  .H.Hhhhg
  HHHHhhhg
  Hhhhhhgg
  hhhhhhgg
  .hhhhggG
  ..ggggG.
`;
const darker = { H: 'h', h: 'g', g: 'G', G: 'G' } as const;
const LEAVES: readonly { rows: Rows; x: number; y: number }[] = [
  { rows: leaf, x: 1, y: 1 },
  { rows: mirror(leaf), x: 10, y: 1 },
  { rows: flipV(recolor(leaf, { H: 'h' })), x: 1, y: 10 },
  { rows: mirror(flipV(recolor(leaf, darker))), x: 10, y: 10 },
];
const sprout = art`
  ........
  ........
  ........
  ...Hh...
  ..HHhh..
  .HHhhg..
  .hhgg...
  .hg.....
`;
type Leaf = 'full' | 'none' | 'sprout';

/** `right`: cómo está la hoja de arriba a la derecha, la que se cae y rebrota. */
function clover(right: Leaf): Rows {
  const layers: Layer[] = LEAVES.map((l, i) =>
    i === 1 && right !== 'full' ? { ...l, rows: right === 'sprout' ? sprout : [] } : l,
  );
  return finish(compose(19, 19, [...layers, { rows: ['lH', 'Hh'], x: 8, y: 8 }]), {
    left: null,
    right: null,
  });
}
const fallen = finish(
  art`
    ........
    ..Hh.h..
    .HHhhhg.
    .hhhhgg.
    ..hhgg..
    ...gG...
    ........
  `,
  { left: null, right: null },
);

// ---- Cabeza (34×24) ------------------------------------------------------------------------------------------
const headBase = overlay(
  litHead({
    ch: 'O',
    ramps: FUR.brown,
    half: 17,
    h: 24,
    inset: 1,
    top: 5,
    bottom: 22,
    nBottom: 2.8,
    ear: [
      [3, 1],
      [1.6, 11],
      [11.5, 7],
    ],
    inner: [
      [4, 4],
      [3.8, 9.6],
      [8.8, 7.4],
    ],
    drop: stripes(34, 24, [
      [
        [12, 6],
        [13, 9.5],
      ],
      [
        [22, 6],
        [21, 9.5],
      ],
      [
        [1, 14],
        [4, 15],
      ],
      [
        [1, 17.5],
        [4, 17.5],
      ],
      [
        [33, 14],
        [30, 15],
      ],
      [
        [33, 17.5],
        [30, 17.5],
      ],
    ]),
  }),
  art`
    ..CCCCC..
    .CCCCCCc.
    CCCCCCCcc
    .cCCCCcc.
    ..ccccc..
  `,
  13,
  17,
);
const EYES = { open: eyeIris('H', 'g'), happy: eyeHappy, shut: eyeSleepy } as const;

function head(eyes: keyof typeof EYES): Rows {
  let h = pair(headBase, EYES[eyes], 6, 10);
  h = overlay(h, muzzle, 13, 17);
  h = pair(h, cheek, 5, 18);
  return finish(h, { y0: 6, y1: 21 });
}

// ---- Maceta (34×15): turquesa con borde dorado y un abanico ------------------------------------------------------
const pot = (() => {
  let p = symmetric(
    // prettier-ignore
    halfShape(17, [null, 2, 1, 1, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, null], 'T'),
  );
  p = volume(p, { cx: 15, cy: 6, rx: 17, ry: 14 }, { T: ['i', 'T', 'X', '1'] }, undefined, {
    light: 0.97,
    base: 0.2,
    shade: -0.15,
  });
  p = p.map((row, y) =>
    y < 1 || y > 3
      ? row
      : [...row]
          .map((c, x) =>
            c === '.' ? c : y === 1 ? (x > 24 ? 'y' : 'l') : y === 3 ? 'U' : x > 24 ? 'Y' : 'y',
          )
          .join(''),
  );
  p = overlay(
    p,
    art`
      .....y..Y.....
      ..y..y..Y..Y..
      ...y..yY..Y...
      yy..y.yY.Y..YY
      ..yy.yyYY.YY..
      ....yyllYY....
      .....yyYY.....
    `,
    10,
    6,
  );
  return finish(p, { y0: 5, y1: 13 });
})();
const paw = pawFront('O', 'Q');

interface Pose {
  dy?: number;
  eyes?: keyof typeof EYES;
  sway?: number;
  right?: Leaf;
  /** Hojita que cae. */
  drop?: readonly [x: number, y: number];
  glint?: keyof typeof GLINT;
}

function frame({ dy = 0, eyes = 'open', sway = 0, right = 'full', drop, glint }: Pose): Rows {
  const cx = 24 + sway;
  const stem = finish(
    line(
      48,
      48,
      [
        [24.5, 21 + dy],
        [24 + sway * 0.4, 18 + dy],
        [cx + 0.5, 14 + dy],
      ],
      1,
      'h',
    ),
    { left: null, right: null },
  );
  const layers: Layer[] = [
    { rows: head(eyes), x: 7, y: 12 + dy },
    { rows: stem, x: 0, y: 0 },
    { rows: clover(right), x: cx - 9, y: dy },
    { rows: pot, x: 7, y: 34 },
    { rows: paw, x: 8, y: 33 },
    { rows: paw, x: 31, y: 33 },
  ];
  if (drop) layers.push({ rows: fallen, x: drop[0], y: drop[1] });
  if (glint) layers.push({ rows: GLINT[glint], x: cx + 2, y: 1 + dy });
  return compose(48, 48, layers);
}

export const trebol = defineSprite({
  id: 'cat_trebol',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // El trébol se mece; se suelta una hoja, planea hasta el piso y otra brota en su lugar.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 460),
        hold(frame({ dy: 1, sway: 1 }), 340),
        hold(frame({ dy: 1, sway: 2 }), 300),
        hold(frame({ sway: 1, right: 'none', drop: [36, 8] }), 150),
        hold(frame({ sway: 0, right: 'none', drop: [39, 16] }), 150),
        hold(frame({ sway: -1, right: 'none', drop: [37, 25] }), 150),
        hold(frame({ sway: -1, right: 'sprout', drop: [40, 34] }), 150),
        hold(frame({ sway: -2, right: 'sprout', drop: [39, 41] }), 260),
        hold(frame({ sway: -1, eyes: 'happy', glint: 'small' }), 90),
        hold(frame({ eyes: 'happy', glint: 'big' }), 160),
        hold(frame({ eyes: 'happy' }), 340),
        hold(frame({ eyes: 'shut' }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'O',
    ramps: FUR.brown,
    top: 9,
    bottom: 22,
    ear: [
      [2.5, 5],
      [1.8, 13],
      [8, 10],
    ],
    inner: [
      [3.4, 7.4],
      [3.4, 11.6],
      [6.4, 10],
    ],
  });
  h = overlay(h, ['.CCCC.', 'CCCCCc', '.CCcc.'], 9, 18);
  h = finish(iconFace(h, iconEyeIris('H', 'g'), undefined, 1), { y0: 9, y1: 21 });
  const small = finish(
    art`
      .............
      ..HH.....hh..
      .HHhh...hhhg.
      .Hhhhh.hhhgg.
      ..hhhg.hhgg..
      ......l......
      ..hhgg.gggG..
      .Hhhgg.ggggG.
      .hhgg...ggGG.
      ..gg.....GG..
      .............
    `,
    { left: null, right: null },
  );
  return overlay(h, small, 6, 0);
})();

export const trebolIcon = defineSprite({
  id: 'cat_trebol_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
