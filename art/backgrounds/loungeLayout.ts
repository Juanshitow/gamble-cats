/**
 * Medidas de la Sala VIP (docs/GDD.md §8): la puerta en el escenario y, adentro, el lugar de cada
 * mesa. Las comparten los dibujos (art/backgrounds/lounge.ts, art/sprites/lounge.ts y stations.ts) y
 * el juego (src/scenes/loungeDoor.ts y src/minigames/lounge.ts).
 */
import { RAIL_Y, type Point } from './casinoLayout.ts';

// ---- La puerta, en el escenario ------------------------------------------------------------------

/**
 * El arco va donde estaban dos tragamonedas, a la derecha de Mamá, apoyado en la baranda.
 * `hole`: el vano (donde van las cortinas), en coordenadas del arco.
 */
export const DOOR = {
  x: 430,
  y: RAIL_Y - 124,
  w: 96,
  h: 124,
  hole: { x: 15, y: 15, w: 66 },
} as const;

/** El cartel, encima del arco: una cinta que se curva `sag` px hacia los costados. */
export const DOOR_SIGN = {
  x: DOOR.x + DOOR.w / 2 - 63,
  y: 66,
  w: 126,
  h: 50,
  sag: 9,
  /** Centro del texto (desde arriba del cartel) en el medio de la cinta. */
  textY: 18,
} as const;

/** Cuánto baja la cinta del cartel a `dx` del centro: las letras se curvan igual. */
export function signDrop(dx: number): number {
  return Math.round(DOOR_SIGN.sag * Math.pow(dx / (DOOR_SIGN.w / 2), 2));
}

/** Las cinco luces del arco (centro de cada una, en coordenadas del arco): una por mesa. */
export const DOOR_LAMPS: readonly Point[] = [160, 125, 90, 55, 20].map((deg) => {
  const rad = (deg * Math.PI) / 180;
  return {
    x: Math.round(DOOR.w / 2 + Math.cos(rad) * 40.5),
    y: Math.round(DOOR.w / 2 - Math.sin(rad) * 40.5),
  };
});
export const DOOR_LAMP = 11;

// ---- La sala ---------------------------------------------------------------------------------------

/** Donde la pared se junta con el piso, y el borde dorado de la tarima de adelante. */
export const LOUNGE_FLOOR_Y = 236;
export const LOUNGE_EDGE_Y = 322;
/** Donde nacen los haces de los focos. */
export const LOUNGE_LAMP_Y = 37;

/** El cartel de la sala, colgado delante del foco del centro. `y`: donde empieza la cinta. */
export const LOUNGE_TITLE = { x: 257, top: 22, y: 14, w: DOOR_SIGN.w, h: 60 } as const;

/** Centro x y apoyo (borde inferior) de cada mesa; el orden es el de LOUNGE_STATIONS. */
export const STATION_SPOTS = {
  scratch: { x: 72, y: 280 },
  roulette: { x: 187, y: 278 },
  blackjack: { x: 320, y: 296 },
  dice: { x: 455, y: 278 },
  slots: { x: 568, y: 280 },
} as const;

/** El nicho del centro, donde atiende el Crupier (columnas, cartel y fondo oscuro). */
export const NICHE = { x: 264, y: 112, w: 112, h: 124 } as const;

/** El Crupier atiende en el nicho: centro x y apoyo (la mesa le tapa las patas). */
export const CROUPIER = { x: 320, y: 247 } as const;

/** Una mesa: su tamaño y dónde van sus textos, en coordenadas del dibujo. */
export interface StationLayout {
  w: number;
  h: number;
  sign: Point;
  play: Point;
  /**
   * El gato que atiende (sprite y apoyo): va detrás de `station_<id>`. `inside`: está adentro del
   * puesto, así que además hay un fondo detrás de él (`station_<id>_back`).
   */
  cat?: Point & { sprite: string; inside?: boolean };
}

/** Rasca y Gana: un puesto con toldo; el vendedor asoma por la ventana, detrás del mostrador. */
export const SCRATCH_STATION = {
  w: 112,
  h: 142,
  sign: { x: 56, y: 14 },
  play: { x: 56, y: 119 },
  cat: { x: 56, y: 102, sprite: 'cat_trebol', inside: true },
} as const satisfies StationLayout;

/** Tragamonedas: una máquina alta con su palanca; Maneki saluda sentado arriba. */
export const SLOTS_STATION = {
  w: 102,
  h: 150,
  sign: { x: 48, y: 58 },
  play: { x: 48, y: 120 },
  cat: { x: 48, y: 47, sprite: 'cat_maneki' },
} as const satisfies StationLayout;

/** Dados: la mesa con su cartel sobre dos postes; Dadito tira por la casa desde atrás. */
export const DICE_STATION = {
  w: 104,
  h: 118,
  sign: { x: 52, y: 12 },
  play: { x: 52, y: 95 },
  cat: { x: 52, y: 73, sprite: 'cat_dadito' },
} as const satisfies StationLayout;

/** Ruleta: una mesa baja con su rueda; la Gata Ruleta atiende desde atrás, junto al tapete. */
export const ROULETTE_STATION = {
  w: 104,
  h: 118,
  sign: { x: 52, y: 12 },
  play: { x: 52, y: 95 },
  cat: { x: 74, y: 73, sprite: 'cat_ruleta' },
} as const satisfies StationLayout;

/**
 * Blackjack: una mesa de media luna delante del nicho. No trae gato: la atiende el mismo Crupier de
 * la sala, que queda parado detrás (el tapete le tapa las patas).
 */
export const BLACKJACK_STATION = {
  w: 144,
  h: 64,
  sign: { x: 72, y: 34 },
  play: { x: 72, y: 50 },
} as const satisfies StationLayout;

/** Las telas que tapan las mesas bloqueadas: w×h, y la altura del candado desde abajo. */
export const STATION_COVERS = {
  roulette: { w: 104, h: 120, lock: 50 },
  blackjack: { w: 148, h: 66, lock: 30 },
  dice: { w: 104, h: 120, lock: 50 },
  slots: { w: 92, h: 128, lock: 58 },
  scratch: { w: 120, h: 152, lock: 64 },
} as const;

/** El haz de un foco: w×h, centrado en la mesa. */
export const BEAM = { w: 120, h: 208 } as const;

/** Media cortina del cambio de pantalla (la otra mitad es su espejo). */
export const CURTAIN = { w: 332, h: 360 } as const;
