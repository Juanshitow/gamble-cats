/**
 * Árbol Cósmico (docs/GDD.md §7.4): mejoras permanentes. Se pagan con fichas y sobreviven al renacer.
 *
 * Es un árbol con cuatro ramas, una por palo de la baraja: ♦ dinero, ♠ clicks, ♥ huevos y ♣ suerte.
 * Cada rama nace de una raíz junto a la ruleta del Árbol Cósmico; un nodo se puede comprar cuando su
 * `parent` tiene al menos un nivel.
 *
 * Añadir una = un objeto aquí + sus textos `vip.<id>.name` y `.desc` en i18n + su ícono `vip_<id>`
 * en art/sprites/vip.ts + su lugar en art/backgrounds/vipLayout.ts. Un efecto de tipo nuevo necesita
 * código en src/core/vip.ts (con su test).
 *
 * Las mesas del casino (Hito 8, data/minigames.ts) son la punta de cada rama. Un nodo que todavía no
 * llegó se ve con candado y "Próximamente" (VIP_COMING_SOON; con el Blackjack ya no queda ninguno).
 */
import type { RarityId } from './rarities.ts';

export type VipEffect =
  /** × dinero de cada gato (multiplicativo: perLevel por nivel). */
  | 'moneyMult'
  /** + perLevel niveles de suerte. */
  | 'luck'
  /** Cada partida empieza con SEED_MONEY_BASE × SEED_MONEY_GROWTH^nivel de dinero. */
  | 'seedMoney'
  /** × clicks que pide la barra (multiplicativo: perLevel por nivel). */
  | 'barMult'
  /** − perLevel copias por lote del canje (como mucho hasta MIN_LOT_COPIES). */
  | 'lotDiscount'
  /** Los huevos hasta AUTO_OPEN_MAX_RARITY se abren solos tras AUTO_OPEN_MS en el piso. */
  | 'autoOpen'
  /** Desbloquea la rareza Cósmica. */
  | 'cosmic'
  // Versiones permanentes de efectos de la Tienda (se suman a los de la partida):
  /** + perLevel progreso por click. */
  | 'clickPower'
  /** × probabilidad de dorado (multiplicativo). */
  | 'goldenMult'
  /** + perLevel probabilidad (0–1) de un huevo de más cada vez que se llena la barra. */
  | 'eggChance'
  /** + perLevel probabilidad de crítico (0–1). */
  | 'critChance'
  /** + perLevel al combo máximo. */
  | 'comboMax'
  /** + perLevel clicks automáticos por segundo desde el principio. */
  | 'autoClicks'
  /** + perLevel rarezas que se abren pasando el mouse (como la Patita Barredora). */
  | 'sweepRarities'
  /** × frecuencia de la Ficha Dorada (multiplicativo). */
  | 'chipFrequency'
  /** × frecuencia de las visitas del Crupier (multiplicativo). */
  | 'dealerFrequency'
  /** Abre una mesa del casino (cuál: `vip` en data/minigames.ts). */
  | 'table'
  /** + perLevel al multiplicador del tope de las apuestas (Bolsillos Profundos). */
  | 'betCap'
  /** + perLevel de propina sobre lo que devuelven las mesas (Crupier Amigo: 0,02 = +2%). */
  | 'tableTip';

/** Las ramas del árbol: ♦ dinero, ♠ clicks y críticos, ♥ huevos y mutaciones, ♣ suerte y eventos. */
export type VipSuit = 'diamonds' | 'spades' | 'hearts' | 'clubs';
export const VIP_SUITS: readonly VipSuit[] = ['diamonds', 'spades', 'hearts', 'clubs'];
/** Dónde va un nodo: en la rama de un palo o en el cero verde de la ruleta (la Ruleta, sin rama). */
export type VipGroup = VipSuit | 'zero';

export interface VipDef {
  id: string;
  suit: VipGroup;
  /** Nodo que hay que tener (nivel ≥ 1) para poder comprar este. Sin `parent`: raíz de su rama. */
  parent?: string;
  /** Además, cuántas mesas del casino hay que tener abiertas (el cero verde pide 2). */
  tables?: number;
  /** No se compra: llega con el primer renacer (REBIRTH_GIFT_TABLE). */
  gift?: true;
  effect: VipEffect;
  /** Lo que suma o multiplica cada nivel (en seedMoney, autoOpen, cosmic y table no se usa). */
  perLevel: number;
  /** Costo en fichas del primer nivel. El nivel `n` (desde 0) cuesta `baseCost × costGrowth^n`. */
  baseCost: number;
  costGrowth: number;
  /** Nivel máximo; `Infinity` = sin tope. */
  maxLevel: number;
}

/** Mesas abiertas que pide el cero verde (la Ruleta) para poder comprarse. */
export const ROULETTE_TABLES_NEEDED = 2;

/** Capital Inicial: la partida empieza con 100 × 10^nivel (Nv. 1 = $1K … Nv. 10 = $1T). */
export const SEED_MONEY_BASE = 100;
export const SEED_MONEY_GROWTH = 10;

/** Abrelatas: un huevo se abre solo tras estar esto en el piso… */
export const AUTO_OPEN_MS = 3000;
/**
 * …si su rareza es como mucho esta. Del Legendario para arriba siempre esperan tu click: su
 * secuencia es el premio (decidido 2026-12-18, como la Patita Barredora con el Épico).
 */
export const AUTO_OPEN_MAX_RARITY: RarityId = 'epic';

/** Mejor Tasa nunca baja un lote de esto. */
export const MIN_LOT_COPIES = 1;

/**
 * Por rama, de la raíz hacia afuera. Precios para la escala de ~150+ fichas por renacer (Hito 7);
 * se ajustan con `npm run sim`. El camino entero hasta cada mesa cuesta 150 (MIN_CHIPS_TO_REBIRTH):
 * yendo directo, cada renacer alcanza para una mesa nueva.
 */
export const VIP_UPGRADES: readonly VipDef[] = [
  // ♦ Dinero
  {
    id: 'feline_legacy',
    suit: 'diamonds',
    effect: 'moneyMult',
    perLevel: 1.5,
    baseCost: 60,
    costGrowth: 2,
    maxLevel: Infinity,
  },
  {
    id: 'seed_money',
    suit: 'diamonds',
    parent: 'feline_legacy',
    effect: 'seedMoney',
    perLevel: 1,
    baseCost: 20,
    costGrowth: 2.5,
    maxLevel: 10,
  },
  {
    id: 'better_rate',
    suit: 'diamonds',
    parent: 'feline_legacy',
    effect: 'lotDiscount',
    perLevel: 1,
    baseCost: 100,
    costGrowth: 3,
    maxLevel: 5,
  },
  {
    id: 'high_roller',
    suit: 'diamonds',
    parent: 'better_rate',
    effect: 'moneyMult',
    perLevel: 2,
    baseCost: 300,
    costGrowth: 3,
    maxLevel: 5,
  },
  {
    id: 'deep_pockets',
    suit: 'diamonds',
    parent: 'high_roller',
    effect: 'betCap',
    perLevel: 0.5,
    baseCost: 120,
    costGrowth: 2,
    maxLevel: 4,
  },
  {
    id: 'slots_table',
    suit: 'diamonds',
    parent: 'seed_money',
    effect: 'table',
    perLevel: 1,
    baseCost: 70,
    costGrowth: 1,
    maxLevel: 1,
  },
  // ♠ Clicks y críticos. Mamá Veterana (rediseñada el 2026-12-18): con la barra ×1.6 por nivel de
  // Mamá, empezar con niveles de más hacía la partida más lenta. Es una Barra Exprés que no se pierde.
  {
    id: 'veteran_mom',
    suit: 'spades',
    effect: 'barMult',
    perLevel: 0.9,
    baseCost: 40,
    costGrowth: 2.2,
    maxLevel: 10,
  },
  {
    id: 'feline_strength',
    suit: 'spades',
    parent: 'veteran_mom',
    effect: 'clickPower',
    perLevel: 1,
    baseCost: 50,
    costGrowth: 2,
    maxLevel: 10,
  },
  {
    id: 'sharp_claw',
    suit: 'spades',
    parent: 'veteran_mom',
    effect: 'critChance',
    perLevel: 0.02,
    baseCost: 40,
    costGrowth: 1.8,
    maxLevel: 10,
  },
  {
    id: 'inherited_paw',
    suit: 'spades',
    parent: 'feline_strength',
    effect: 'autoClicks',
    perLevel: 0.5,
    baseCost: 80,
    costGrowth: 2.2,
    maxLevel: 8,
  },
  {
    id: 'eternal_combo',
    suit: 'spades',
    parent: 'sharp_claw',
    effect: 'comboMax',
    perLevel: 10,
    baseCost: 30,
    costGrowth: 2.5,
    maxLevel: 5,
  },
  {
    id: 'blackjack_table',
    suit: 'spades',
    parent: 'eternal_combo',
    effect: 'table',
    perLevel: 1,
    baseCost: 40,
    costGrowth: 1,
    maxLevel: 1,
  },
  // ♥ Huevos y mutaciones
  {
    id: 'generous_nest',
    suit: 'hearts',
    effect: 'eggChance',
    perLevel: 0.2,
    baseCost: 50,
    costGrowth: 2.2,
    maxLevel: 5,
  },
  {
    id: 'golden_glow',
    suit: 'hearts',
    parent: 'generous_nest',
    effect: 'goldenMult',
    perLevel: 1.25,
    baseCost: 40,
    costGrowth: 2,
    maxLevel: 10,
  },
  {
    id: 'auto_opener',
    suit: 'hearts',
    parent: 'generous_nest',
    effect: 'autoOpen',
    perLevel: 1,
    baseCost: 150,
    costGrowth: 1,
    maxLevel: 1,
  },
  {
    id: 'inherited_sweep',
    suit: 'hearts',
    parent: 'auto_opener',
    effect: 'sweepRarities',
    perLevel: 1,
    baseCost: 60,
    costGrowth: 4,
    maxLevel: 3,
  },
  {
    id: 'scratch_table',
    suit: 'hearts',
    parent: 'golden_glow',
    gift: true,
    effect: 'table',
    perLevel: 1,
    baseCost: 0,
    costGrowth: 1,
    maxLevel: 1,
  },
  // ♣ Suerte y eventos
  {
    id: 'born_lucky',
    suit: 'clubs',
    effect: 'luck',
    perLevel: 2,
    baseCost: 40,
    costGrowth: 2,
    maxLevel: 20,
  },
  {
    id: 'golden_lure',
    suit: 'clubs',
    parent: 'born_lucky',
    effect: 'chipFrequency',
    perLevel: 1.15,
    baseCost: 40,
    costGrowth: 2,
    maxLevel: 10,
  },
  {
    id: 'regular_client',
    suit: 'clubs',
    parent: 'born_lucky',
    effect: 'dealerFrequency',
    perLevel: 1.15,
    baseCost: 50,
    costGrowth: 2.2,
    maxLevel: 8,
  },
  {
    id: 'telescope',
    suit: 'clubs',
    parent: 'golden_lure',
    effect: 'cosmic',
    perLevel: 1,
    baseCost: 400,
    costGrowth: 1,
    maxLevel: 1,
  },
  {
    id: 'dice_table',
    suit: 'clubs',
    parent: 'regular_client',
    effect: 'table',
    perLevel: 1,
    baseCost: 60,
    costGrowth: 1,
    maxLevel: 1,
  },
  {
    id: 'friendly_dealer',
    suit: 'clubs',
    parent: 'dice_table',
    effect: 'tableTip',
    perLevel: 0.02,
    baseCost: 120,
    costGrowth: 2,
    maxLevel: 5,
  },
  // 0 El cero verde de la ruleta: la Ruleta, que se abre al tener 2 mesas.
  {
    id: 'roulette_table',
    suit: 'zero',
    tables: ROULETTE_TABLES_NEEDED,
    effect: 'table',
    perLevel: 1,
    baseCost: 150,
    costGrowth: 1,
    maxLevel: 1,
  },
];

/** Las mesas del casino (Hito 8): la punta de cada rama, con candado hasta que lleguen. */
export interface VipSoonDef {
  id: string;
  suit: VipSuit;
  parent: string;
}

export const VIP_COMING_SOON: readonly VipSoonDef[] = [];

/** El nodo padre de cualquier nodo del árbol (también de las mesas que todavía no llegaron). */
export function vipParent(id: string): string | undefined {
  return getVip(id)?.parent ?? VIP_COMING_SOON.find((s) => s.id === id)?.parent;
}

const BY_ID = new Map(VIP_UPGRADES.map((v) => [v.id, v]));

export function getVip(id: string): VipDef | undefined {
  return BY_ID.get(id);
}
