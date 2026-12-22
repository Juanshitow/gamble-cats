/**
 * Crupier (Especial): gato esmoquin (negro con hocico y pechera blancos), visera verde de
 * crupier, chaleco rojo con botones dorados y una carta en las patitas. "Reparte cartas y ronroneos."
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  outline,
  overlay,
  recolorMask,
  shade,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { catHead, eyeClosed, eyeColored, withFace, HEAD_W } from './parts.ts';

const FUR = { base: 'b', shade: 'b', deep: 'k', light: 'S' };

/** Antifaz blanco del esmoquin: hocico y barbilla. */
const muzzle = art`
  .......####.......
  ......######......
  .....########.....
  ....##########....
  ...############...
  ..##############..
  ..##############..
  ...############...
  .....########.....
  ........##........
`;

/** Visera verde de crupier (de frente): banda que sobresale a los lados de la cabeza. */
const visor = outline(art`
  ......................................
  .....GGGGGGGGGGGGGGGGGGGGGGGGGGGG.....
  ...hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh...
  .hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhg.
  .gggggggggggggggggggggggggggggggggggg.
  ......................................
`);

function head(eyes: Rows): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, muzzle, 9, 14, { b: 'w', S: 'w' });
  h = shade(h, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  h = withFace(h, { eyes });
  return compose(HEAD_W + 2, 26, [
    { rows: h, x: 1, y: 0 },
    { rows: visor, x: 0, y: 5 },
  ]);
}

const eyesOpen = eyeColored('y', 'Y');
const eyesBlink = eyeClosed('b');

// ---- Cuerpo: chaleco rojo, camisa blanca, moño negro, botones dorados ----------------------
// prettier-ignore
const bodyStarts = [
  null, 5, 4, 3, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  2, null,
];

const shirt = art`
  ....####....
  .....##.....
  .....##.....
  .....##.....
  .....##.....
  .....##.....
  .....##.....
`;

const body = (() => {
  let b = symmetric(halfShape(13, bodyStarts, 'r'));
  b = recolorMask(b, shirt, 7, 1, { r: 'w' });
  b = shade(b, { side: 'right', depth: 2, from: 'r', to: 'R' });
  b = shade(b, { side: 'left', depth: 1, from: 'r', to: 't' });
  b = shade(b, { side: 'bottom', depth: 1, from: 'r', to: 'R' });
  // Moño negro y botones dorados.
  b = overlay(
    b,
    art`
      kk..kk
      kkkkkk
      kk..kk
    `,
    10,
    1,
  );
  for (const y of [5, 8, 11]) b = overlay(b, art`y`, 11, y);
  return outline(b);
})();

// ---- Carta (diamantes) y patitas que la sostienen ------------------------------------------
const card = art`
  .kkkkkkkk.
  kwwwwwwwqk
  ktwwwwwwqk
  kwwwwwwwqk
  kwwwttwwqk
  kwwttttwqk
  kwwttttwqk
  kwwwttwwqk
  kwwwwwwwqk
  kwwwwwwtqk
  kqqqqqqqqk
  .kkkkkkkk.
`;

const paw = outline(art`
  .......
  ..bb...
  .bbbb..
  .bwwb..
  ..ww...
  .......
`);

// ---- Cola negra, detrás del cuerpo --------------------------------------------------------
const tail = outline(art`
  ..........
  ......bb..
  .....bbbb.
  .....bbb..
  ......bb..
  ......bb..
  ......bb..
  .....bbb..
  ....bbb...
  .bbbbbb...
  bbbbbb....
  bbbb......
  ..........
`);

function frame(eyes: Rows, headDy = 0, tailDx = 0): Rows {
  return compose(48, 48, [
    { rows: tail, x: 33 + tailDx, y: 31 },
    { rows: body, x: 11, y: 29 },
    { rows: card, x: 19, y: 33 },
    { rows: paw, x: 15, y: 37 },
    { rows: paw, x: 28, y: 37 },
    { rows: head(eyes), x: 5, y: 4 + headDy },
  ]);
}

export const crupier = defineSprite({
  id: 'cat_crupier',
  group: 'gatos',
  size: [48, 48],
  animations: {
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyesOpen), 800),
        hold(frame(eyesOpen, 1), 600),
        hold(frame(eyesOpen, 0, 1), 800),
        hold(frame(eyesBlink), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza con visera -------------------------------------------
// prettier-ignore
const iconStarts = [
  null, null, null, null, 6, 4, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1,
  1, 2, 3, 5, null,
];
const iconRows = (() => {
  let h = symmetric(halfShape(12, iconStarts, 'b'));
  h = overlay(
    h,
    symmetric(art`
      ............
      ..b.........
      ..bb........
      .bpbb.......
      .bbbbb......
    `),
    0,
    0,
  );
  h = recolorMask(
    h,
    art`
      ..####..
      .######.
      ########
      .######.
      ...##...
    `,
    8,
    14,
    { b: 'w' },
  );
  const eye = art`
    wy
    yk
    YY
  `;
  h = overlay(h, eye, 6, 11);
  h = overlay(h, eye, 16, 11);
  h = overlay(h, art`pp`, 11, 15);
  h = overlay(
    h,
    art`
      k..k
      .kk.
    `,
    10,
    16,
  );
  h = outline(h);
  const iconVisor = outline(art`
    ........................
    ...GGGGGGGGGGGGGGGGGG...
    .hhhhhhhhhhhhhhhhhhhhhh.
    .gggggggggggggggggggggg.
    ........................
  `);
  return compose(24, 24, [
    { rows: h, x: 0, y: 1 },
    { rows: iconVisor, x: 0, y: 5 },
  ]);
})();

export const crupierIcon = defineSprite({
  id: 'cat_crupier_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});

/** Las piezas del Crupier, para su versión de mesa del Blackjack (art/sprites/blackjackDealer.ts). */
export const CRUPIER_PARTS = { fur: FUR, muzzle, visor, body, tail, eyes: eyesOpen } as const;
