/**
 * Medidas de las páginas de la intro (docs/GDD.md §12b), compartidas entre el dibujo y el juego. Cada página es una
 * hoja: arriba la ilustración entera y debajo los pedazos que cambian, que el juego pone encima en su lugar.
 */

/** La ilustración ocupa la pantalla menos la franja de abajo, donde va el texto. */
export const INTRO_ART = { w: 640, h: 312 } as const;

/** El marco (`bg_intro_frame`): cuánto tapa en los bordes y dónde queda la franja del texto. */
export const INTRO_FRAME = { edge: 6, caption: { x: 24, y: 318, w: 592, h: 34 } } as const;

/** Un pedazo que cambia: dónde va en la pantalla y dónde están sus cuadros en la hoja, uno al lado del otro. */
export interface IntroPiece {
  x: number;
  y: number;
  w: number;
  h: number;
  frames: number;
  sheet: { x: number; y: number };
}

/** Página 1, la calle. El primer estado de cada pedazo ya está en la ilustración. */
export const INTRO_STREET = {
  size: { w: 640, h: 312 + 164 + 72 },
  /** La puerta con tus patitas: cada vez más abierta. */
  door: { x: 214, y: 148, w: 212, h: 164, frames: 3, sheet: { x: 0, y: 312 } },
  /** El cartel apagado, para el parpadeo del neón. */
  sign: { x: 249, y: 49, w: 142, h: 66, frames: 1, sheet: { x: 0, y: 476 } },
  /** Las dos ventanas redondas del edificio, que son sus ojos: a medio cerrar y cerradas. */
  eyes: { x: 206, y: 88, w: 228, h: 72, frames: 2, sheet: { x: 142, y: 476 } },
} as const;

/** Los cuadros de una hoja de la intro, para registrarlos en la textura. `page` es la ilustración. */
export function introFrames(
  pieces: Readonly<Record<string, IntroPiece>>,
): { name: string; x: number; y: number; w: number; h: number }[] {
  const page = { name: 'page', x: 0, y: 0, ...INTRO_ART };
  const cuts = Object.entries(pieces).flatMap(([id, p]) =>
    Array.from({ length: p.frames }, (_, i) => ({
      name: `${id}${i + 1}`,
      x: p.sheet.x + i * p.w,
      y: p.sheet.y,
      w: p.w,
      h: p.h,
    })),
  );
  return [page, ...cuts];
}
