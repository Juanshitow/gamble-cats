/**
 * El Barón Zarpas en grande (`bg_baron`, art/sprites/baron.ts): la hoja con sus poses y sus caras, como la del Crupier
 * guía. Entra por la derecha y es tan grande que se sale de la pantalla.
 */
import { GUIDE_FACES, type GuideFace } from './guideLayout.ts';

export const BARON_FRAME = { w: 236, h: 240 } as const;

export const BARON_BODIES = ['calm', 'laugh', 'angry', 'nervous'] as const;
export type BaronBody = (typeof BARON_BODIES)[number];

export const BARON_SHEET = {
  w: BARON_FRAME.w * GUIDE_FACES.length,
  h: BARON_FRAME.h * BARON_BODIES.length,
} as const;

export function baronFrame(body: BaronBody, face: GuideFace): string {
  return `${body}_${face}`;
}

/** Dónde está cada cuadro en la hoja. */
export function baronFrames(): {
  name: string;
  body: BaronBody;
  face: GuideFace;
  x: number;
  y: number;
}[] {
  return BARON_BODIES.flatMap((body, row) =>
    GUIDE_FACES.map((face, col) => ({
      name: baronFrame(body, face),
      body,
      face,
      x: col * BARON_FRAME.w,
      y: row * BARON_FRAME.h,
    })),
  );
}
