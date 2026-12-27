/** Medidas del marco de la intro (docs/GDD.md §12b), compartidas entre su dibujo y el juego. */

/** La ilustración ocupa la pantalla menos la franja de abajo, donde va el texto. */
export const INTRO_ART = { w: 640, h: 312 } as const;

/** El marco (`bg_intro_frame`): cuánto tapa en los bordes, dónde va el texto y los adornos que asoman sobre la ilustración. */
export const INTRO_FRAME = {
  edge: 6,
  caption: { x: 24, y: 318, w: 592, h: 34 },
  /** El radio de los abanicos de las esquinas. */
  corner: 18,
  medal: { x: 320, y: 314, r: 11 },
} as const;
