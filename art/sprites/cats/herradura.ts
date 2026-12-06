/**
 * Herradura (Especial): gato siamés (crema con cara, orejas, patas y cola oscuras) de ojos cian
 * que levanta una herradura dorada con las puntas hacia arriba, para que no se le caiga la suerte.
 * "Nadie sabe de dónde la sacó. Ni el caballo."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  mirror,
  outline,
  overlay,
  recolor,
  recolorMask,
  type Rows,
} from '../dsl.ts';
import {
  catBody,
  catHead,
  catPaw,
  catTail,
  eyeClosed,
  eyeColored,
  iconEyeColored,
  iconHead,
  withFace,
} from './parts.ts';

const FUR = { base: 'c', shade: 'o', deep: 'O', light: 'C' };
/** Las "puntas" del siamés: marrón muy oscuro con un tono intermedio en el borde. */
const POINT = { base: 'b', shade: 'b', deep: 'k', light: 'S' };
const LEGEND = { Q: 'rare_special' } as const;

/** Antifaz del siamés: borde intermedio y centro oscuro, alrededor de nariz y ojos. */
const maskOuter = ellipse(36, 26, 17.5, 18, 10, 7.5, '#');
const maskInner = ellipse(36, 26, 17.5, 18.5, 7.5, 5.5, '#');

function head(eyes: Rows): Rows {
  let h = catHead(FUR);
  // Orejas oscuras (solo las orejas: la frente sigue crema).
  for (const x of [0, 24])
    h = recolor(h, { c: 'b', o: 'b', O: 'k', C: 'S' }, { x, y: 0, w: 12, h: 7 });
  h = recolorMask(h, maskOuter, 0, 0, { c: 'S', o: 'S', C: 'S' });
  h = recolorMask(h, maskInner, 0, 0, { S: 'b' });
  return withFace(h, { eyes, blush: false });
}

const eyesOpen = eyeColored('Q', '3');

// ---- La herradura (14×13): U dorada con agujeros de los clavos --------------------------------
function horseshoe(glint: boolean): Rows {
  let s = art`
    .yy........yy.
    yyyY......yyyY
    yUyY......yUyY
    yyyY......yyyY
    yUyY......yUyY
    yyyY......yyyY
    yyyyY....yyyyY
    lyUyyY..yyUyyY
    .lyyyyyyyyyyY.
    ..lyyUyyUyyY..
    ...YYYYYYYY...
  `;
  s = outline(['.'.repeat(16), ...s.map((r) => `.${r}.`), '.'.repeat(16)]);
  if (glint) {
    s = overlay(
      s,
      art`
        .w.
        wlw
        .w.
      `,
      1,
      0,
    );
  }
  return s;
}

function frame(eyes: Rows, headDy = 0, raise = 0, glint = false, tailDx = 0): Rows {
  const paw = catPaw('b', 'k');
  return compose(48, 48, [
    { rows: catTail(POINT), x: 33 + tailDx, y: 31 },
    { rows: catBody(FUR, 'C'), x: 11, y: 29 },
    { rows: horseshoe(glint), x: 16, y: 31 - raise },
    { rows: paw, x: 13, y: 38 - raise },
    { rows: mirror(paw), x: 29, y: 38 - raise },
    { rows: head(eyes), x: 6, y: 3 + headDy },
  ]);
}

export const herradura = defineSprite({
  id: 'cat_herradura',
  group: 'gatos',
  size: [48, 48],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Levanta la herradura con orgullo y le saca brillo.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyesOpen), 700),
        hold(frame(eyesOpen, 1, 1), 500),
        hold(frame(eyesOpen, 0, 1, true), 300),
        hold(frame(eyesOpen, 0, 0, false, 1), 700),
        hold(frame(eyeClosed('S')), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza siamesa con la herradura -------------------------------
const iconRows = (() => {
  let h = iconHead(FUR, iconEyeColored('Q', '3'));
  h = recolor(h, { c: 'b', o: 'b' }, { x: 0, y: 0, w: 24, h: 8 });
  h = recolorMask(h, ellipse(24, 22, 12, 15, 6, 4.5, '#'), 0, 0, { c: 'S', o: 'S' });
  h = recolorMask(h, ellipse(24, 22, 12, 16, 3.5, 2.6, '#'), 0, 0, { S: 'b' });
  const shoe = outline(art`
    ........
    .yY..yY.
    .yY..yY.
    .yyYyyY.
    ..yyyY..
    ........
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 1 },
    { rows: shoe, x: 16, y: 17 },
  ]);
})();

export const herraduraIcon = defineSprite({
  id: 'cat_herradura_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
