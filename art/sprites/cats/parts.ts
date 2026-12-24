/**
 * La cabeza chibi de antes (36×26). Solo la usa la silueta del gato desconocido (`unknown.ts`); los gatos se
 * arman con las piezas de `deco.ts`.
 */
import { art, halfShape, overlay, recolor, shade, symmetric, type Rows } from '../dsl.ts';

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
