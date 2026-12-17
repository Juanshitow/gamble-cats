/**
 * Medidas de la Rueda de la Fortuna (docs/GDD.md §6). Las comparten el dibujo (art/backgrounds/
 * wheel.ts) y la escena que la anima (src/minigames/wheelModal.ts), para que coincidan siempre.
 *
 * La rueda no gira (rotar pixel art rompe los píxeles): una luz recorre los focos del borde y
 * frena en la casilla que salió, como las ruedas de luces de los casinos.
 */
export const WHEEL = {
  /** Lado del dibujo (cuadrado). */
  size: 164,
  /** Centro (en píxeles del dibujo). */
  center: 82,
  /** Radio exterior del aro dorado. */
  outer: 80,
  /** Donde empieza el aro (adentro van las casillas). */
  rimInner: 70,
  /** Radio de los focos (sobre el aro). */
  bulbRadius: 75,
  /** Cantidad de focos: 50, uno cada 2%. Así cada foco cae entero dentro de una casilla. */
  bulbs: 50,
  /** Radio del centro dorado. */
  hub: 14,
  /** Radio donde van los íconos de los premios. */
  iconRadius: 52,
} as const;

/** Posición de un punto a `turns` vueltas (0 = arriba, sentido horario) y radio `r`. */
export function wheelPoint(turns: number, r: number): { x: number; y: number } {
  const a = turns * Math.PI * 2;
  return { x: WHEEL.center + Math.sin(a) * r, y: WHEEL.center - Math.cos(a) * r };
}
