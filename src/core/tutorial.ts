/**
 * A qué lección del Crupier le toca (docs/GDD.md §12b). Funciones puras: miran el estado y no saben
 * nada de la pantalla. `state.lessons` guarda las que ya se vieron, y sobrevive al renacer.
 */
import { ABILITIES } from '../data/abilities.ts';
import {
  DEBT_LESSON_EGGS,
  FIRST_UPGRADE,
  LESSONS,
  NOTE_LESSONS,
  type Lesson,
  type LessonId,
  type LessonPlace,
  type StepEnd,
} from '../data/tutorial.ts';
import { TABLES } from '../data/minigames.ts';
import { getUpgrade } from '../data/upgrades.ts';
import { chipsOf } from './rebirth.ts';
import type { GameState } from './state.ts';
import { quoteUpgrade } from './upgrades.ts';

/**
 * - `waiting`: todavía no llegó su momento.
 * - `ready`: le toca.
 * - `past`: el jugador ya lo descubrió por su cuenta; no hace falta explicárselo.
 */
export type LessonTiming = 'waiting' | 'ready' | 'past';

const CHEAPEST_ABILITY = Math.min(...ABILITIES.map((a) => a.price));

function canBuyFirstUpgrade(state: GameState): boolean {
  const def = getUpgrade(FIRST_UPGRADE);
  return def !== undefined && quoteUpgrade(def, 0, state.money, 1).affordable;
}

export function lessonTiming(state: GameState, id: LessonId): LessonTiming {
  const { stats } = state;
  switch (id) {
    case 'mom':
      return stats.eggsDropped > 0 ? 'past' : 'ready';
    case 'egg':
      if (stats.eggsOpened > 0) return 'past';
      return state.eggs.length > 0 ? 'ready' : 'waiting';
    case 'upgrade':
      if (stats.rebirths > 0 || Object.values(state.upgrades).some((n) => n > 0)) return 'past';
      return canBuyFirstUpgrade(state) ? 'ready' : 'waiting';
    case 'debt':
      if (state.debt.notes > 0 || state.debt.paid.gt(0)) return 'past';
      return stats.eggsOpened >= DEBT_LESSON_EGGS ? 'ready' : 'waiting';
    case 'note1':
    case 'note2':
    case 'note3':
    case 'note4':
    case 'note5':
      return state.debt.notes > NOTE_LESSONS.indexOf(id) ? 'ready' : 'waiting';
    case 'free':
      return state.endingSeen ? 'ready' : 'waiting';
    case 'abilities':
      if (Object.keys(state.abilities).length > 0) return 'past';
      return state.money.gte(CHEAPEST_ABILITY) ? 'ready' : 'waiting';
    case 'rebirth':
      if (stats.rebirths > 0) return 'past';
      return chipsOf(state).canRebirth ? 'ready' : 'waiting';
    case 'tree':
      // Se da adentro del Árbol: con entrar alcanza.
      return 'ready';
    case 'lounge':
      return TABLES.some((table) => (state.vip[table.vip] ?? 0) > 0) ? 'ready' : 'waiting';
  }
}

/** La lección que toca en ese lugar, o `null`. */
export function nextLesson(state: GameState, place: LessonPlace): Lesson | null {
  return (
    LESSONS.find(
      (l) =>
        l.place === place && !state.lessons.includes(l.id) && lessonTiming(state, l.id) === 'ready',
    ) ?? null
  );
}

/** ¿El jugador ya hizo lo que pide el paso? (`click` y `shopOpen` son de la pantalla: los mira ella). */
export function stepDone(state: GameState, until: StepEnd): boolean {
  switch (until) {
    case 'eggDropped':
      return state.stats.eggsDropped > 0;
    case 'eggOpened':
      return state.stats.eggsOpened > 0;
    case 'upgradeBought':
      return (state.upgrades[FIRST_UPGRADE] ?? 0) > 0;
    case 'click':
    case 'shopOpen':
      return false;
  }
}
