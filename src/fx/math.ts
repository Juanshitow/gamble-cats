/**
 * Cuentas puras de los efectos (sin Phaser): se prueban en tests/fx/.
 */
import type { PaletteName } from '../../art/palette';
import type { Rng } from '../core/rng';
import { RARITY_IDS, type RarityId } from '../data/rarities';
import type { VariantId } from '../data/variants';

/** "Reducir efectos" (GDD §9.3): las partículas bajan al 30%. */
export const REDUCED_PARTICLES = 0.3;

/**
 * Cuántas partículas soltar. Con efectos reducidos, el 30%, redondeando al azar: así una ráfaga de
 * 1 sale el 30% de las veces en vez de nunca.
 */
export function particleCount(n: number, reduced: boolean, rng: Rng): number {
  if (!reduced) return n;
  const x = n * REDUCED_PARTICLES;
  const whole = Math.floor(x);
  return whole + (rng.next() < x - whole ? 1 : 0);
}

export interface Pt {
  x: number;
  y: number;
}

/**
 * Punto de un arco (curva de Bézier cuadrática) de `from` a `to` que sube `lift` px sobre la
 * línea recta. `t` de 0 a 1.
 */
export function arcPoint(from: Pt, to: Pt, lift: number, t: number): Pt {
  const cx = (from.x + to.x) / 2;
  const cy = Math.min(from.y, to.y) - lift;
  const u = 1 - t;
  return {
    x: u * u * from.x + 2 * u * t * cx + t * t * to.x,
    y: u * u * from.y + 2 * u * t * cy + t * t * to.y,
  };
}

/** Monedas que vuelan al contador al cobrar un gato: más rareza, más monedas. */
export function coinsForReveal(rarity: RarityId, variant: VariantId): number {
  return 4 + 2 * RARITY_IDS.indexOf(rarity) + (variant === 'normal' ? 0 : 4);
}

export interface FloatStyle {
  color: PaletteName;
  scale: number;
}

/**
 * Estilo del texto "+N" al clickear a Mamá: tamaño y color según cuánto suma respecto al click
 * normal. Hoy todo click suma lo mismo; los críticos (×10, Hito 5) ya salen grandes y naranjas.
 */
export function floatStyle(gained: number, basePower: number): FloatStyle {
  const ratio = basePower > 0 ? gained / basePower : 1;
  if (ratio >= 10) return { color: 'neon_orange', scale: 3 };
  if (ratio >= 3) return { color: 'gold_4', scale: 2 };
  return { color: 'gold_3', scale: 2 };
}
