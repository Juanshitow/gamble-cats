/**
 * Medidas de la Rueda de la Fortuna (docs/GDD.md §6). Las comparten los dibujos (art/backgrounds/
 * wheel.ts) y la escena que la anima (src/minigames/wheelModal.ts), para que coincidan siempre.
 *
 * La rueda no gira (rotar pixel art rompe los píxeles): una luz recorre los focos del borde y
 * frena en la casilla que salió, como las ruedas de luces de los casinos.
 */
export const WHEEL = {
  /** Ancho del dibujo: la rueda entera. */
  width: 240,
  /** Alto del dibujo: la rueda y, debajo, su pedestal. */
  height: 280,
  /** Centro de la rueda (en píxeles del dibujo; el mismo en x e y). */
  center: 120,
  /** Radio exterior del aro dorado. */
  outer: 116,
  /** Donde empieza el aro (adentro van las casillas). */
  rimInner: 100,
  /** Radio de los focos (sobre el aro). */
  bulbRadius: 108,
  /** Cantidad de focos: 50, uno cada 2%. Así cada foco cae entero dentro de una casilla. */
  bulbs: 50,
  /** Lado del sprite de cada foco (`wheel_bulb`). */
  bulbSize: 7,
  /** Radio del centro dorado (ahí aparece el premio al ganar). */
  hub: 22,
  /** Radio de los íconos al doble (casillas anchas). */
  iconRadius: 68,
  /** Radio de los íconos a 1× (casillas angostas: el Huevo Legendario, 4%). */
  smallIconRadius: 84,
  /** Desde qué probabilidad la casilla tiene lugar para el ícono al doble (32 px). */
  bigIconMinChance: 0.08,
} as const;

/** Rayos de luz detrás de la rueda (art/backgrounds/wheel.ts → `bg_wheel_burst`). */
export const WHEEL_BURST = { size: 360, rays: 16 } as const;

/** Cinta del título (`bg_wheel_ribbon`): banda central y dos colas dobladas. */
export const WHEEL_RIBBON = {
  width: 300,
  height: 36,
  tail: 34,
  bandTop: 2,
  bandBottom: 31,
} as const;

/** Posición de un punto a `turns` vueltas (0 = arriba, sentido horario) y radio `r`. */
export function wheelPoint(turns: number, r: number): { x: number; y: number } {
  const a = turns * Math.PI * 2;
  return { x: WHEEL.center + Math.sin(a) * r, y: WHEEL.center - Math.cos(a) * r };
}
