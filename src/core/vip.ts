/**
 * Árbol Cósmico (docs/GDD.md §7.4): costos en fichas y lo que suman sus niveles. Funciones puras: el
 * estado lo cambia core/game.ts al comprar.
 */
import Decimal from 'break_eternity.js';
import { BET_CAP_MINUTES, TABLES } from '../data/minigames.ts';
import {
  SEED_MONEY_BASE,
  SEED_MONEY_GROWTH,
  VIP_UPGRADES,
  getVip,
  type VipDef,
  type VipEffect,
} from '../data/vip.ts';
import { SWEEP_MAX_RARITIES, clicksRequired } from './economy.ts';
import type { GameState } from './state.ts';
import { upgradeModifiers, type Modifiers } from './upgrades.ts';

/** Fichas que cuesta pasar del nivel `level` al siguiente: base × crecimiento^nivel, hacia arriba. */
export function vipCost(def: VipDef, level: number): number {
  // El redondeo evita que un error de coma flotante (80.0000001) cobre una ficha de más.
  return Math.ceil(Number((def.baseCost * def.costGrowth ** level).toFixed(6)));
}

export interface VipQuote {
  cost: number;
  /** Alcanzan las fichas y el nodo está desbloqueado. */
  affordable: boolean;
  /** Ya está en el nivel máximo. */
  maxed: boolean;
  /** Falta su nodo padre, las mesas que pide o el primer renacer. Lo que ya es tuyo nunca lo está. */
  locked: boolean;
}

/** Cuántas mesas del casino están abiertas (sin contar la del nodo `except`). */
export function tablesOwned(levels: Readonly<Record<string, number>>, except?: string): number {
  return TABLES.filter((t) => t.vip !== except && (levels[t.vip] ?? 0) > 0).length;
}

/**
 * ¿Se puede comprar? Las raíces siempre; el resto, si su padre tiene al menos un nivel. El cero
 * verde (`tables`) pide además tener abiertas esas mesas. Un regalo no se compra nunca.
 */
export function vipUnlocked(levels: Readonly<Record<string, number>>, def: VipDef): boolean {
  if (def.gift) return false;
  if (def.parent !== undefined && (levels[def.parent] ?? 0) <= 0) return false;
  return def.tables === undefined || tablesOwned(levels, def.id) >= def.tables;
}

/** Lo que costaría el próximo nivel (el Árbol Cósmico compra de a uno). */
export function quoteVip(def: VipDef, level: number, chips: number, locked = false): VipQuote {
  if (level >= def.maxLevel) return { cost: 0, affordable: false, maxed: true, locked: false };
  const cost = vipCost(def, level);
  return { cost, affordable: !locked && chips >= cost, maxed: false, locked };
}

/** Todo lo que cambian las mejoras VIP compradas. */
export interface VipModifiers {
  moneyMult: Decimal;
  luck: number;
  /** Multiplica los clicks que pide la barra (Mamá Veterana). */
  barMult: number;
  /** Copias de menos por lote en el canje (Mejor Tasa). */
  lotDiscount: number;
  /** Abrelatas comprado. */
  autoOpen: boolean;
  /** Telescopio comprado: puede salir el Cósmico. */
  cosmic: boolean;
  /** Lo que se suma a la Tienda de la partida (ver `withVip`). */
  clickPower: number;
  goldenMult: number;
  /** Probabilidad de un huevo de más por barra (se suma a los huevos por barra). */
  eggChance: number;
  critChance: number;
  comboMax: number;
  autoClicks: number;
  sweepRarities: number;
  chipFrequency: number;
  /** Divide la espera entre visitas del Crupier (Cliente Habitual). */
  dealerFrequency: number;
  /** Multiplica el tope de las apuestas (Bolsillos Profundos). */
  betCapMult: number;
  /** Propina sobre lo que devuelven las mesas: 0,1 = +10% (Crupier Amigo). */
  tableTip: number;
}

export function vipModifiers(levels: Readonly<Record<string, number>>): VipModifiers {
  let moneyMult = new Decimal(1);
  let luck = 0;
  let barMult = 1;
  let lotDiscount = 0;
  let autoOpen = false;
  let cosmic = false;
  const add = {
    clickPower: 0,
    eggChance: 0,
    critChance: 0,
    comboMax: 0,
    autoClicks: 0,
    sweep: 0,
    betCap: 0,
    tableTip: 0,
  };
  const mult = { goldenMult: 1, chipFrequency: 1, dealerFrequency: 1 };
  for (const def of VIP_UPGRADES) {
    const level = levels[def.id] ?? 0;
    if (level <= 0) continue;
    const sum = def.perLevel * level;
    const product = def.perLevel ** level;
    switch (def.effect) {
      case 'moneyMult':
        moneyMult = moneyMult.mul(Decimal.pow(def.perLevel, level));
        break;
      case 'luck':
        luck += sum;
        break;
      case 'barMult':
        barMult *= product;
        break;
      case 'lotDiscount':
        lotDiscount += sum;
        break;
      case 'autoOpen':
        autoOpen = true;
        break;
      case 'cosmic':
        cosmic = true;
        break;
      // El dinero inicial y las mesas se leen directo de los niveles.
      case 'seedMoney':
      case 'table':
        break;
      case 'clickPower':
      case 'eggChance':
      case 'critChance':
      case 'comboMax':
      case 'autoClicks':
      case 'betCap':
      case 'tableTip':
        add[def.effect] += sum;
        break;
      case 'sweepRarities':
        add.sweep += sum;
        break;
      case 'goldenMult':
      case 'chipFrequency':
      case 'dealerFrequency':
        mult[def.effect] *= product;
        break;
    }
  }
  return {
    moneyMult,
    luck,
    barMult,
    lotDiscount,
    autoOpen,
    cosmic,
    clickPower: add.clickPower,
    goldenMult: mult.goldenMult,
    eggChance: add.eggChance,
    critChance: add.critChance,
    comboMax: add.comboMax,
    autoClicks: add.autoClicks,
    sweepRarities: add.sweep,
    chipFrequency: mult.chipFrequency,
    dealerFrequency: mult.dealerFrequency,
    betCapMult: 1 + add.betCap,
    tableTip: Number(add.tableTip.toFixed(6)),
  };
}

/** Dinero con el que empieza cada partida (Capital Inicial): 100 × 10^nivel, o 0 sin comprarlo. */
export function startingMoney(levels: Readonly<Record<string, number>>): Decimal {
  let money = new Decimal(0);
  for (const def of VIP_UPGRADES) {
    const level = levels[def.id] ?? 0;
    if (def.effect === 'seedMoney' && level > 0)
      money = money.add(Decimal.pow(SEED_MONEY_GROWTH, level).mul(SEED_MONEY_BASE));
  }
  return money;
}

/**
 * Los modificadores de la Tienda con los del VIP encima. Los huevos por barra pueden quedar con
 * fracción (Nido Generoso): la parte decimal es la probabilidad de un huevo de más.
 */
export function withVip(mods: Modifiers, vip: VipModifiers): Modifiers {
  return {
    ...mods,
    moneyMult: mods.moneyMult.mul(vip.moneyMult),
    luck: mods.luck + vip.luck,
    barMult: mods.barMult * vip.barMult,
    clickPower: mods.clickPower + vip.clickPower,
    goldenMult: mods.goldenMult * vip.goldenMult,
    eggsPerBar: mods.eggsPerBar + vip.eggChance,
    critChance: Math.min(1, mods.critChance + vip.critChance),
    comboMax: mods.comboMax + vip.comboMax,
    autoClicks: mods.autoClicks + vip.autoClicks,
    sweepRarities: Math.min(SWEEP_MAX_RARITIES, mods.sweepRarities + vip.sweepRarities),
    chipFrequency: mods.chipFrequency * vip.chipFrequency,
  };
}

/**
 * El número que le importa al jugador de cada efecto VIP (para "ahora → siguiente"):
 * - moneyMult, goldenMult, chipFrequency, dealerFrequency: el multiplicador de este nodo
 * - seedMoney: dinero inicial · barMult: clicks que pide la barra ahora (con todo lo demás)
 * - los aditivos (suerte, poder de click, probabilidades, combo, auto-clicks, rarezas barridas,
 *   copias de menos por lote, propina): lo que suma este nodo · betCap: el tope en minutos de ingresos
 * - autoOpen / cosmic / table: 1 si está comprado
 */
export function vipStat(state: GameState, def: VipDef, level: number): number | Decimal {
  const levels = { ...state.vip, [def.id]: level };
  const mods = vipModifiers(levels);
  switch (def.effect) {
    case 'moneyMult':
      return Decimal.pow(def.perLevel, level);
    case 'goldenMult':
    case 'chipFrequency':
    case 'dealerFrequency':
      return def.perLevel ** level;
    case 'luck':
    case 'clickPower':
    case 'eggChance':
    case 'critChance':
    case 'comboMax':
    case 'autoClicks':
    case 'sweepRarities':
    case 'tableTip':
      return def.perLevel * level;
    case 'betCap':
      return BET_CAP_MINUTES * mods.betCapMult;
    case 'seedMoney':
      return startingMoney(levels);
    case 'barMult':
      // Lo que pide la barra con la Tienda y todo el VIP, para que coincida con la del escenario.
      return clicksRequired(
        state.momLevel,
        upgradeModifiers(state.upgrades).barMult * mods.barMult,
      );
    case 'lotDiscount':
      return def.perLevel * level;
    case 'autoOpen':
    case 'cosmic':
    case 'table':
      return level > 0 ? 1 : 0;
  }
}

export interface VipPreview {
  effect: VipEffect;
  before: number | Decimal;
  after: number | Decimal;
}

/** El efecto de la mejora VIP `id` ahora y con un nivel más (sin pasar del máximo). */
export function previewVip(state: GameState, id: string): VipPreview | null {
  const def = getVip(id);
  if (!def) return null;
  const level = state.vip[id] ?? 0;
  return {
    effect: def.effect,
    before: vipStat(state, def, level),
    after: vipStat(state, def, Math.min(def.maxLevel, level + 1)),
  };
}
