/**
 * Lotes y fichas del renacer (docs/GDD.md §7.2 y §7.3). Cada `copies` copias de una misma especie
 * forman un lote que vale `chips` fichas.
 */
import type { TableId } from './minigames.ts';
import type { RarityId } from './rarities.ts';

export interface LotDef {
  /** Copias de una misma especie por lote. */
  copies: number;
  /** Fichas que da cada lote. */
  chips: number;
}

export const LOTS: Readonly<Record<RarityId, LotDef>> = {
  common: { copies: 10, chips: 1 },
  uncommon: { copies: 8, chips: 2 },
  special: { copies: 6, chips: 4 },
  epic: { copies: 4, chips: 8 },
  legendary: { copies: 2, chips: 20 },
  mythic: { copies: 1, chips: 50 },
  cosmic: { copies: 1, chips: 200 },
};

/** Bono de set: ≥1 de cada especie de una rareza en el inventario → +25% fichas de esa rareza. */
export const SET_BONUS = 0.25;

/**
 * El canje tiene que dar al menos esto para poder renacer. Era 5, pero los lotes se juntan rápido
 * (~120 fichas a los 20 min): con 150 el primer renacer llega a los 20–25 min (balance del Hito 5).
 */
export const MIN_CHIPS_TO_REBIRTH = 150;

/** El primer renacer abre la Sala VIP: regala esta mesa y una jugada gratis en ella. */
export const REBIRTH_GIFT_TABLE: TableId = 'scratch';
