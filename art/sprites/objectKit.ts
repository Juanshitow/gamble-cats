/**
 * Piezas compartidas de los objetos e íconos del estilo "art déco felino con neón"
 * (docs/ARTE_Y_SONIDO.md §15): cabecitas para grabar, el giro de monedas y fichas, y el
 * acabado. Los íconos se dibujan con sus tonos ya puestos (luz arriba-izquierda): a 16×16 manda la
 * lectura a 1×, así que el volumen se decide píxel por píxel.
 */
import { DECO, FUR, finish, type FinishOptions } from './cats/deco.ts';
import { art, blank, ellipse, overlay, recolor, width, type Legend, type Rows } from './dsl.ts';
import { volume, type Ramps } from './volume.ts';

/** Leyenda de los objetos: la de los gatos déco (sombras ciruela, oro oscuro, neones). */
export const OBJ: Legend = DECO;

/** Materiales (luz · base · sombra · fondo), por carácter base. */
export const MATERIAL = {
  gold: FUR.gold,
  velvet: { r: ['t', 'r', 'R', 'v'] },
  leather: { o: ['c', 'o', 'O', 'Q'] },
  cream: { C: ['w', 'C', 'd', 'D'] },
  steel: { s: ['q', 's', 'S', 'B'] },
} as const satisfies Record<string, Ramps>;

/** Acabado de un ícono: contorno con peso y, si se pide, el filo de neón de cada lado. */
export function finishIcon(
  rows: Rows,
  { left = null, right = null, ...rest }: FinishOptions = {},
): Rows {
  return finish(rows, { left, right, ...rest });
}

// Cabecitas de gato para grabar en monedas, tapas y medallas (`#`). A 5–6 px una huellita se lee como
// una carita triste o sonriente; la cabeza con orejas se reconoce siempre. Huellitas: de 7 px para arriba.
const CAT_5 = art`
  #...#
  ##.##
  #####
  #####
  .###.
`;
const CAT_6 = art`
  #....#
  ##..##
  ######
  ######
  .####.
`;
export function catMark(size: 5 | 6, ch: string): Rows {
  return recolor(size === 5 ? CAT_5 : CAT_6, { '#': ch });
}

/**
 * Giro de una moneda o ficha sobre su eje. `front` es el dibujo de frente (disco de `size` px de ancho,
 * centrado, sin contorno) y `widths` el ancho de la cara en cada fotograma. La cara se angosta por
 * columnas enteras y el canto (`rim` por fila) asoma 1 px: a la derecha al irse, a la izquierda al volver.
 */
export function spinFrames(
  front: Rows,
  size: number,
  widths: readonly number[],
  rim: (y: number) => string,
): Rows[] {
  const w = width(front);
  const x0 = (w - size) / 2;
  return widths.map((face, i) => {
    if (face >= size) return front;
    const back = i > widths.length / 2;
    const squash = (row: string) =>
      Array.from(
        { length: face },
        (_, j) => row[x0 + Math.floor(((j + 0.5) * size) / face)] ?? '.',
      );
    const at = Math.floor((w - face) / 2);
    return overlay(
      blank(w, front.length),
      front.map((row, y) => {
        const cols = squash(row);
        const out = [...'.'.repeat(at), ...cols, ...'.'.repeat(w - at - face)];
        const edge = back
          ? out.findIndex((c) => c !== '.') - 1
          : out.length - [...out].reverse().findIndex((c) => c !== '.');
        if (cols.some((c) => c !== '.') && edge >= 0 && edge < w) out[edge] = rim(y);
        return out.join('');
      }),
    );
  });
}

export interface ChipSpec {
  /** Lado del lienzo y radio de la cara. */
  size: number;
  r: number;
  /** Material del cuerpo (carácter base de `MATERIAL`) y color de las muescas. */
  body: 'r' | 'y';
  notch: 'C' | 'w' | 'r';
}
/**
 * Ficha de casino vista casi de frente: cara con 8 muescas, un surco y una cabeza de gato en el
 * centro y, abajo, el canto en sombra (es lo que le da peso). Sin contorno.
 */
export function chipFace({ size, r, body, notch }: ChipSpec): Rows {
  const c = size / 2;
  const cy = c - 0.5;
  const ramps: Ramps = { ...MATERIAL.velvet, ...MATERIAL.gold, ...MATERIAL.cream };
  const disc = (radius: number, y: number, ch: string) =>
    ellipse(size, size, c, y, radius, radius, ch);
  let face: Rows = disc(r, cy, body).map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === '.') return ch;
        const dx = x + 0.5 - c;
        const dy = y + 0.5 - cy;
        const step = Math.PI / 4;
        const off = Math.abs(((Math.atan2(dy, dx) + step / 2 + Math.PI * 2) % step) - step / 2);
        const d = Math.hypot(dx, dy);
        return d > r - 1.9 && off * d < 1.1 ? notch : ch;
      })
      .join(''),
  );
  face = volume(face, { cx: c, cy, rx: r + 0.8, ry: r + 0.8 }, ramps);
  // El surco: un aro un tono más oscuro que separa las muescas del centro.
  face = overlay(face, disc(r - 1.8, cy, ramps[body]?.[2] ?? body));
  face = overlay(face, disc(r - 2.7, cy, body));
  face = overlay(face, catMark(6, body === 'r' ? 'C' : 'A'), c - 3, Math.round(cy) - 3);
  return overlay(disc(r, cy + 1, ramps[body]?.[3] ?? 'v'), face);
}
