/**
 * Renacer (docs/GDD.md §7.2 y §7.3): cuántas fichas daría el inventario si renaces ahora (la Mesa
 * de Canje) y el reset de la partida. Funciones puras; core/game.ts las usa.
 */
import { catsOfRarity } from '../data/cats/index.ts';
import { RARITY_IDS, type RarityId } from '../data/rarities.ts';
import { getTable } from '../data/minigames.ts';
import { LOTS, MIN_CHIPS_TO_REBIRTH, REBIRTH_GIFT_TABLE, SET_BONUS } from '../data/rebirth.ts';
import { MIN_LOT_COPIES } from '../data/vip.ts';
import { createInitialState, type GameState } from './state.ts';
import { startingMoney, vipModifiers } from './vip.ts';

/** Una especie en la Mesa de Canje. */
export interface SpeciesChips {
  catId: string;
  /** Copias en el inventario. */
  copies: number;
  /** Lotes completos. */
  lots: number;
  /** Fichas de sus lotes (sin el bono de set, que es de toda la rareza). */
  chips: number;
  /** Copias que faltan para el próximo lote. */
  toNextLot: number;
}

export interface RarityChips {
  rarity: RarityId;
  /** Copias por lote (con Mejor Tasa). */
  lotSize: number;
  /** Lotes completos entre todas las especies de esta rareza. */
  lots: number;
  /** Especies de esta rareza con ≥1 copia. */
  owned: number;
  /** Tiene ≥1 de cada especie de esta rareza (bono de set). */
  fullSet: boolean;
  /** Fichas de esta rareza, con el bono de set y redondeadas hacia abajo. */
  chips: number;
  species: SpeciesChips[];
}

export interface ChipsSummary {
  byRarity: RarityChips[];
  total: number;
  canRebirth: boolean;
}

/** Copias por lote de una rareza, con `lotDiscount` copias de menos (Mejor Tasa), mínimo 1. */
export function lotSize(rarity: RarityId, lotDiscount = 0): number {
  return Math.max(MIN_LOT_COPIES, LOTS[rarity].copies - lotDiscount);
}

/** Fichas del inventario (`cats`: copias de cada gato). `lotDiscount`: Mejor Tasa. */
export function chipsFromInventory(
  cats: Readonly<Record<string, number>>,
  lotDiscount = 0,
): ChipsSummary {
  const byRarity = RARITY_IDS.map((rarity): RarityChips => {
    const size = lotSize(rarity, lotDiscount);
    const perLot = LOTS[rarity].chips;
    const species = catsOfRarity(rarity).map((cat): SpeciesChips => {
      const copies = cats[cat.id] ?? 0;
      const lots = Math.floor(copies / size);
      return {
        catId: cat.id,
        copies,
        lots,
        chips: lots * perLot,
        toNextLot: size - (copies % size),
      };
    });
    const lots = species.reduce((sum, s) => sum + s.lots, 0);
    const owned = species.filter((s) => s.copies > 0).length;
    const fullSet = species.length > 0 && owned === species.length;
    const chips = Math.floor(lots * perLot * (fullSet ? 1 + SET_BONUS : 1));
    return { rarity, lotSize: size, lots, owned, fullSet, chips, species };
  });
  const total = byRarity.reduce((sum, r) => sum + r.chips, 0);
  return { byRarity, total, canRebirth: total >= MIN_CHIPS_TO_REBIRTH };
}

/** El canje de una partida, con la Mejor Tasa que tenga comprada. */
export function chipsOf(state: GameState): ChipsSummary {
  return chipsFromInventory(state.cats, vipModifiers(state.vip).lotDiscount);
}

export interface RebirthResult {
  state: GameState;
  /** Fichas que dio el canje. */
  chips: number;
}

/**
 * Renacer: canjea el inventario por fichas y empieza una partida nueva. `null` si el canje no
 * llega al mínimo. No cambia `state` (devuelve uno nuevo).
 *
 * - Se pierde: dinero, barra, huevos del piso, nivel de Mamá, inventario, mejoras, habilidades,
 *   buffs, "Todo al Rojo", las esperas de las mesas y las jugadas del casino sin cobrar (su dinero
 *   era de la partida que termina).
 * - Se conserva: fichas, Árbol Cósmico, Catdex, logros, estadísticas, ajustes, lo pagado de la deuda,
 *   las lecciones ya vistas, las jugadas gratis del Crupier y los giros gratis de la Rueda sin usar (con
 *   el giro en curso, si lo hay).
 * - La partida nueva empieza con el dinero del Capital Inicial.
 * - El primero abre la Sala VIP: el Rasca y Gana de regalo, con una jugada gratis esperando.
 */
export function rebirthState(state: GameState): RebirthResult | null {
  const summary = chipsOf(state);
  if (!summary.canRebirth) return null;
  const chips = summary.total;
  const giftNode = getTable(REBIRTH_GIFT_TABLE).vip;
  const gifted = (state.vip[giftNode] ?? 0) === 0;
  const fresh = createInitialState(state.settings.lang, state.settings.reduceEffects);
  const next: GameState = {
    ...fresh,
    money: startingMoney(state.vip),
    // Los ids de huevo siguen subiendo: la presentación nunca confunde uno viejo con uno nuevo.
    nextEggId: state.nextEggId,
    catdex: structuredClone(state.catdex),
    achievements: [...state.achievements],
    lessons: [...state.lessons],
    introSeen: state.introSeen,
    endingSeen: state.endingSeen,
    debt: { ...state.debt },
    freeSpins: state.freeSpins,
    wheelResult: state.wheelResult,
    freePlays: gifted
      ? { ...state.freePlays, [REBIRTH_GIFT_TABLE]: (state.freePlays[REBIRTH_GIFT_TABLE] ?? 0) + 1 }
      : { ...state.freePlays },
    chips: state.chips + chips,
    vip: { ...state.vip, [giftNode]: 1 },
    stats: {
      ...state.stats,
      rebirths: state.stats.rebirths + 1,
      chipsEarned: state.stats.chipsEarned + chips,
    },
    settings: { ...state.settings, volume: { ...state.settings.volume } },
  };
  return { state: next, chips };
}
