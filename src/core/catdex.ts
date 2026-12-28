/**
 * Lo que muestra el Catdex (docs/GDD.md §7.1), calculado del estado: qué gatos se descubrieron,
 * cuántas copias hay en el inventario, qué variantes se vieron y la tabla de probabilidades actual.
 * Lógica pura: la escena solo dibuja lo que esto devuelve.
 */
import { CATS, catsOfRarity, type CatDef } from '../data/cats/index.ts';
import { BARON, type SecretCat } from '../data/cats/secret.ts';
import { RARITIES, type RarityId } from '../data/rarities.ts';
import { VARIANTS, type VariantId } from '../data/variants.ts';
import { rarityChances, variantChance, type RollOptions } from './rarity.ts';
import type { GameState } from './state.ts';

/** Variantes que dejan sello en el Catdex (todas menos la normal). */
export type StampVariant = Exclude<VariantId, 'normal'>;

export interface CatdexCard {
  cat: CatDef;
  /** Descubierto alguna vez (sobrevive al renacer). */
  discovered: boolean;
  /** Copias en el inventario de la partida actual. */
  owned: number;
  seen: Record<StampVariant, boolean>;
}

export interface CatdexSection {
  rarity: RarityId;
  cards: CatdexCard[];
  discovered: number;
}

export function catdexCard(state: GameState, cat: CatDef): CatdexCard {
  const entry = state.catdex[cat.id];
  return {
    cat,
    discovered: entry !== undefined,
    owned: state.cats[cat.id] ?? 0,
    seen: { golden: entry?.seenGolden ?? false, holo: entry?.seenHolo ?? false },
  };
}

/** Todos los gatos agrupados por rareza (de Común a Cósmico), en el orden de `CATS`. */
export function catdexSections(state: GameState): CatdexSection[] {
  return RARITIES.map((r) => {
    const cards = catsOfRarity(r.id).map((cat) => catdexCard(state, cat));
    return { rarity: r.id, cards, discovered: cards.filter((c) => c.discovered).length };
  }).filter((s) => s.cards.length > 0);
}

/** Descubiertos / total (solo cuenta gatos que existen: un id viejo del guardado no suma). */
export function catdexProgress(state: GameState): { discovered: number; total: number } {
  return {
    discovered: CATS.filter((c) => state.catdex[c.id] !== undefined).length,
    total: CATS.length,
  };
}

/** Los gatos secretos que ya conociste. No salen de los huevos: no suman a los descubiertos. */
export function secretCats(state: GameState): readonly SecretCat[] {
  return state.endingSeen ? [BARON] : [];
}

export interface OddsRow {
  rarity: RarityId;
  /** Probabilidad de que un huevo sea de esta rareza (0–1). */
  chance: number;
  /** Cuántos gatos distintos hay de esta rareza. */
  cats: number;
  /** Probabilidad de un gato en particular de esta rareza (salen todos con la misma). */
  perCat: number;
  /** Bloqueada (el Cósmico sin el Telescopio): su probabilidad es 0. */
  locked: boolean;
}

/** Tabla de probabilidades con las opciones de tirada actuales (las mismas que usa el huevo). */
export function oddsTable(opts: RollOptions): OddsRow[] {
  const chances = rarityChances(opts);
  return RARITIES.map((r) => {
    const chance = chances[r.id];
    const cats = catsOfRarity(r.id).length;
    return {
      rarity: r.id,
      chance,
      cats,
      perCat: cats > 0 ? chance / cats : 0,
      locked: r.locked && chance === 0,
    };
  });
}

export interface VariantOdds {
  id: StampVariant;
  chance: number;
  moneyMult: number;
}

/** Probabilidad actual y premio de cada variante (se tiran aparte: valen para cualquier gato). */
export function variantOdds(opts: RollOptions): VariantOdds[] {
  return VARIANTS.filter((v): v is typeof v & { id: StampVariant } => v.id !== 'normal').map(
    (v) => ({ id: v.id, chance: variantChance(v.id, opts), moneyMult: v.moneyMult }),
  );
}
