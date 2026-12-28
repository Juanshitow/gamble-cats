import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createGame } from '../../src/core/game';
import { rebirthState } from '../../src/core/rebirth';
import { createRng } from '../../src/core/rng';
import { erasedState } from '../../src/core/save';
import { createInitialState, type GameState } from '../../src/core/state';
import { lessonTiming, nextLesson, stepDone } from '../../src/core/tutorial';
import { CATS } from '../../src/data/cats';
import { ABILITIES } from '../../src/data/abilities';
import { LESSON_IDS, LESSONS, getLesson, isLessonId } from '../../src/data/tutorial';

const game = (state: GameState = createInitialState('es')) => createGame(state, createRng(7));

/** Un inventario que alcanza de sobra para renacer. */
function richInventory(s: GameState): void {
  for (const cat of CATS) s.cats[cat.id] = 60;
}

describe('el tutorial del Crupier', () => {
  it('una partida nueva: Mamá, el huevo y la primera mejora, en orden y haciéndolo de verdad', () => {
    const core = game();
    const next = (): string | null => nextLesson(core.state, 'stage')?.id ?? null;
    expect(next()).toBe('mom');

    while (core.state.eggs.length === 0) {
      expect(stepDone(core.state, 'eggDropped')).toBe(false);
      core.clickMom();
    }
    expect(stepDone(core.state, 'eggDropped')).toBe(true);
    core.finishLesson('mom');
    expect(next()).toBe('egg');

    const egg = core.state.eggs[0];
    while (core.state.eggs.length > 0) core.tapEgg(egg?.id ?? 0);
    expect(stepDone(core.state, 'eggOpened')).toBe(true);
    core.finishLesson('egg');

    core.state.money = new Decimal(7);
    expect(next()).toBeNull();
    core.state.money = new Decimal(8);
    expect(next()).toBe('upgrade');
    expect(stepDone(core.state, 'upgradeBought')).toBe(false);
    core.buyUpgrade('strong_paws', 1);
    expect(stepDone(core.state, 'upgradeBought')).toBe(true);
    core.finishLesson('upgrade');
    expect(next()).toBeNull();
  });

  it('lo que descubriste por tu cuenta no se explica', () => {
    const s = createInitialState('es');
    s.stats.eggsDropped = 1;
    s.stats.eggsOpened = 1;
    s.upgrades = { express_bar: 1 };
    s.abilities = { happy_hour: { cooldownMs: 0 } };
    s.money = new Decimal(1e9);
    for (const id of ['mom', 'egg', 'upgrade', 'abilities'] as const)
      expect(lessonTiming(s, id)).toBe('past');
    expect(nextLesson(s, 'stage')).toBeNull();
  });

  it('las visitas llegan cuando aparece cada cosa', () => {
    const s = createInitialState('es');
    s.lessons = ['mom', 'egg', 'upgrade'];
    s.introSeen = true;
    const cheapest = Math.min(...ABILITIES.map((a) => a.price));
    s.money = new Decimal(cheapest - 1);
    expect(nextLesson(s, 'stage')).toBeNull();
    s.money = new Decimal(cheapest);
    expect(nextLesson(s, 'stage')?.id).toBe('abilities');
    s.lessons.push('abilities');

    expect(nextLesson(s, 'stage')).toBeNull();
    richInventory(s);
    expect(nextLesson(s, 'stage')?.id).toBe('rebirth');

    // Después de renacer: el Árbol adentro del Árbol, y la Sala VIP en el escenario.
    const reborn = rebirthState(s)?.state;
    if (!reborn) throw new Error('tenía que poder renacer');
    expect(reborn.lessons).toEqual(['mom', 'egg', 'upgrade', 'abilities']);
    expect(reborn.introSeen).toBe(true);
    expect(lessonTiming(reborn, 'rebirth')).toBe('past');
    expect(nextLesson(reborn, 'tree')?.id).toBe('tree');
    expect(nextLesson(reborn, 'stage')?.id).toBe('lounge');
  });

  it('saltar una no salta las siguientes, y ninguna se repite', () => {
    const core = game();
    core.finishLesson('mom');
    core.finishLesson('mom');
    expect(core.state.lessons).toEqual(['mom']);
    expect(nextLesson(core.state, 'stage')).toBeNull();
    while (core.state.eggs.length === 0) core.clickMom();
    expect(nextLesson(core.state, 'stage')?.id).toBe('egg');
  });

  it('borrar la partida trae de vuelta al Crupier', () => {
    const s = createInitialState('es');
    s.lessons = [...LESSON_IDS];
    expect(nextLesson(erasedState(s), 'stage')?.id).toBe('mom');
  });

  it('la intro vista sobrevive al renacer; al borrar la partida, vuelve a salir', () => {
    const core = createGame(createInitialState('es'), createRng(1));
    expect(core.state.introSeen).toBe(false);
    core.finishIntro();
    expect(core.state.introSeen).toBe(true);
    expect(erasedState(core.state).introSeen).toBe(false);
  });

  it('los datos: ids únicos, y el último paso nunca deja al jugador sin salida', () => {
    expect(new Set(LESSON_IDS).size).toBe(LESSONS.length);
    for (const lesson of LESSONS) {
      expect(lesson.steps.length).toBeGreaterThan(0);
      expect(getLesson(lesson.id)).toBe(lesson);
      // Lo que se pide hacer tiene que estar iluminado: es lo único que se puede clickear.
      for (const step of lesson.steps) if (step.until !== 'click') expect(step.focus).toBeDefined();
    }
    expect(isLessonId('mom')).toBe(true);
    expect(isLessonId('poker')).toBe(false);
  });
});
