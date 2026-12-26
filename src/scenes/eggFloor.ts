/**
 * Dónde cae cada huevo: un lugar al azar del piso (EggFloor) que no tape a Mamá ni a la barra, y
 * que quede separado de los demás huevos mientras haya lugar. Cuando el piso se llena, los huevos
 * se amontonan (se elige el lugar menos apretado). Funciones puras, sin Phaser: se prueban aparte.
 */
import { EGG_SIZE, type EggFloor, type Point } from '../../art/backgrounds/casinoLayout';
import type { Rng } from '../core/rng';

/** Lugares al azar que se prueban antes de quedarse con el menos apretado. */
const CANDIDATES = 30;
/** Separación deseada entre huevos (px). */
export const MIN_EGG_GAP = 26;
/**
 * En el piso visto de frente, la distancia vertical cuenta más: dos huevos a 10 px de alto de
 * diferencia se tapan mucho más que dos a 10 px de lado.
 */
const DEPTH_WEIGHT = 1.8;

interface Size {
  w: number;
  h: number;
}

function overlaps(egg: Point, size: Size, zone: Point & Size): boolean {
  const left = egg.x - size.w / 2;
  const top = egg.y - size.h;
  return (
    left < zone.x + zone.w &&
    left + size.w > zone.x &&
    top < zone.y + zone.h &&
    top + size.h > zone.y
  );
}

/** ¿Puede apoyarse un huevo (de este tamaño) en este punto? */
export function isOnFloor(p: Point, floor: EggFloor, size: Size = EGG_SIZE): boolean {
  if (p.x < floor.x[0] || p.x > floor.x[1] || p.y < floor.y[0] || p.y > floor.y[1]) return false;
  if (floor.ellipse) {
    const { cx, cy, rx, ry } = floor.ellipse;
    if (((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2 > 1) return false;
  }
  return !floor.blocked.some((zone) => overlaps(p, size, zone));
}

function randomPoint(rng: Rng, floor: EggFloor, size: Size): Point | null {
  for (let i = 0; i < 100; i++) {
    const p = { x: rng.int(floor.x[0], floor.x[1]), y: rng.int(floor.y[0], floor.y[1]) };
    if (isOnFloor(p, floor, size)) return p;
  }
  return null;
}

/** Qué tan lejos queda `p` del huevo más cercano (con la distancia vertical pesando más). */
export function eggSpacing(p: Point, taken: readonly Point[]): number {
  let min = Infinity;
  for (const q of taken) {
    const d = Math.hypot(p.x - q.x, (p.y - q.y) * DEPTH_WEIGHT);
    if (d < min) min = d;
  }
  return min;
}

export function pickEggSpot(
  rng: Rng,
  taken: readonly Point[],
  floor: EggFloor,
  size: Size = EGG_SIZE,
): Point {
  let best: Point | null = null;
  let bestSpacing = -1;
  for (let i = 0; i < CANDIDATES; i++) {
    const p = randomPoint(rng, floor, size);
    if (!p) break;
    const spacing = eggSpacing(p, taken);
    if (spacing >= MIN_EGG_GAP) return p;
    if (spacing > bestSpacing) {
      best = p;
      bestSpacing = spacing;
    }
  }
  // Sin lugar libre en todo el piso (no debería pasar): el centro de abajo.
  return best ?? { x: Math.round((floor.x[0] + floor.x[1]) / 2), y: floor.y[1] };
}
