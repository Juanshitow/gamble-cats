/**
 * Piezas compartidas de los gatos de 48×48: cabeza chibi, ojos, nariz y bocas.
 * Un gato nuevo puede armarse con `catHead` + su propio cuerpo y accesorios.
 */
import { art, halfShape, outline, overlay, recolor, shade, symmetric, type Rows } from '../dsl.ts';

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
