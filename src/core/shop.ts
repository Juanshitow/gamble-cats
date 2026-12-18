/**
 * Lo que muestra la Tienda de cada mejora (docs/GDD.md §5): el valor de su efecto ahora y cómo
 * queda si compras. Funciones puras; la presentación solo les da formato.
 */
import type Decimal from 'break_eternity.js';
import { GOLDEN_CHIP } from '../data/events.ts';
import { getUpgrade, type UpgradeEffect } from '../data/upgrades.ts';
import { clicksRequired, comboMult } from './economy.ts';
import { variantChance } from './rarity.ts';
import type { GameState } from './state.ts';
import { upgradeModifiers, type Modifiers } from './upgrades.ts';
import { vipModifiers, withVip } from './vip.ts';

/**
 * El número que le importa al jugador de cada efecto:
 * - clickPower: progreso por click · barMult: clicks que pide la barra ahora
 * - moneyMult: multiplicador de dinero · goldenMult: probabilidad de dorado (0–1)
 * - eggsPerBar: huevos por barra · critChance: probabilidad de crítico (0–1) · luck: nivel de suerte
 * - comboMax: multiplicador con el combo al máximo · autoClicks: clicks automáticos por segundo
 * - sweepRarities: cuántas rarezas (desde Común) se abren pasando el mouse
 * - chipFrequency: cada cuántos segundos sale la Ficha Dorada, en promedio
 */
export function upgradeStat(
  effect: UpgradeEffect,
  mods: Modifiers,
  momLevel: number,
): number | Decimal {
  switch (effect) {
    case 'clickPower':
      return mods.clickPower;
    case 'barMult':
      return clicksRequired(momLevel, mods.barMult);
    case 'moneyMult':
      return mods.moneyMult;
    case 'goldenMult':
      return variantChance('golden', {
        luckLevel: mods.luck,
        cosmicUnlocked: false,
        goldenMult: mods.goldenMult,
      });
    case 'eggsPerBar':
      return mods.eggsPerBar;
    case 'critChance':
      return mods.critChance;
    case 'luck':
      return mods.luck;
    case 'comboMax':
      return comboMult(mods.comboMax, mods.comboMax);
    case 'autoClicks':
      return mods.autoClicks;
    case 'sweepRarities':
      return mods.sweepRarities;
    case 'chipFrequency':
      return Math.round(
        (GOLDEN_CHIP.minIntervalMs + GOLDEN_CHIP.maxIntervalMs) / 2 / 1000 / mods.chipFrequency,
      );
  }
}

export interface UpgradePreview {
  effect: UpgradeEffect;
  before: number | Decimal;
  after: number | Decimal;
}

/** El efecto de la mejora `id` ahora y después de comprar `count` niveles (sin pasar del máximo). */
export function previewUpgrade(state: GameState, id: string, count: number): UpgradePreview | null {
  const def = getUpgrade(id);
  if (!def) return null;
  const level = state.upgrades[id] ?? 0;
  const next = Math.min(def.maxLevel, level + Math.max(1, count));
  // Con el VIP encima: la suerte y los clicks de la barra son los que de verdad tendrás.
  const vip = vipModifiers(state.vip);
  const stat = (levels: Readonly<Record<string, number>>) =>
    upgradeStat(def.effect, withVip(upgradeModifiers(levels), vip), state.momLevel);
  return {
    effect: def.effect,
    before: stat(state.upgrades),
    after: stat({ ...state.upgrades, [id]: next }),
  };
}
