/**
 * Tienda VIP (docs/GDD.md §7.4): mejoras permanentes. Se pagan con fichas y sobreviven al renacer.
 *
 * Añadir una = un objeto aquí + sus textos `vip.<id>.name` y `.desc` en i18n + su ícono `vip_<id>`
 * en art/sprites/vip.ts. Un efecto de tipo nuevo necesita código en src/core/vip.ts (con su test).
 *
 * Las mesas del casino, Bolsillos Profundos y Crupier Amigo llegan con el casino (Hito 8): sin
 * minijuegos no harían nada (decidido 2026-12-18).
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
  | 'cosmic';

export interface VipDef {
  id: string;
  effect: VipEffect;
  /** Lo que suma o multiplica cada nivel (en seedMoney, autoOpen y cosmic no se usa). */
  perLevel: number;
  /** Costo en fichas del primer nivel. El nivel `n` (desde 0) cuesta `baseCost × costGrowth^n`. */
  baseCost: number;
  costGrowth: number;
  /** Nivel máximo; `Infinity` = sin tope. */
  maxLevel: number;
}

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
 * En el orden en que aparecen en la Tienda VIP. Precios del Hito 7 para la escala de ~150+ fichas
 * por renacer (los del GDD original eran para 5); se ajustan con `npm run sim`.
 */
export const VIP_UPGRADES: readonly VipDef[] = [
  {
    id: 'feline_legacy',
    effect: 'moneyMult',
    perLevel: 1.5,
    baseCost: 60,
    costGrowth: 2,
    maxLevel: Infinity,
  },
  {
    id: 'born_lucky',
    effect: 'luck',
    perLevel: 2,
    baseCost: 40,
    costGrowth: 2,
    maxLevel: 20,
  },
  {
    id: 'seed_money',
    effect: 'seedMoney',
    perLevel: 1,
    baseCost: 20,
    costGrowth: 2.5,
    maxLevel: 10,
  },
  // Mamá Veterana (rediseñada el 2026-12-18): con la barra ×1.6 por nivel de Mamá, empezar con
  // niveles de más hacía la partida más lenta. Ahora es una Barra Exprés que no se pierde.
  {
    id: 'veteran_mom',
    effect: 'barMult',
    perLevel: 0.9,
    baseCost: 40,
    costGrowth: 2.2,
    maxLevel: 10,
  },
  {
    id: 'better_rate',
    effect: 'lotDiscount',
    perLevel: 1,
    baseCost: 100,
    costGrowth: 3,
    maxLevel: 5,
  },
  {
    id: 'auto_opener',
    effect: 'autoOpen',
    perLevel: 1,
    baseCost: 150,
    costGrowth: 1,
    maxLevel: 1,
  },
  {
    id: 'telescope',
    effect: 'cosmic',
    perLevel: 1,
    baseCost: 400,
    costGrowth: 1,
    maxLevel: 1,
  },
];

const BY_ID = new Map(VIP_UPGRADES.map((v) => [v.id, v]));

export function getVip(id: string): VipDef | undefined {
  return BY_ID.get(id);
}
