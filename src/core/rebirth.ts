/**
 * Fichas del renacer (docs/GDD.md §7.2): cuántas daría el inventario de gatos si renaces ahora.
 *
 * Adelantado del Hito 7 para que `npm run sim` mida "Primer Renacer disponible". La Mesa de Canje,
 * el reset y la Tienda VIP llegan en el Hito 7.
 */
import { catsOfRarity } from '../data/cats/index.ts';
import { RARITY_IDS, type RarityId } from '../data/rarities.ts';
import { LOTS, MIN_CHIPS_TO_REBIRTH, SET_BONUS } from '../data/rebirth.ts';

export interface RarityChips {
  rarity: RarityId;
  /** Lotes completos entre todas las especies de esta rareza. */
  lots: number;
  /** Tiene ≥1 de cada especie de esta rareza (bono de set). */
  fullSet: boolean;
  /** Fichas de esta rareza, con el bono de set y redondeadas hacia abajo. */
  chips: number;
}

export interface ChipsSummary {
  byRarity: RarityChips[];
  total: number;
  canRebirth: boolean;
}

/** Fichas del inventario (`cats`: copias de cada gato). */
export function chipsFromInventory(cats: Readonly<Record<string, number>>): ChipsSummary {
  const byRarity = RARITY_IDS.map((rarity): RarityChips => {
    const species = catsOfRarity(rarity);
    const lot = LOTS[rarity];
    let lots = 0;
    for (const cat of species) lots += Math.floor((cats[cat.id] ?? 0) / lot.copies);
    const fullSet = species.length > 0 && species.every((c) => (cats[c.id] ?? 0) > 0);
    const chips = Math.floor(lots * lot.chips * (fullSet ? 1 + SET_BONUS : 1));
    return { rarity, lots, fullSet, chips };
  });
  const total = byRarity.reduce((sum, r) => sum + r.chips, 0);
  return { byRarity, total, canRebirth: total >= MIN_CHIPS_TO_REBIRTH };
}
