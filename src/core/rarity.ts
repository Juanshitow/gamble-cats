/**
 * Tiradas de rareza, variante y gato (docs/GDD.md §3), aplicando la suerte.
 */
import { catsOfRarity } from '../data/cats';
import { RARITIES, RARITY_IDS, type RarityId } from '../data/rarities';
import { VARIANTS, type VariantId } from '../data/variants';
import type { Rng } from './rng';

/** Cada nivel de suerte multiplica el peso de la rareza i por (1 + LUCK_PER_LEVEL)^i. */
export const LUCK_PER_LEVEL = 0.05;

export interface RarityOptions {
  luckLevel: number;
  /** El Cósmico solo puede salir con el Telescopio (Tienda VIP). */
  cosmicUnlocked: boolean;
}

export const DEFAULT_RARITY_OPTIONS: RarityOptions = { luckLevel: 0, cosmicUnlocked: false };

/** Pesos actuales, en el orden de RARITY_IDS: peso'[i] = peso[i] × (1 + 0.05 × suerte)^i. */
export function rarityWeights(opts: RarityOptions = DEFAULT_RARITY_OPTIONS): number[] {
  const luck = 1 + LUCK_PER_LEVEL * opts.luckLevel;
  return RARITIES.map((r, i) => {
    if (r.locked && !(r.id === 'cosmic' && opts.cosmicUnlocked)) return 0;
    return r.weight * luck ** i;
  });
}

/** Probabilidad actual de cada rareza (para la tabla del Catdex). Suman 1. */
export function rarityChances(
  opts: RarityOptions = DEFAULT_RARITY_OPTIONS,
): Record<RarityId, number> {
  const weights = rarityWeights(opts);
  const total = weights.reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    RARITY_IDS.map((id, i) => [id, (weights[i] as number) / total]),
  ) as Record<RarityId, number>;
}

export function rollRarity(rng: Rng, opts: RarityOptions = DEFAULT_RARITY_OPTIONS): RarityId {
  return RARITY_IDS[rng.weighted(rarityWeights(opts))] as RarityId;
}

/** Una sola tirada para todas las variantes: [0, 1/1024) holo, luego 1/64 dorado, si no normal. */
export function rollVariant(rng: Rng): VariantId {
  let r = rng.next();
  // Primero las más raras, para que sus rangos no dependan del orden de la lista.
  for (const v of [...VARIANTS].sort((a, b) => a.chance - b.chance)) {
    if (r < v.chance) return v.id;
    r -= v.chance;
  }
  return 'normal';
}

/** Elige un gato al azar (con la misma probabilidad) entre los de esa rareza. */
export function pickCat(rng: Rng, rarity: RarityId): string {
  const cats = catsOfRarity(rarity);
  if (cats.length === 0) throw new Error(`No hay gatos de rareza ${rarity}`);
  return rng.pick(cats).id;
}

export interface EggRoll {
  rarity: RarityId;
  variant: VariantId;
  catId: string;
}

/** Todo lo que trae un huevo se decide al caer: rareza, gato y variante. */
export function rollEgg(rng: Rng, opts: RarityOptions = DEFAULT_RARITY_OPTIONS): EggRoll {
  const rarity = rollRarity(rng, opts);
  const catId = pickCat(rng, rarity);
  const variant = rollVariant(rng);
  return { rarity, variant, catId };
}
