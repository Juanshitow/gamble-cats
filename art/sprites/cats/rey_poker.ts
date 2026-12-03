/**
 * Rey del Póker (Legendario): gato plateado de ojos verdes con corona dorada con gemas, capa de
 * terciopelo con cuello de armiño y un cetro rematado con una ficha de póker.
 * "Nunca ha perdido. Nadie se atreve a ganarle."
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  outline,
  overlay,
  recolor,
  recolorMask,
  shade,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { catHead, eyeClosed, eyeColored, withFace } from './parts.ts';

const FUR = { base: 'q', shade: 's', deep: 'S', light: 'w' };

// ---- Corona -----------------------------------------------------------------------------------
const crown = outline(art`
  ..................
  ..l......ll.....l.
  ..yy.....yy....yY.
  ..yyy...yyyy..yyY.
  ..yyyyyyyyyyyyyyY.
  ..yttyyyhhyyyttYY.
  ..yyyyyyyyyyyyyYY.
  ..YYYYYYYYYYYYYYU.
  ..................
`);

/** Destello en una punta de la corona (frame especial del idle). */
const sparkle = art`
  .w.
  wlw
  .w.
`;

// ---- Cabeza ----------------------------------------------------------------------------------
function head(eyes: Rows): Rows {
  return withFace(catHead(FUR), { eyes });
}

const eyesOpen = eyeColored('h', 'g');
const eyesBlink = eyeClosed('q');

// ---- Capa de terciopelo con cuello de armiño --------------------------------------------------
// prettier-ignore
const capeStarts = [
  null, 8, 7, 6, 5, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1,
  1, null,
];

const capeOpening = art`
  ...######...
  ...######...
  ....####....
  ....####....
  ....####....
  ....####....
  ...######...
  ...######...
  ...######...
  ...######...
  ...######...
`;

const ermineSpots = art`
  ......#.......#.......#......
  ..#.......#.......#.......#..
`;

const cape = (() => {
  let c = symmetric(halfShape(17, capeStarts, 'r'));
  // Armiño: las 4 filas de arriba, crema con motitas negras.
  c = recolor(c, { r: 'C' }, { x: 0, y: 0, w: 34, h: 5 });
  c = recolorMask(c, ermineSpots, 2, 2, { C: 'b' });
  // Abertura de la capa: se ve la pancita plateada.
  c = recolorMask(c, capeOpening, 11, 5, { r: 'q' });
  c = shade(c, { side: 'right', depth: 3, from: 'r', to: 'R' });
  c = shade(c, { side: 'left', depth: 1, from: 'r', to: 't' });
  c = shade(c, { side: 'bottom', depth: 1, from: 'r', to: 'R' });
  c = shade(c, { side: 'right', depth: 2, from: 'C', to: 'q' });
  // Pliegues verticales.
  for (const x of [8, 25]) {
    for (let y = 8; y < 16; y++) c = overlay(c, art`R`, x, y);
  }
  return outline(c);
})();

// ---- Cetro con ficha de póker ------------------------------------------------------------------
const chip = art`
  ..kkkkk..
  .krrwrrk.
  krrrrrrRk
  krryyyrRk
  kwryRyrwk
  krryyyRRk
  krrrrrRRk
  .krRwRRk.
  ..kkkkk..
`;

const rod = outline(art`
  ....
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .yY.
  .YU.
  ....
`);

const paw = outline(art`
  ......
  .qqqq.
  qqqqss
  .qqss.
  ......
`);

function frame(eyes: Rows, headDy = 0, glint = false): Rows {
  let f = compose(48, 48, [
    { rows: cape, x: 7, y: 28 },
    { rows: head(eyes), x: 6, y: 5 + headDy },
    { rows: crown, x: 14, y: 2 + headDy },
    { rows: rod, x: 2, y: 25 },
    { rows: chip, x: 0, y: 17 },
    { rows: paw, x: 1, y: 32 },
  ]);
  if (glint) f = overlay(f, sparkle, 15, 1);
  return f;
}

export const reyPoker = defineSprite({
  id: 'cat_rey_poker',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyesOpen), 800),
        hold(frame(eyesOpen, 1), 600),
        hold(frame(eyesOpen, 0, true), 300),
        hold(frame(eyesOpen), 500),
        hold(frame(eyesBlink), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza plateada con corona -------------------------------------
// prettier-ignore
const iconStarts = [
  null, null, null, null, null, null, 6, 4, 3, 2, 2, 1, 1, 1, 1, 1,
  1, 1, 2, 3, 5, null,
];
const iconRows = (() => {
  let h = symmetric(halfShape(12, iconStarts, 'q'));
  h = overlay(
    h,
    symmetric(art`
      ............
      ............
      ..q.........
      ..qq........
      .qpqq.......
      .qqqqq......
    `),
    0,
    1,
  );
  h = shade(h, { side: 'right', depth: 1, from: 'q', to: 's' });
  const eye = art`
    wh
    hk
    gg
  `;
  h = overlay(h, eye, 6, 12);
  h = overlay(h, eye, 16, 12);
  h = overlay(h, art`pp`, 11, 16);
  h = overlay(
    h,
    art`
      k..k
      .kk.
    `,
    10,
    17,
  );
  const iconCrown = outline(art`
    ..........
    .l..ll..l.
    .yy.yy.yY.
    .yyyyyyyY.
    .ytyhhytY.
    .YYYYYYYU.
    ..........
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 2 },
    { rows: iconCrown, x: 7, y: 2 },
  ]);
})();

export const reyPokerIcon = defineSprite({
  id: 'cat_rey_poker_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
