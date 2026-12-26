/**
 * Mejoras de la Tienda (docs/GDD.md §5): costos (x1 / x10 / MAX) y lo que suman sus niveles.
 * Funciones puras: el estado lo cambia core/game.ts al comprar.
 */
import Decimal from 'break_eternity.js';
import {
  MULTIPLICATIVE_EFFECTS,
  UPGRADES,
  type UpgradeDef,
  type UpgradeEffect,
} from '../data/upgrades.ts';
import {
  BASE_CLICK_POWER,
  BASE_COMBO_MAX,
  BASE_CRIT_CHANCE,
  BASE_EGGS_PER_BAR,
  SWEEP_MAX_RARITIES,
  cachedPow,
} from './economy.ts';

/** Cuántos niveles compra un click en la Tienda. */
export type BuyMode = 1 | 10 | 'max';
export const BUY_MODES: readonly BuyMode[] = [1, 10, 'max'];

/** Costo de pasar del nivel `level` al siguiente: base × crecimiento^nivel. */
export function upgradeCost(def: UpgradeDef, level: number): Decimal {
  return cachedPow(def.costGrowth, level).mul(def.baseCost);
}

/** Costo de comprar `count` niveles seguidos desde `level` (serie geométrica). */
export function bulkCost(def: UpgradeDef, level: number, count: number): Decimal {
  if (count <= 0) return new Decimal(0);
  const g = def.costGrowth;
  // base × g^nivel × (g^n − 1) / (g − 1)
  return upgradeCost(def, level)
    .mul(Decimal.pow(g, count).sub(1))
    .div(g - 1);
}

/** Niveles que se pueden pagar con `money` desde `level` (respetando el máximo). */
export function maxAffordable(def: UpgradeDef, level: number, money: Decimal): number {
  const room = def.maxLevel - level;
  if (room <= 0) return 0;
  const first = upgradeCost(def, level);
  if (money.lt(first)) return 0;
  // Despejando n de la serie: n = log_g(dinero × (g − 1) / costo + 1). La coma flotante puede
  // errar por uno: se corrige comprobando con la suma exacta.
  const g = def.costGrowth;
  const guess = money
    .mul(g - 1)
    .div(first)
    .add(1)
    .log(g)
    .floor()
    .toNumber();
  let n = Math.max(1, Math.min(room, Number.isFinite(guess) ? guess : room));
  while (n > 1 && bulkCost(def, level, n).gt(money)) n--;
  while (n < room && bulkCost(def, level, n + 1).lte(money)) n++;
  return n;
}

export interface UpgradeQuote {
  /** Niveles que se comprarían (en MAX sin dinero suficiente, 1: muestra el precio del próximo). */
  count: number;
  cost: Decimal;
  affordable: boolean;
  /** Ya está en el nivel máximo. */
  maxed: boolean;
}

/** Lo que costaría comprar con este modo (para el botón de la Tienda y para comprar). */
export function quoteUpgrade(
  def: UpgradeDef,
  level: number,
  money: Decimal,
  mode: BuyMode,
): UpgradeQuote {
  const room = def.maxLevel - level;
  if (room <= 0) return { count: 0, cost: new Decimal(0), affordable: false, maxed: true };
  const count =
    mode === 'max' ? Math.max(1, maxAffordable(def, level, money)) : Math.min(mode, room);
  const cost = bulkCost(def, level, count);
  return { count, cost, affordable: money.gte(cost), maxed: false };
}

/** Todo lo que cambian las mejoras compradas (más los valores base). */
export interface Modifiers {
  clickPower: number;
  /** Multiplica los clicks requeridos (Barra Exprés). */
  barMult: number;
  moneyMult: Decimal;
  /** Multiplica la probabilidad de dorado (Toque de Midas). */
  goldenMult: number;
  eggsPerBar: number;
  /** Probabilidad de crítico (0–1). */
  critChance: number;
  luck: number;
  comboMax: number;
  /** Clicks automáticos por segundo (Patita Mecánica). */
  autoClicks: number;
  /** Cuántas rarezas, desde Común, se abren pasando el mouse (Patita Barredora). */
  sweepRarities: number;
  /** Multiplica la frecuencia de la Ficha Dorada (Imán de Fichas). */
  chipFrequency: number;
}

/** Lo que suma (o multiplica) una mejora en este nivel. */
export function effectValue(def: UpgradeDef, level: number): number {
  return MULTIPLICATIVE_EFFECTS.has(def.effect) ? def.perLevel ** level : def.perLevel * level;
}

function total(levels: Readonly<Record<string, number>>, effect: UpgradeEffect): number {
  const mult = MULTIPLICATIVE_EFFECTS.has(effect);
  let value = mult ? 1 : 0;
  for (const def of UPGRADES) {
    if (def.effect !== effect) continue;
    const v = effectValue(def, levels[def.id] ?? 0);
    value = mult ? value * v : value + v;
  }
  return value;
}

export function upgradeModifiers(levels: Readonly<Record<string, number>>): Modifiers {
  let money = new Decimal(1);
  for (const def of UPGRADES) {
    if (def.effect === 'moneyMult') money = money.mul(cachedPow(def.perLevel, levels[def.id] ?? 0));
  }
  return {
    clickPower: BASE_CLICK_POWER + total(levels, 'clickPower'),
    barMult: total(levels, 'barMult'),
    moneyMult: money,
    goldenMult: total(levels, 'goldenMult'),
    eggsPerBar: BASE_EGGS_PER_BAR + total(levels, 'eggsPerBar'),
    critChance: Math.min(1, BASE_CRIT_CHANCE + total(levels, 'critChance')),
    luck: total(levels, 'luck'),
    comboMax: BASE_COMBO_MAX + total(levels, 'comboMax'),
    autoClicks: total(levels, 'autoClicks'),
    sweepRarities: Math.min(SWEEP_MAX_RARITIES, total(levels, 'sweepRarities')),
    chipFrequency: total(levels, 'chipFrequency'),
  };
}
