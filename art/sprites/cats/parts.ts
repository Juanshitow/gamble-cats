/**
 * Piezas compartidas de los gatos de 48×48: cabeza chibi, ojos, nariz y bocas.
 * Un gato nuevo puede armarse con `catHead` + su propio cuerpo y accesorios.
 */
import {
  art,
  halfShape,
  outline,
  overlay,
  recolor,
  recolorMask,
  shade,
  symmetric,
  type Rows,
} from '../dsl.ts';

/** Caracteres del pelaje: base, sombra y sombra profunda (y luz opcional arriba). */
export interface Fur {
  base: string;
  shade: string;
  deep: string;
  light?: string;
}

/** Cabeza: 36×26 con margen. Contenido 34 de ancho; el centro cae entre las columnas 17 y 18. */
export const HEAD_W = 36;
export const HEAD_H = 26;

// prettier-ignore
const headStarts = [
  null, null, null, null, 10, 6, 4, 3, 2, 2, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 2, 3, 4, 6, 9, null,
];

const leftEar = art`
  ..................
  ....c.............
  ....cc............
  ...ccccc..........
  ...ccccccc........
  ...ccc............
  ...c..............
`;

const innerEar = art`
  pp..
  pppp
  .pp.
`;

/** Cabeza sin cara, con orejas, sombra a la derecha/abajo y luz arriba. */
export function catHead(fur: Fur): Rows {
  let h = overlay(overlay(halfShape(HEAD_W / 2, headStarts, 'c'), leftEar), innerEar, 4, 3);
  h = symmetric(h);
  h = recolor(h, { c: fur.base });
  h = shade(h, { side: 'right', depth: 2, from: fur.base, to: fur.shade });
  h = shade(h, { side: 'right', depth: 1, from: fur.shade, to: fur.deep });
  h = shade(h, { side: 'bottom', depth: 2, from: fur.base, to: fur.shade });
  if (fur.light) h = shade(h, { side: 'top', depth: 1, from: fur.base, to: fur.light });
  return h;
}

/** Posición de los ojos (6×7) dentro de la cabeza. */
export const EYES = { left: { x: 7, y: 12 }, right: { x: 23, y: 12 } } as const;

export const eyeDark = art`
  .kkkk.
  kwwkkk
  kwwkkk
  kkkkkk
  kkkkkk
  kk33wk
  .kkkk.
`;

/** Ojo con iris de color (`i` = iris, `I` = iris en sombra); se recolorea para cada gato. */
const eyeIris = art`
  .kkkk.
  kwiiik
  kikkik
  kikkik
  kikkIk
  kIIIIk
  .kkkk.
`;

export function eyeColored(iris: string, irisShade: string): Rows {
  return recolor(eyeIris, { i: iris, I: irisShade });
}

/** Ojo cerrado (parpadeo); `f` = carácter del pelaje alrededor. */
export function eyeClosed(f: string): Rows {
  return recolor(
    art`
      ffffff
      ffffff
      ffffff
      ffffff
      kffffk
      .kkkk.
      ffffff
    `,
    { f },
  );
}

export const nose = art`
  pppp
  .pp.
`;

export const mouth = art`
  k.kk.k
  .k..k.
`;

export const blush = art`
  ppp
`;

export interface FaceOptions {
  eyes: Rows;
  /** Carácter del pelaje alrededor de la boca (para la nariz no hace falta). */
  blush?: boolean;
}

/** Pone ojos, nariz, boca y mejillas en una cabeza de `catHead`, y le pone contorno. */
export function withFace(head: Rows, { eyes, blush: showBlush = true }: FaceOptions): Rows {
  let h = head;
  h = overlay(h, eyes, EYES.left.x, EYES.left.y);
  h = overlay(h, eyes, EYES.right.x, EYES.right.y);
  h = overlay(h, nose, 16, 18);
  h = overlay(h, mouth, 15, 20);
  if (showBlush) {
    h = overlay(h, blush, 5, 20);
    h = overlay(h, blush, 28, 20);
  }
  return outline(h);
}

// ---- Cuerpo sentado, patitas y cola -----------------------------------------------------------

/** Ancho del cuerpo sentado (va debajo de la cabeza, que le tapa la parte de arriba). */
export const BODY_W = 26;

// prettier-ignore
const bodyStarts = [
  null, 5, 4, 3, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, null,
];

/** Pancita (12×9), centrada en el cuerpo. */
const bellyMask = art`
  ...######...
  ..########..
  .##########.
  .##########.
  .##########.
  .##########.
  .##########.
  ..########..
  ...######...
`;

/** Cuerpo sentado de frente (26×18 con contorno). `belly`: carácter de la pancita, si es de otro color. */
export function catBody(fur: Fur, belly?: string): Rows {
  let b = symmetric(halfShape(BODY_W / 2, bodyStarts, fur.base));
  if (belly) b = recolorMask(b, bellyMask, 7, 5, { [fur.base]: belly });
  b = shade(b, { side: 'right', depth: 2, from: fur.base, to: fur.shade });
  b = shade(b, { side: 'bottom', depth: 1, from: fur.base, to: fur.shade });
  if (fur.light) b = shade(b, { side: 'left', depth: 1, from: fur.base, to: fur.light });
  return outline(b);
}

/** Patita delantera (6×5 con contorno). La derecha es `mirror(catPaw(...))`. */
export function catPaw(base: string, shadeCh: string): Rows {
  return outline(
    recolor(
      art`
        ......
        .####.
        #####%
        .##%%.
        ......
      `,
      { '#': base, '%': shadeCh },
    ),
  );
}

/** Cola que sube por la derecha, detrás del cuerpo (10×13 con contorno). `tip`: punta de otro color. */
export function catTail(fur: Fur, tip?: string): Rows {
  let t = recolor(
    art`
      ..........
      ......##..
      .....####.
      .....###..
      ......##..
      ......##..
      ......##..
      .....###..
      ....###...
      .######...
      ######....
      ####......
      ..........
    `,
    { '#': fur.base },
  );
  t = shade(t, { side: 'right', depth: 1, from: fur.base, to: fur.shade });
  if (tip) t = recolor(t, { [fur.base]: tip, [fur.shade]: tip }, { x: 0, y: 0, w: 10, h: 4 });
  return outline(t);
}

// ---- Ícono del Catdex (24×24) -----------------------------------------------------------------

// prettier-ignore
const iconHeadStarts = [
  null, null, null, null, null, null, 6, 4, 3, 2, 2, 1, 1, 1, 1, 1,
  1, 1, 2, 3, 5, null,
];

const iconEars = symmetric(art`
  ............
  ............
  ..#.........
  ..##........
  .#p##.......
  .#####......
`);

/** Ojo del ícono (2×3): oscuro, o con iris de color. */
export const iconEyeDark = art`
  wk
  kk
  kk
`;

export function iconEyeColored(iris: string, irisShade: string): Rows {
  return recolor(
    art`
      wi
      ik
      II
    `,
    { i: iris, I: irisShade },
  );
}

/**
 * Cabeza del ícono (24×22, sin contorno: cada gato le suma sus detalles y después `outline`).
 * Va en el ícono con `y: 2`.
 */
export function iconHead(fur: Fur, eye: Rows): Rows {
  let h = symmetric(halfShape(12, iconHeadStarts, fur.base));
  h = overlay(h, recolor(iconEars, { '#': fur.base }), 0, 1);
  h = shade(h, { side: 'right', depth: 1, from: fur.base, to: fur.shade });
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
  return h;
}
