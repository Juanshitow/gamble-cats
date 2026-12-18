/**
 * Tienda VIP (docs/GDD.md §7.4): costos en fichas y lo que suman sus niveles. Funciones puras: el
 * estado lo cambia core/game.ts al comprar.
 */
import Decimal from 'break_eternity.js';
import {
  SEED_MONEY_BASE,
  SEED_MONEY_GROWTH,
  VIP_UPGRADES,
  getVip,
  type VipDef,
  type VipEffect,
} from '../data/vip.ts';
import { clicksRequired } from './economy.ts';
import type { GameState } from './state.ts';
import { upgradeModifiers, type Modifiers } from './upgrades.ts';

/** Fichas que cuesta pasar del nivel `level` al siguiente: base × crecimiento^nivel, hacia arriba. */
export function vipCost(def: VipDef, level: number): number {
  // El redondeo evita que un error de coma flotante (80.0000001) cobre una ficha de más.
  return Math.ceil(Number((def.baseCost * def.costGrowth ** level).toFixed(6)));
}

export interface VipQuote {
  cost: number;
  affordable: boolean;
  /** Ya está en el nivel máximo. */
  maxed: boolean;
}

/** Lo que costaría el próximo nivel (la Tienda VIP compra de a uno). */
export function quoteVip(def: VipDef, level: number, chips: number): VipQuote {
  if (level >= def.maxLevel) return { cost: 0, affordable: false, maxed: true };
  const cost = vipCost(def, level);
  return { cost, affordable: chips >= cost, maxed: false };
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
}

export function vipModifiers(levels: Readonly<Record<string, number>>): VipModifiers {
  let moneyMult = new Decimal(1);
  let luck = 0;
  let barMult = 1;
  let lotDiscount = 0;
  let autoOpen = false;
  let cosmic = false;
  for (const def of VIP_UPGRADES) {
    const level = levels[def.id] ?? 0;
    if (level <= 0) continue;
    switch (def.effect) {
      case 'moneyMult':
        moneyMult = moneyMult.mul(Decimal.pow(def.perLevel, level));
        break;
      case 'luck':
        luck += def.perLevel * level;
        break;
      case 'barMult':
        barMult *= def.perLevel ** level;
        break;
      case 'lotDiscount':
        lotDiscount += def.perLevel * level;
        break;
      case 'autoOpen':
        autoOpen = true;
        break;
      case 'cosmic':
        cosmic = true;
        break;
      case 'seedMoney':
        break;
    }
  }
  return { moneyMult, luck, barMult, lotDiscount, autoOpen, cosmic };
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

/** Los modificadores de la Tienda con los del VIP encima (dinero, suerte y barra). */
export function withVip(mods: Modifiers, vip: VipModifiers): Modifiers {
  return {
    ...mods,
    moneyMult: mods.moneyMult.mul(vip.moneyMult),
    luck: mods.luck + vip.luck,
    barMult: mods.barMult * vip.barMult,
  };
}

/**
 * El número que le importa al jugador de cada efecto VIP (para "ahora → siguiente"):
 * - moneyMult: multiplicador de dinero · luck: niveles de suerte que da
 * - seedMoney: dinero inicial · barMult: clicks que pide la barra ahora (con todo lo demás)
 * - lotDiscount: copias de menos por lote · autoOpen / cosmic: 1 si está comprado
 */
export function vipStat(state: GameState, def: VipDef, level: number): number | Decimal {
  const levels = { ...state.vip, [def.id]: level };
  const mods = vipModifiers(levels);
  switch (def.effect) {
    case 'moneyMult':
      return Decimal.pow(def.perLevel, level);
    case 'luck':
      return def.perLevel * level;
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
