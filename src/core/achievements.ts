/**
 * Logros (docs/GDD.md §12): qué condición cumple el estado y cuánto suman al dinero.
 * Funciones puras; core/game.ts las revisa después de cada acción y anota los nuevos.
 */
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MONEY_BONUS,
  type AchievementCondition,
} from '../data/achievements.ts';
import { CATS, getCat } from '../data/cats/index.ts';
import type { GameState } from './state.ts';

export function conditionMet(state: GameState, condition: AchievementCondition): boolean {
  switch (condition.kind) {
    case 'eggsOpened':
      return state.stats.eggsOpened >= condition.count;
    case 'rarity':
      return Object.keys(state.catdex).some((id) => getCat(id)?.rarity === condition.rarity);
    case 'variant': {
      const key = condition.variant === 'golden' ? 'seenGolden' : 'seenHolo';
      return Object.values(state.catdex).some((e) => e[key]);
    }
    case 'catdex':
      return Object.keys(state.catdex).length >= Math.ceil(CATS.length * condition.fraction);
    case 'moneyEarned':
      return state.stats.moneyEarned.gte(condition.amount);
    case 'maxCombo':
      return state.stats.maxCombo >= condition.count;
    case 'rebirths':
      return state.stats.rebirths >= condition.count;
    case 'jackpots':
      return state.stats.jackpots >= condition.count;
    case 'diceDoubles':
      return state.stats.diceDoubles >= condition.count;
    case 'rouletteNumbers':
      return state.stats.rouletteNumbers >= condition.count;
    case 'blackjackNaturals':
      return state.stats.blackjackNaturals >= condition.count;
    case 'comingSoon':
      return false;
  }
}

/** Logros que se cumplen ahora y todavía no estaban anotados, en el orden de la lista. */
export function newAchievements(state: GameState): string[] {
  const have = new Set(state.achievements);
  return ACHIEVEMENTS.filter((a) => !have.has(a.id) && conditionMet(state, a.condition)).map(
    (a) => a.id,
  );
}

/** Multiplicador de dinero de los logros: 1 + 2% por logro (se suman). */
export function achievementMult(count: number): number {
  return 1 + ACHIEVEMENT_MONEY_BONUS * count;
}
