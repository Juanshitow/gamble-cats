/**
 * Lo que dio un premio de evento (Ficha Dorada o Rueda): la presentación lo usa para el cartel
 * ("¡Botín! +$1,2K") sin recalcular nada. El premio lo aplica core/game.ts.
 */
import type Decimal from 'break_eternity.js';
import type { RarityId } from '../data/rarities.ts';
import type { Buff } from './state.ts';

export type RewardOutcome =
  | { kind: 'buff'; buff: Buff; refreshed: boolean }
  | { kind: 'loot'; money: Decimal }
  | { kind: 'eggs'; count: number; minRarity: RarityId | null }
  | { kind: 'freeSpin'; freeSpins: number };
