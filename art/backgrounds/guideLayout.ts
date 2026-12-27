/**
 * El Crupier guía (`bg_crupier_guide`, art/sprites/crupierGuide.ts): la hoja con sus poses y sus caras.
 * Va aparte del atlas, que ya está cerca del máximo que aceptan todas las placas de video (4096 px).
 * La comparten el dibujo y la escena del tutorial.
 */

/** Un cuadro de la hoja. Abajo lo corta el borde de la pantalla: se dibuja hasta la última fila. */
export const GUIDE_FRAME = { w: 200, h: 162 } as const;

/** Hacia dónde estira la pata, qué hace con las manos. Cada una es una fila de la hoja. */
export const GUIDE_BODIES = ['talk', 'right', 'up', 'left', 'worry', 'cheer', 'tip'] as const;
export type GuideBody = (typeof GUIDE_BODIES)[number];

/** Las caras de cada pose: con la boca quieta, hablando (chica y grande) y parpadeando. */
export const GUIDE_FACES = ['rest', 'say', 'shout', 'blink'] as const;
export type GuideFace = (typeof GUIDE_FACES)[number];

export const GUIDE_SHEET = {
  w: GUIDE_FRAME.w * GUIDE_FACES.length,
  h: GUIDE_FRAME.h * GUIDE_BODIES.length,
} as const;

/** El nombre de un cuadro en la textura. */
export function guideFrame(body: GuideBody, face: GuideFace): string {
  return `${body}_${face}`;
}

/** Dónde está cada cuadro en la hoja. */
export function guideFrames(): {
  name: string;
  body: GuideBody;
  face: GuideFace;
  x: number;
  y: number;
}[] {
  return GUIDE_BODIES.flatMap((body, row) =>
    GUIDE_FACES.map((face, col) => ({
      name: guideFrame(body, face),
      body,
      face,
      x: col * GUIDE_FRAME.w,
      y: row * GUIDE_FRAME.h,
    })),
  );
}

/** El cuadro de abajo pasa por detrás del Crupier: de ese lado el texto empieza más adentro. */
export const GUIDE_BOX_AT = {
  bottom: { x: 138, y: 297, w: 446, h: 59, behindCat: 74 },
  top: { x: 138, y: 34, w: 364, h: 59, behindCat: 0 },
} as const;
export type GuideBoxPlace = keyof typeof GUIDE_BOX_AT;

/** Aire a los costados del texto, y el lugar de la flechita a su derecha. */
export const GUIDE_TEXT = { pad: 20, y: 18, next: 14 } as const;

/** Ancho del texto en cada lugar. */
export function guideTextWidth(place: GuideBoxPlace): number {
  const { w, behindCat } = GUIDE_BOX_AT[place];
  return w - behindCat - GUIDE_TEXT.pad * 2 - GUIDE_TEXT.next;
}
