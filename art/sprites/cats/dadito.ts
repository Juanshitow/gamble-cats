/**
 * Dadito (Poco común): gato blanco con el cuerpo cuadrado como un dado y seis manchas negras
 * (le salió un 6), una mancha en la frente y las puntas de las orejas negras.
 * "Hoy le salió un 6. Mañana, quién sabe."
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  mirror,
  outline,
  overlay,
  recolor,
  recolorMask,
  shade,
  symmetric,
  type Rows,
} from '../dsl.ts';
import {
  catHead,
  catPaw,
  catTail,
  eyeClosed,
  eyeDark,
  HEAD_W,
  iconEyeDark,
  iconHead,
  withFace,
} from './parts.ts';

const FUR = { base: 'w', shade: 'q', deep: 's' };

const forehead = art`
  .##.
  ####
  ####
  .##.
`;

/** Puntas de las orejas (mismas posiciones que las orejas de `catHead`). */
const earTips = [
  '.'.repeat(HEAD_W),
  `....#${'.'.repeat(26)}#....`,
  `....##${'.'.repeat(24)}##....`,
];

function head(eyes: Rows): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, forehead, 16, 6, { w: 'b', q: 'b' });
  h = recolorMask(h, earTips, 0, 0, { w: 'b', q: 'b', s: 'b' });
  return withFace(h, { eyes });
}

const eyesBlink = eyeClosed('w');

// ---- Cuerpo-dado: cuadrado de esquinas redondeadas con 6 puntos --------------------------------
// prettier-ignore
const dieStarts = [null, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, null];
const pip = art`
  bb
  bb
`;

const die = (() => {
  let d = symmetric(halfShape(13, dieStarts, 'w'));
  d = shade(d, { side: 'right', depth: 2, from: 'w', to: 'q' });
  d = shade(d, { side: 'bottom', depth: 2, from: 'w', to: 'q' });
  // El "6": dos columnas de tres, por debajo del mentón.
  for (const y of [4, 8, 12]) {
    d = overlay(d, pip, 7, y);
    d = overlay(d, pip, 17, y);
  }
  return outline(d);
})();

function frame(eyes: Rows, headDy = 0, tailDx = 0): Rows {
  const paw = catPaw('w', 'q');
  return compose(48, 48, [
    { rows: catTail(FUR, 'b'), x: 33 + tailDx, y: 30 },
    { rows: die, x: 11, y: 29 },
    { rows: paw, x: 8, y: 41 },
    { rows: mirror(paw), x: 34, y: 41 },
    { rows: head(eyes), x: 6, y: 5 + headDy },
  ]);
}

export const dadito = defineSprite({
  id: 'cat_dadito',
  group: 'gatos',
  size: [48, 48],
  animations: {
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyeDark), 800),
        hold(frame(eyeDark, 1), 600),
        hold(frame(eyeDark, 0, 1), 800),
        hold(frame(eyesBlink), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza blanca con su mancha y un dadito ------------------------
const iconRows = (() => {
  let h = iconHead(FUR, iconEyeDark);
  h = overlay(
    h,
    art`
      .bb.
      bbbb
      .bb.
    `,
    10,
    7,
  );
  h = recolor(h, { w: 'b' }, { x: 2, y: 3, w: 2, h: 2 });
  h = recolor(h, { w: 'b', q: 'b' }, { x: 20, y: 3, w: 2, h: 2 });
  const smallDie = outline(art`
    .......
    .wwwww.
    .wbwbq.
    .wwwwq.
    .wbwbq.
    .wqqqq.
    .......
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 1 },
    { rows: smallDie, x: 17, y: 17 },
  ]);
})();

export const daditoIcon = defineSprite({
  id: 'cat_dadito_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
