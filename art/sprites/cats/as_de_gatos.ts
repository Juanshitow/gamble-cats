/**
 * As de Gatos (Épico): un gato naranja que se sale de su propia carta, con una pica en la frente y el
 * resto de la mano asomando detrás. Saca la patita por el costado, saluda y guiña un ojo. "Siempre gana la
 * mano. Tiene cuatro."
 */
import {
  art,
  blank,
  compose,
  defineSprite,
  flipV,
  hold,
  overlay,
  recolor,
  type Layer,
  type Rows,
} from '../dsl.ts';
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
  litHead,
  litIcon,
  muzzle,
  pair,
  pawFront,
  poly,
  stripes,
  tube,
  type Pt,
} from './deco.ts';

const SIZE = 48;

// ---- Cartas -----------------------------------------------------------------------------------------------------------
const LETTER = art`
  .#.
  #.#
  ###
  #.#
`;
const HEART = art`
  #.#
  ###
  .#.
`;
const SPADE = art`
  .#.
  ###
  ###
  .#.
`;
const ink = (rows: Rows, ch: string): Rows => recolor(rows, { '#': ch });

/** Carta de atrás, girada alrededor de un punto debajo de la mano. */
function backCard(degrees: number, letter: string): Rows {
  const a = (degrees * Math.PI) / 180;
  const at = (x: number, y: number): Pt => [
    24 + x * Math.cos(a) - y * Math.sin(a),
    56 + x * Math.sin(a) + y * Math.cos(a),
  ];
  let c = poly(SIZE, SIZE, [at(-16, -50), at(16, -50), at(16, -12), at(-16, -12)], 'q');
  // Un marquito dorado por dentro.
  const rim = poly(SIZE, SIZE, [at(-14, -48), at(14, -48), at(14, -14), at(-14, -14)], 'Y');
  const paper = poly(SIZE, SIZE, [at(-13, -47), at(13, -47), at(13, -15), at(-13, -15)], 'q');
  c = overlay(overlay(c, rim), paper);
  const [px, py] = degrees < 0 ? at(-12, -46) : at(12, -46);
  c = overlay(c, ink(SPADE, letter), Math.round(px) - 1, Math.round(py));
  return finish(c, {
    left: degrees < 0 ? 'i' : null,
    right: degrees > 0 ? 'm' : null,
    y0: 4,
    y1: 44,
  });
}

const CARD = { x: 7, y: 2, w: 34, h: 45 } as const;
const WINDOW = { x: 5, y: 5, w: 24, h: 35 } as const;
const card = (() => {
  // Rayos déco violetas detrás del gato.
  let c: Rows = Array.from({ length: CARD.h }, (_, y) => {
    let row = '';
    for (let x = 0; x < CARD.w; x++) {
      const corner = Math.min(x, CARD.w - 1 - x) + Math.min(y, CARD.h - 1 - y) < 1;
      const inX = x - WINDOW.x;
      const inY = y - WINDOW.y;
      if (corner) row += '.';
      else if (inX < 0 || inY < 0 || inX >= WINDOW.w || inY >= WINDOW.h)
        row += x > CARD.w - 3 || y > CARD.h - 3 ? 'q' : 'w';
      else if (inX === 0 || inY === 0) row += 'y';
      else if (inX === WINDOW.w - 1 || inY === WINDOW.h - 1) row += 'Y';
      else {
        const a = Math.atan2(y - 26, x + 0.5 - CARD.w / 2) / Math.PI;
        row += Math.floor((a + 1) * 9) % 2 === 0 ? 'E' : 'Z';
      }
    }
    return row;
  });
  c = overlay(c, ink(LETTER, 't'), 1, 2);
  c = overlay(c, ink(HEART, 't'), 1, 7);
  c = overlay(c, ink(flipV(LETTER), 't'), CARD.w - 4, CARD.h - 6);
  c = overlay(c, ink(flipV(HEART), 't'), CARD.w - 4, CARD.h - 10);
  return finish(overlay(blank(CARD.w + 2, CARD.h + 2), c, 1, 1), { y0: 3, y1: 44 });
})();

// ---- Cabeza (36×27): más ancha que la ventana, por eso parece salirse ------------------------------------------------------
const headBase = overlay(
  overlay(
    litHead({
      ch: 'o',
      ramps: FUR.orange,
      half: 18,
      h: 27,
      inset: 2,
      top: 6,
      bottom: 25,
      nBottom: 2.5,
      ear: [
        [3.4, 0.5],
        [2.6, 12],
        [13, 8],
      ],
      inner: [
        [4.8, 4.2],
        [4.8, 10.4],
        [10, 8.2],
      ],
      tufts: [
        [
          [4, 15],
          [0.6, 20],
          [5.6, 22],
        ],
      ],
      drop: stripes(36, 27, [
        [
          [2, 16],
          [5, 16.5],
        ],
        [
          [2, 19.5],
          [5, 19.5],
        ],
        [
          [34, 16],
          [31, 16.5],
        ],
        [
          [34, 19.5],
          [31, 19.5],
        ],
      ]),
    }),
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
  ),
  // Una pica en la frente.
  art`
    ...K...
    ..KKK..
    .KKKKK.
    KKKKKKK
    KKKKKKK
    .K.K.K.
    ..KKK..
  `,
  15,
  6,
);
const EYES = { open: eyeIris('y', 'U'), shut: eyeSleepy, happy: eyeHappy } as const;

function head(left: keyof typeof EYES, right: keyof typeof EYES = left): Rows {
  let h = pair(headBase, EYES[left], 6, 12, EYES[right]);
  h = overlay(h, muzzle, 14, 19);
  h = pair(h, cheek, 6, 20);
  return finish(h, { y0: 7, y1: 24 });
}

// ---- Patitas -----------------------------------------------------------------------------------------------------------------
const paw = pawFront('o', 'O');
/** Brazo que sale por el costado de la carta. `reach` 0..1; `wave`: hacia dónde se inclina la mano. */
function arm(reach: number, wave: number): Rows {
  const x = 38 + reach * 4;
  const y = 36 - reach * 10;
  const a = tube(
    SIZE,
    SIZE,
    [
      [33, 40, 2.8],
      [38 + reach * 2, 38 - reach * 2, 2.8],
      [x + wave * 0.4, y + 3, 2.9],
      [x + wave, y, 3.4],
    ],
    'o',
  ).map((row, j) =>
    [...row].map((c, i) => (c === '.' ? c : j < y + 1.5 ? 'C' : i > x + 1 ? 'O' : c)).join(''),
  );
  return finish(overlay(a, ['p.p', '.p.', 'ppp'], Math.round(x + wave) - 2, Math.round(y) - 2), {
    left: null,
    y0: 20,
    y1: 40,
  });
}

interface Pose {
  dy?: number;
  left?: keyof typeof EYES;
  right?: keyof typeof EYES;
  arm?: readonly [reach: number, wave: number];
  glint?: keyof typeof GLINT;
}

function frame({ dy = 0, left = 'open', right = left, arm: a, glint }: Pose): Rows {
  const layers: Layer[] = [
    { rows: backCard(-9, 'k'), x: 0, y: 0 },
    { rows: backCard(9, 'k'), x: 0, y: 0 },
    { rows: card, x: CARD.x - 1, y: CARD.y - 1 },
    { rows: head(left, right), x: 6, y: 13 + dy },
    { rows: paw, x: 13, y: 38 },
    ...(a ? [{ rows: arm(...a), x: 0, y: 0 }] : [{ rows: paw, x: 26, y: 38 }]),
  ];
  if (glint) layers.push({ rows: GLINT[glint], x: 33, y: 17 + dy });
  return compose(SIZE, SIZE, layers);
}

export const asDeGatos = defineSprite({
  id: 'cat_as_de_gatos',
  group: 'gatos',
  size: [SIZE, SIZE],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Saca la patita de la carta, saluda, guiña con un destello y la vuelve a guardar.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 520),
        hold(frame({ dy: 1 }), 400),
        hold(frame({ dy: 1, arm: [0.2, 0] }), 100),
        hold(frame({ arm: [0.7, 0] }), 90),
        hold(frame({ arm: [1, 1] }), 150),
        hold(frame({ arm: [1, -1] }), 150),
        hold(frame({ arm: [1, 1], right: 'happy', glint: 'small' }), 100),
        hold(frame({ arm: [1, 0], right: 'happy', glint: 'big' }), 200),
        hold(frame({ arm: [1, -1], right: 'happy' }), 260),
        hold(frame({ arm: [0.4, 0], dy: 1 }), 100),
        hold(frame({ left: 'shut' }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) --------------------------------------------------------------------------
const iconRows = (() => {
  let c: Rows = Array.from({ length: 24 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 24; x++) {
      const inside = x >= 3 && x <= 20 && y >= 1 && y <= 22;
      const corner = (x === 3 || x === 20) && (y === 1 || y === 22);
      row += inside && !corner ? (x > 18 || y > 21 ? 'q' : 'w') : '.';
    }
    return row;
  });
  c = overlay(c, ink(HEART, 't'), 4, 2);
  c = overlay(c, ink(flipV(HEART), 't'), 17, 19);
  c = finish(c, { y0: 2, y1: 21 });
  let h = litIcon({
    ch: 'o',
    ramps: FUR.orange,
    inset: 2,
    top: 8,
    bottom: 20,
    ear: [
      [2.8, 3.5],
      [2.4, 11],
      [9, 8.4],
    ],
    inner: [
      [3.8, 6],
      [3.8, 9.8],
      [7, 8.8],
    ],
  });
  h = overlay(h, ['.CCCC.', 'CCCCCc', '.CCcc.'], 9, 16);
  h = overlay(h, ['.K.', 'KKK', 'KKK'], 10, 8);
  h = pair(h, iconEyeIris('y', 'U'), 5, 12, ['....', '.kk.', 'k..k', '....']);
  h = overlay(h, ['.pp.', 'K..K', '.KK.'], 10, 15);
  return overlay(c, finish(h, { y0: 8, y1: 19 }), 0, 1);
})();

export const asDeGatosIcon = defineSprite({
  id: 'cat_as_de_gatos_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
