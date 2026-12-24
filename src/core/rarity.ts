/**
 * Tiradas de rareza, variante y gato (docs/GDD.md §3), aplicando la suerte y las mejoras.
 */
import { catsOfRarity } from '../data/cats/index.ts';
import { RARITIES, RARITY_IDS, rarityIndex, type RarityId } from '../data/rarities.ts';
import { VARIANTS, type VariantId } from '../data/variants.ts';
import type { Rng } from './rng.ts';

/**
 * Cada nivel de suerte multiplica el peso de la rareza i por (1 + LUCK_PER_LEVEL × nivel)^i: las
 * rarezas altas suben más rápido. Era 0,05; con 0,03 no se invierten (balance del Hito 5).
 */
export const LUCK_PER_LEVEL = 0.03;

/** Todo lo que cambia la tirada de un huevo. Lo usan el huevo y la tabla del Catdex. */
export interface RollOptions {
  luckLevel: number;
  /** El Cósmico solo puede salir con el Telescopio (Árbol Cósmico). */
  cosmicUnlocked: boolean;
  /** Multiplica la probabilidad de dorado (Toque de Midas). */
  goldenMult: number;
}

export const DEFAULT_ROLL_OPTIONS: Readonly<RollOptions> = {
  luckLevel: 0,
  cosmicUnlocked: false,
  goldenMult: 1,
};

/** Pesos actuales, en el orden de RARITY_IDS: peso'[i] = peso[i] × (1 + 0.03 × suerte)^i. */
export function rarityWeights(opts: RollOptions = DEFAULT_ROLL_OPTIONS): number[] {
  const luck = 1 + LUCK_PER_LEVEL * opts.luckLevel;
  return RARITIES.map((r, i) => {
    if (r.locked && !(r.id === 'cosmic' && opts.cosmicUnlocked)) return 0;
    return r.weight * luck ** i;
  });
}

/** Probabilidad actual de cada rareza (para la tabla del Catdex). Suman 1. */
export function rarityChances(opts: RollOptions = DEFAULT_ROLL_OPTIONS): Record<RarityId, number> {
  const weights = rarityWeights(opts);
  const total = weights.reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    RARITY_IDS.map((id, i) => [id, (weights[i] as number) / total]),
  ) as Record<RarityId, number>;
}

/**
 * Lo que vale en promedio un gato sin multiplicadores (valor base × probabilidad), contando solo
 * hasta `maxRarity`: así un Mítico, que es un golpe de suerte, no infla el promedio.
 */
export function averageBaseValue(opts: RollOptions, maxRarity: RarityId): number {
  const chances = rarityChances(opts);
  const max = rarityIndex(maxRarity);
  return RARITIES.reduce((sum, r, i) => (i <= max ? sum + chances[r.id] * r.baseValue : sum), 0);
}

/** `minRarity` ("Todo al Rojo"): las rarezas más bajas no pueden salir; el resto, con sus pesos. */
export function rollRarity(
  rng: Rng,
  opts: RollOptions = DEFAULT_ROLL_OPTIONS,
  minRarity?: RarityId,
): RarityId {
  const min = minRarity ? rarityIndex(minRarity) : 0;
  const weights = rarityWeights(opts).map((w, i) => (i < min ? 0 : w));
  return RARITY_IDS[rng.weighted(weights)] as RarityId;
}

/** Probabilidad actual de cada variante (el dorado sube con Toque de Midas). */
export function variantChance(id: VariantId, opts: RollOptions = DEFAULT_ROLL_OPTIONS): number {
  const def = VARIANTS.find((v) => v.id === id);
  if (!def) return 0;
  return id === 'golden' ? Math.min(1, def.chance * opts.goldenMult) : def.chance;
}

/** Una sola tirada para todas las variantes: primero holo, luego dorado; si no, normal. */
export function rollVariant(rng: Rng, opts: RollOptions = DEFAULT_ROLL_OPTIONS): VariantId {
  let r = rng.next();
  // Primero las más raras, para que sus rangos no dependan del orden de la lista.
  for (const v of [...VARIANTS].sort((a, b) => a.chance - b.chance)) {
    const chance = variantChance(v.id, opts);
    if (r < chance) return v.id;
    r -= chance;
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
export function rollEgg(
  rng: Rng,
  opts: RollOptions = DEFAULT_ROLL_OPTIONS,
  minRarity?: RarityId,
): EggRoll {
  const rarity = rollRarity(rng, opts, minRarity);
  const catId = pickCat(rng, rarity);
  const variant = rollVariant(rng, opts);
  return { rarity, variant, catId };
}
