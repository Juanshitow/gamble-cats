/**
 * Cómo vuela y rebota un dado hasta su lugar (cuentas puras, sin Phaser: tests/fx/diceToss.test.ts).
 *
 * El dado avanza por el tapete frenando y, a la vez, sube y baja en arcos cada vez más cortos. El
 * número que muestra al quedar quieto ya lo decidió el core: acá solo se calcula el camino.
 */
import type { Pt } from './math';

export interface Toss {
  /** De dónde sale y dónde queda (en el tapete). */
  from: Pt;
  to: Pt;
  /** Cuándo sale y cuándo queda quieto (ms de la tirada). */
  start: number;
  land: number;
  /** Altura del primer arco (px). */
  peak: number;
  /** Cuánto dura cada arco respecto de los otros: más arcos = más rebotes. */
  arcs: readonly number[];
}

/** Tres rebotes que se apagan; y los que se hacen rogar, para el dado que decide. */
export const TOSS_ARCS: readonly number[] = [1, 0.6, 0.32];
export const SUSPENSE_ARCS: readonly number[] = [1, 0.85, 0.75, 0.68, 0.6, 0.5, 0.38, 0.24];
/** Cada cuánto cambia de dibujo a toda velocidad. */
const ROLL_MS = 34;

export interface TossView {
  /** Punto del tapete debajo del dado (ahí va la sombra) y cuánto está en el aire. */
  x: number;
  y: number;
  z: number;
  /** Golpes contra el tapete hasta ahora. */
  hits: number;
  /** Todavía no salió, rueda (con el dibujo `roll` que toca) o ya muestra su número. */
  phase: 'hidden' | 'rolling' | 'settling' | 'still';
  roll: number;
}

export function tossAt(toss: Toss, t: number): TossView {
  const { from, to, start, land, peak, arcs } = toss;
  if (t < start) return { ...from, z: 0, hits: 0, phase: 'hidden', roll: 0 };
  if (t >= land) return { ...to, z: 0, hits: arcs.length, phase: 'still', roll: 0 };
  const span = land - start;
  const k = (t - start) / span;
  const slow = 1 - (1 - k) ** 3;
  // En qué arco va (`hits` = los que ya terminó) y por qué parte de ese arco (`u`, de 0 a 1).
  let left = k * arcs.reduce((a, b) => a + b, 0);
  let hits = 0;
  while (hits < arcs.length - 1 && left >= (arcs[hits] ?? 0)) {
    left -= arcs[hits] ?? 0;
    hits++;
  }
  const arc = arcs[hits] ?? 1;
  const u = Math.min(1, left / arc);
  return {
    x: from.x + (to.x - from.x) * slow,
    y: from.y + (to.y - from.y) * slow,
    // Un arco que dura la mitad sube la cuarta parte: es la misma gravedad.
    z: 4 * peak * (arc / (arcs[0] ?? 1)) ** 2 * u * (1 - u),
    hits,
    // En el último rebote ya se ve el número.
    phase: arcs.length > 1 && hits === arcs.length - 1 ? 'settling' : 'rolling',
    // Gira cada vez más lento.
    roll: Math.floor((span / ROLL_MS) * 0.7 * (1 - (1 - k) ** 2)),
  };
}
