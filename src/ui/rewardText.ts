/**
 * Textos de los premios de eventos (Ficha Dorada y Rueda): qué promete un premio antes de salir
 * ("15 min de ganancias") y qué dio cuando salió ("+$1,2K").
 */
import type { RewardOutcome } from '../core/rewards';
import type { Reward } from '../data/events';
import { t, tKey } from '../i18n';
import type { Session } from '../session';

/** Nombre del premio: "Frenesí", "Huevo Legendario"... */
export function rewardName(id: string): string {
  return tKey(`reward.${id}`);
}

/** Lo que promete el premio (para la lista de la Rueda). */
export function rewardPromise(reward: Reward): string {
  switch (reward.kind) {
    case 'buff':
      return t(reward.stat === 'money' ? 'rewardDetail.money' : 'rewardDetail.clicks', {
        mult: reward.mult,
        s: Math.round(reward.durationMs / 1000),
      });
    case 'loot':
      return t('rewardDetail.lootPromise', { min: reward.minutes });
    case 'eggs':
      return reward.minRarity
        ? t('rewardDetail.rareEgg', { rarity: t(`rarity.${reward.minRarity}`) })
        : t('rewardDetail.eggs', { n: reward.count });
    case 'freeSpin':
      return t('rewardDetail.freeSpin');
  }
}

/** Lo que dio el premio, ya cobrado. */
export function rewardResult(outcome: RewardOutcome, session: Session): string {
  switch (outcome.kind) {
    case 'buff':
      return t(outcome.buff.stat === 'money' ? 'rewardDetail.money' : 'rewardDetail.clicks', {
        mult: session.number(outcome.buff.mult),
        s: Math.round(outcome.buff.durationMs / 1000),
      });
    case 'loot':
      return `+${session.money(outcome.money)}`;
    case 'eggs':
      return outcome.minRarity
        ? t('rewardDetail.rareEgg', { rarity: t(`rarity.${outcome.minRarity}`) })
        : t('rewardDetail.eggs', { n: outcome.count });
    case 'freeSpin':
      return t('rewardDetail.freeSpin');
  }
}
