/**
 * Posiciones del escenario del casino (640×360). Las usan el dibujo del fondo
 * (art/backgrounds/casino.ts) y las escenas del juego, para que siempre coincidan.
 *
 * Columnas de la interfaz (GDD §10): panel izquierdo 0–120, escenario 120–460, tienda 460–640.
 */
export const SCREEN = { width: 640, height: 360 } as const;

/** Centro horizontal del escenario (entre el panel izquierdo y la tienda). */
export const STAGE_X = 290;

/** Baranda dorada de la mesa: de aquí hacia abajo es fieltro. */
export const RAIL_Y = 236;
export const RAIL_H = 7;

/** Cojín de Mamá: centro x, borde superior y. Mamá se apoya en `MOM_BOTTOM_Y`. */
export const CUSHION = { x: STAGE_X, y: 229, w: 76, h: 21 } as const;
export const MOM_BOTTOM_Y = 237;

/** Línea donde reposan los huevos que caen (su borde inferior). */
export const EGG_FLOOR_Y = 326;

/** Tragamonedas del fondo: esquina superior izquierda de cada gabinete. */
export const SLOT_MACHINE = { w: 36, h: 82 } as const;
export const SLOT_MACHINES: readonly { x: number; y: number }[] = [
  14, 60, 106, 152, 198, 342, 388, 434, 480, 526, 572,
].map((x) => ({ x, y: RAIL_Y - SLOT_MACHINE.h }));

/** Dónde va la tira de luces animada (sprite `bg_slot_lights`) respecto a cada gabinete. */
export const SLOT_LIGHTS_OFFSET = { x: 4, y: 3 } as const;
