/**
 * Calcetines (Común): gato negro, flaco y elegante, con calcetines blancos de rayas rojas. Levanta una
 * patita, el calcetín se le cae y se lo acomoda de un tirón. "Nunca pierde un calcetín. Los tiene
 * puestos."
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  mirror,
  overlay,
  recolor,
  stroke,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  cheek,
  eyeIris,
  eyeSleepy,
  finish,
  iconEyeIris,
  iconFace,
  litHead,
  litIcon,
  pair,
} from './deco.ts';

const RIM = { left: 'N', right: 'm' } as const;

// ---- Cabeza (34×27): orejas altas y cachetes en punta ------------------------------------------------
const headBase = litHead({
  ch: 'b',
  ramps: FUR.black,
  half: 17,
  h: 27,
  inset: 2,
  top: 7,
  bottom: 25,
  ear: [
    [4, 0],
    [2.5, 13],
    [13.5, 9],
  ],
  inner: [
    [5, 4],
    [5, 11],
    [10, 9],
  ],
  tufts: [
    [
      [4, 16],
      [0.6, 21],
      [6, 23],
    ],
  ],
});
const mouth = art`
  .PppP.
  ..PP..
  n.nn.n
  .n..n.
`;
const EYE = eyeIris('y', 'Y');
const SHUT = recolor(eyeSleepy, { k: 'n' });

function head(shut: boolean): Rows {
  let h = pair(headBase, shut ? SHUT : EYE, 6, 12);
  h = overlay(h, mouth, 14, 19);
  h = pair(h, recolor(cheek, { p: 'P' }), 5, 20);
  return finish(h, { ...RIM, y0: 3, y1: 24 });
}

// ---- Cuerpo sentado, cola y patas ---------------------------------------------------------------------
const body = finish(
  volume(
    overlay(
      symmetric(
        halfShape(
          16,
          // prettier-ignore
          [null, 11, 9, 8, 8, 7, 7, 6, 6, 5, 4, 3, 3, 2, 2, 2, 2, 2, 3, 4, null],
          'b',
        ),
      ),
      ['bb'],
      15,
      1,
    ),
    { cx: 15, cy: 10, rx: 16, ry: 12 },
    FUR.black,
  ),
  { ...RIM, y0: 4, y1: 19 },
);

const tail = (sway: number): Rows => {
  const t = stroke(
    16,
    28,
    [
      [2, 25],
      [8, 24.5],
      [11, 20],
      [9.5, 14],
      [10 + sway * 0.6, 8],
      [7.5 + sway, 4],
    ],
    2,
    'b',
  );
  return finish(
    t.map((row, y) => (y < 8 ? row.replaceAll('b', 'w') : row)),
    { left: null, right: 'm', y0: 8, y1: 24 },
  );
};

/** Pata delantera con su calcetín: puño a rayas, talón gris y deditos. */
const leg = finish(
  art`
    .........
    ...nbbb..
    ...nbbb..
    ...nbbB..
    ...nbbB..
    ...nbbB..
    ...nbbB..
    ..wwwwqq.
    ..ttrrrR.
    ..wwwwqq.
    ..ttrrrR.
    ..wwwwqs.
    ..wwwwqs.
    .wwwwwwqs
    .wKwwKwqs
    ..KwwKqq.
    .........
  `,
  { left: null, right: null },
);
const backPaw = finish(
  art`
    ..........
    ...rwwww..
    ..trwwwwq.
    .twrwwKwwq
    ..wrqqKqq.
    ..........
  `,
  { left: null, right: null },
);

/** Pata en alto. `sag`: cuánto se le escurrió el calcetín (se ve el pelo entre los deditos y el puño). */
const legUp = (sag: number): Rows => {
  const cuff = 9 + sag;
  let a = art`
    ...........
    ...www.....
    ..wwpww....
    .wpwwwpq...
    .wwpppwq...
    .wwpppqq...
    ..wwwqq....
    ..wwwwq....
    ..wwwwq....
    ..nbbbb....
    ..nbbbbb...
    ...nbbbbb..
    ...nbbbbbb.
    ....nbbbbb.
    .....BBBB..
    ...........
  `;
  // Arrugas si está caído; estirado, queda liso.
  a = overlay(a, sag > 0 ? ['.qwqws', '.wwwqq', '.qwqws'] : ['.wwwwq', '.wwwwq'], 1, 7);
  a = overlay(a, ['.wwwwqq', '.ttrrrR', '.wwwwqq', '.ttrrrR'], 1, cuff - (sag > 0 ? 0 : 1));
  return finish(a, { left: 'N', right: null, y0: 1, y1: 13 });
};

interface Pose {
  dy?: number;
  shut?: boolean;
  sway?: number;
  /** Pata levantada: desplazamiento y calcetín caído. */
  up?: { x: number; y: number; sag: number };
}

function frame({ dy = 0, shut = false, sway = 0, up }: Pose): Rows {
  return compose(48, 48, [
    { rows: tail(sway), x: 32, y: 17 },
    { rows: body, x: 8, y: 26 },
    { rows: mirror(backPaw), x: 6, y: 41 },
    { rows: backPaw, x: 32, y: 41 },
    ...(up ? [] : [{ rows: leg, x: 15, y: 31 }]),
    { rows: leg, x: 24, y: 31 },
    { rows: head(shut), x: 7, y: 2 + dy },
    ...(up ? [{ rows: legUp(up.sag), x: 7 + up.x, y: 24 + up.y }] : []),
  ]);
}

export const calcetines = defineSprite({
  id: 'cat_calcetines',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  animations: {
    // Levanta la patita, el calcetín se escurre, la sacude, se lo sube de un tirón y la baja.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 520),
        hold(frame({ dy: 1, sway: 1 }), 400),
        hold(frame({ sway: 2 }), 360),
        hold(frame({ sway: 1, up: { x: 0, y: 3, sag: 0 } }), 110),
        hold(frame({ up: { x: 0, y: 0, sag: 0 } }), 260),
        hold(frame({ up: { x: 0, y: 0, sag: 2 } }), 260),
        hold(frame({ sway: -1, up: { x: -1, y: 0, sag: 2 } }), 110),
        hold(frame({ sway: -1, up: { x: 1, y: 0, sag: 2 } }), 110),
        hold(frame({ sway: -1, up: { x: 0, y: -1, sag: 0 } }), 420),
        hold(frame({ up: { x: 0, y: 3, sag: 0 } }), 110),
        hold(frame({ shut: true }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'b',
    ramps: FUR.black,
    inset: 2,
    top: 7,
    ear: [
      [3, 1],
      [2, 11],
      [9.5, 8],
    ],
    inner: [
      [4, 4.5],
      [4, 9],
      [7, 8],
    ],
    tufts: [
      [
        [3, 13],
        [0.8, 18],
        [5, 19],
      ],
    ],
  });
  h = iconFace(h, iconEyeIris('y', 'Y'));
  h = recolor(h, { K: 'n' });
  h = finish(h, { ...RIM, y0: 4, y1: 20 });
  const sock = finish(
    art`
      ........
      ..www...
      .wpwpq..
      .wwpwq..
      .wwwqq..
      .ttrrR..
      .wwwqq..
      .ttrrR..
      ........
    `,
    { left: null, right: null },
  );
  return overlay(h, sock, 16, 15);
})();

export const calcetinesIcon = defineSprite({
  id: 'cat_calcetines_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
