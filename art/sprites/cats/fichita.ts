/**
 * Fichita (Poco común): atigrado naranja abrazado a una ficha de póker enorme, con una huellita en el
 * centro. La aprieta, la ficha gira entre sus patas y le corre un brillo. "No la suelta. Es su ficha
 * favorita."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  mirror,
  overlay,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  cheek,
  eyeHappy,
  eyeIris,
  eyeSleepy,
  finish,
  iconEyeIris,
  iconFace,
  litHead,
  litIcon,
  muzzle,
  pair,
  stripes,
  tube,
} from './deco.ts';

// ---- Cabeza (36×27): redonda y cachetona -----------------------------------------------------------------
const headBase = (() => {
  const h = litHead({
    ch: 'o',
    ramps: FUR.orange,
    half: 18,
    h: 27,
    inset: 1,
    top: 5,
    bottom: 25,
    nTop: 2.4,
    nBottom: 2.9,
    ear: [
      [3.5, 0.5],
      [2, 11],
      [13, 7],
    ],
    inner: [
      [4.6, 3.6],
      [4.4, 9.6],
      [10, 7.6],
    ],
    drop: stripes(36, 27, [
      [
        [18, 5],
        [18, 11],
      ],
      [
        [13, 6],
        [14, 10],
      ],
      [
        [23, 6],
        [22, 10],
      ],
      [
        [1, 15.5],
        [4.5, 16.5],
      ],
      [
        [1, 19.5],
        [4.5, 19.5],
      ],
      [
        [35, 15.5],
        [31.5, 16.5],
      ],
      [
        [35, 19.5],
        [31.5, 19.5],
      ],
    ]),
  });
  return overlay(
    h,
    art`
      ..CCCCCC..
      .CCCCCCCC.
      CCCCCCCCCc
      CCCCCCCCcc
      .cCCCCCcc.
      ..cccccc..
    `,
    13,
    19,
  );
})();

const EYES = { open: eyeIris('H', 'h'), happy: eyeHappy, shut: eyeSleepy } as const;

function head(eyes: keyof typeof EYES): Rows {
  let h = pair(headBase, EYES[eyes], 6, 12);
  h = overlay(h, muzzle, 14, 19);
  h = pair(h, cheek, 6, 20);
  return finish(h, { y0: 8, y1: 24 });
}

// ---- La ficha ----------------------------------------------------------------------------------------------
const PAW_MARK = art`
  ...ly...
  .l.yy.y.
  .y....Y.
  ...ly...
  ..lyyy..
  .lyyyyY.
  ..yyYY..
`;

/** Ficha de canto a canto: `turn` gira los tacos blancos (0..1 = hasta el siguiente taco). */
function chip(r: number, turn: number, mark: Rows): Rows {
  const n = r * 2 + 1;
  const blocks = 8;
  const face = Array.from({ length: n }, (_, y) => {
    let row = '';
    for (let x = 0; x < n; x++) {
      const dx = (x - r) / r;
      const dy = (y - r) / r;
      const d = Math.hypot(dx, dy);
      const lit = -dx * 0.5 - dy * 0.75;
      if (d > 1.02) row += '.';
      else if (d > 0.74) {
        const a = (Math.atan2(dy, dx) / (2 * Math.PI)) * blocks + turn;
        const white = a - Math.floor(a) < 0.42;
        row += white
          ? lit > -0.25
            ? 'w'
            : lit > -0.6
              ? 'q'
              : 's'
          : lit > 0.45
            ? 't'
            : lit > -0.45
              ? 'r'
              : 'R';
      } else if (d > 0.62) row += lit > 0.1 ? 'l' : lit > -0.35 ? 'y' : 'Y';
      // Adentro está hundida: la sombra cae arriba-izquierda y la luz abajo-derecha.
      else row += lit > 0.36 ? 'v' : lit > -0.1 ? 'R' : 'r';
    }
    return row;
  });
  const m = mark[0]?.length ?? 0;
  return overlay(face, mark, Math.ceil(r - m / 2 + 0.5), Math.round(r - mark.length / 2 + 0.5));
}

const RADIUS = 10;
/** Con grosor: el canto asoma abajo a la derecha. */
const chipSprite = (turn: number): Rows => {
  const front = chip(RADIUS, turn, PAW_MARK);
  const side = front.map((row) => row.replace(/[^.]/g, 'R'));
  return finish(
    compose(26, 25, [
      { rows: side, x: 3, y: 3 },
      { rows: side, x: 2, y: 2 },
      { rows: front, x: 1, y: 1 },
    ]),
    { left: null, right: null },
  );
};

// ---- Cuerpo, brazos y cola -----------------------------------------------------------------------------------
const body = finish(
  volume(
    ellipse(48, 48, 24, 38, 16.5, 12, 'o').map((r, y) => (y > 46 ? '.'.repeat(48) : r)),
    {
      cx: 23,
      cy: 36,
      rx: 17,
      ry: 13,
    },
    FUR.orange,
  ),
  { y0: 28, y1: 45 },
);
const tail = (sway: number): Rows =>
  finish(
    tube(
      14,
      24,
      [
        [2, 20, 2.4],
        [7, 20, 2.4],
        [10, 15, 2.3],
        [9 + sway * 0.5, 9, 2.2],
        [10 + sway, 4.5, 1.9],
      ],
      'o',
    ).map((row, y) =>
      [...row]
        .map((c, x) => (c !== 'o' ? c : y < 7 ? 'C' : (y + 1) % 5 < 2 ? 'Q' : x > 9 ? 'O' : 'o'))
        .join(''),
    ),
    { left: null, y0: 3, y1: 20 },
  );
/** Brazo que abraza el canto de la ficha. */
const arm = finish(
  art`
    ...........
    ..coo......
    .cooooCCC..
    .coooCCCCc.
    .oooCCCKKc.
    .OooCCCCCc.
    ..OOcCCKKc.
    ....ccccc..
    ...........
  `,
  { left: null, right: null },
);

const GLINTS: readonly Rows[] = [
  art`
    ..w..
    ..w..
    wwwww
    ..w..
    ..w..
  `,
  art`
    .....
    ..w..
    .wlw.
    ..w..
    .....
  `,
];

interface Pose {
  dy?: number;
  eyes?: keyof typeof EYES;
  turn?: number;
  squeeze?: number;
  sway?: number;
  glint?: readonly [size: number, x: number, y: number];
}

function frame({ dy = 0, eyes = 'open', turn = 0, squeeze = 0, sway = 0, glint }: Pose): Rows {
  const layers: Layer[] = [
    { rows: tail(sway), x: 34, y: 23 },
    { rows: body, x: 0, y: 0 },
    { rows: chipSprite(turn), x: 12, y: 24 },
    { rows: arm, x: 7 + squeeze, y: 32 },
    { rows: mirror(arm), x: 30 - squeeze, y: 32 },
    { rows: head(eyes), x: 6, y: dy + squeeze },
  ];
  if (glint) layers.push({ rows: GLINTS[glint[0]] ?? [], x: glint[1], y: glint[2] });
  return compose(48, 48, layers);
}

export const fichita = defineSprite({
  id: 'cat_fichita',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // La aprieta contento, la ficha gira un taco entero y le salta un brillo en el canto.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 520),
        hold(frame({ dy: 1, sway: 1 }), 400),
        hold(frame({ eyes: 'happy', squeeze: 1, sway: 1 }), 320),
        hold(frame({ eyes: 'happy', squeeze: 1, turn: 0.25, sway: 0 }), 100),
        hold(frame({ eyes: 'happy', squeeze: 1, turn: 0.5, sway: -1 }), 100),
        hold(frame({ eyes: 'happy', squeeze: 1, turn: 0.75, sway: -1 }), 100),
        hold(frame({ eyes: 'happy', turn: 1, sway: -1, glint: [1, 29, 27] }), 90),
        hold(frame({ eyes: 'happy', turn: 1, sway: -1, glint: [0, 29, 27] }), 150),
        hold(frame({ turn: 1, glint: [1, 29, 27] }), 90),
        hold(frame({ turn: 1 }), 420),
        hold(frame({ eyes: 'shut' }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'o',
    ramps: FUR.orange,
    ear: [
      [2.5, 1.5],
      [1.5, 10],
      [9, 7],
    ],
    inner: [
      [3.4, 4],
      [3.2, 9],
      [6.8, 7.4],
    ],
    drop: stripes(24, 24, [
      [
        [12, 6],
        [12, 9],
      ],
      [
        [9, 7],
        [9.4, 9],
      ],
      [
        [15, 7],
        [14.6, 9],
      ],
    ]),
  });
  h = overlay(h, ['.CCCC.', 'CCCCCc', '.CCcc.'], 9, 17);
  h = finish(iconFace(h, iconEyeIris('H', 'h')), { y0: 7, y1: 20 });
  const small = finish(
    art`
      ...........
      ...wttww...
      ..trlllrw..
      .wrlrRrYrw.
      .tlrylyrYr.
      .tlRyyYrYr.
      .wryRYrYrq.
      ..trYYYrR..
      ...qrrqq...
      ...........
    `,
    { left: null, right: null },
  );
  return overlay(h, small, 13, 14);
})();

export const fichitaIcon = defineSprite({
  id: 'cat_fichita_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
