/**
 * La salida (docs/GDD.md §12b): la puerta con cinco candados, a la izquierda de Mamá, espejo de la Sala VIP. La
 * comparten su dibujo (art/sprites/exitDoor.ts), el juego (src/scenes/exitDoor.ts) y la ventana de la deuda.
 */
import { RAIL_Y, SCREEN } from './casinoLayout.ts';
import { DOOR } from './loungeLayout.ts';

export const EXIT_DOOR = {
  x: SCREEN.width - DOOR.x - DOOR.w,
  y: RAIL_Y - DOOR.h,
  w: DOOR.w,
  h: DOOR.h,
  /** El vano: donde van las hojas y las cadenas (en coordenadas de la puerta). */
  hole: { x: 11, y: 11, w: 74 },
} as const;

/** El cartel de SALIDA, encima del arco. */
export const EXIT_SIGN = {
  x: EXIT_DOOR.x + EXIT_DOOR.w / 2 - 51,
  y: 74,
  w: 102,
  h: 40,
  /** Centro del texto (desde arriba del cartel). */
  textY: 19,
} as const;

/** Las cinco cadenas, de arriba a abajo: la primera que se rompe es la de arriba. */
export const EXIT_CHAIN = { w: 76, h: 10 } as const;
export const EXIT_LOCK = { w: 18, h: 20 } as const;
export const EXIT_CHAIN_YS = [32, 50, 68, 86, 104] as const;
