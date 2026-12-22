/**
 * Logros (docs/GDD.md §12). Cada uno da +2% de dinero para siempre (sobrevive al renacer).
 *
 * Añadir un logro = un objeto aquí + sus textos `achievement.<id>.name` y `.desc` en i18n. Una
 * condición de tipo nuevo necesita código en src/core/achievements.ts (con su test).
 */
import { DICE_MAX_DOUBLES } from './minigames.ts';
import type { RarityId } from './rarities.ts';
import type { VariantId } from './variants.ts';

/** +2% de dinero por logro. Se suman: 10 logros = ×1,20 (decidido 2026-12-16). */
export const ACHIEVEMENT_MONEY_BONUS = 0.02;

export type AchievementCondition =
  /** Huevos abiertos en total. */
  | { kind: 'eggsOpened'; count: number }
  /** Se descubrió algún gato de esta rareza. */
  | { kind: 'rarity'; rarity: RarityId }
  /** Se vio algún gato en esta variante. */
  | { kind: 'variant'; variant: Exclude<VariantId, 'normal'> }
  /** Fracción del Catdex descubierta (0–1). */
  | { kind: 'catdex'; fraction: number }
  /** Dinero ganado en total. */
  | { kind: 'moneyEarned'; amount: number }
  /** Combo más alto alcanzado. */
  | { kind: 'maxCombo'; count: number }
  /** Veces que se renació. */
  | { kind: 'rebirths'; count: number }
  /** Jackpots en la Tragamonedas (tres 7 o tres Mamás). */
  | { kind: 'jackpots'; count: number }
  /** Dobles ganados seguidos en los Dados (cobrándolos). */
  | { kind: 'diceDoubles'; count: number }
  /** Números exactos acertados en la Ruleta. */
  | { kind: 'rouletteNumbers'; count: number }
  /** Blackjacks naturales (As y figura de entrada). */
  | { kind: 'blackjackNaturals'; count: number }
  /** Depende de algo que llega en otro hito (renacer, casino): se ve como "Próximamente". */
  | { kind: 'comingSoon' };

export interface AchievementDef {
  id: string;
  condition: AchievementCondition;
}

/** En el orden en que aparecen en la lista. */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first_egg', condition: { kind: 'eggsOpened', count: 1 } },
  { id: 'eggs_100', condition: { kind: 'eggsOpened', count: 100 } },
  { id: 'eggs_10k', condition: { kind: 'eggsOpened', count: 10_000 } },
  { id: 'first_epic', condition: { kind: 'rarity', rarity: 'epic' } },
  { id: 'first_legendary', condition: { kind: 'rarity', rarity: 'legendary' } },
  { id: 'first_mythic', condition: { kind: 'rarity', rarity: 'mythic' } },
  { id: 'first_cosmic', condition: { kind: 'rarity', rarity: 'cosmic' } },
  { id: 'first_golden', condition: { kind: 'variant', variant: 'golden' } },
  { id: 'first_holo', condition: { kind: 'variant', variant: 'holo' } },
  { id: 'catdex_half', condition: { kind: 'catdex', fraction: 0.5 } },
  { id: 'catdex_full', condition: { kind: 'catdex', fraction: 1 } },
  { id: 'money_1m', condition: { kind: 'moneyEarned', amount: 1e6 } },
  { id: 'money_1b', condition: { kind: 'moneyEarned', amount: 1e9 } },
  { id: 'money_1t', condition: { kind: 'moneyEarned', amount: 1e12 } },
  { id: 'combo_50', condition: { kind: 'maxCombo', count: 50 } },
  { id: 'first_rebirth', condition: { kind: 'rebirths', count: 1 } },
  { id: 'rebirths_10', condition: { kind: 'rebirths', count: 10 } },
  { id: 'slots_jackpot', condition: { kind: 'jackpots', count: 1 } },
  { id: 'blackjack_natural', condition: { kind: 'blackjackNaturals', count: 1 } },
  { id: 'dice_doubles_5', condition: { kind: 'diceDoubles', count: DICE_MAX_DOUBLES } },
  { id: 'roulette_exact', condition: { kind: 'rouletteNumbers', count: 1 } },
];

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievement(id: string): AchievementDef | undefined {
  return BY_ID.get(id);
}
