import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { achievementMult, conditionMet, newAchievements } from '../../src/core/achievements';
import { createGame } from '../../src/core/game';
import { createRng } from '../../src/core/rng';
import { createInitialState } from '../../src/core/state';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import { CATS } from '../../src/data/cats';

describe('logros (GDD §12)', () => {
  it('están los 21 del GDD, sin ids repetidos', () => {
    expect(ACHIEVEMENTS).toHaveLength(21);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(21);
  });

  it('cada logro suma +2% de dinero (se suman, no se multiplican)', () => {
    expect(achievementMult(0)).toBe(1);
    expect(achievementMult(10)).toBeCloseTo(1.2, 10);
  });

  it('partida nueva: ninguno; los "Próximamente" nunca se cumplen', () => {
    const s = createInitialState();
    expect(newAchievements(s)).toEqual([]);
    for (const a of ACHIEVEMENTS.filter((x) => x.condition.kind === 'comingSoon')) {
      expect(conditionMet(s, a.condition)).toBe(false);
    }
  });

  it('condiciones: huevos, rareza, variante, Catdex, dinero y combo', () => {
    const s = createInitialState();
    s.stats.eggsOpened = 100;
    s.catdex.magnate = { seenGolden: true, seenHolo: false }; // Épico
    s.stats.moneyEarned = new Decimal(1e9);
    s.stats.maxCombo = 50;
    expect(newAchievements(s)).toEqual([
      'first_egg',
      'eggs_100',
      'first_epic',
      'first_golden',
      'money_1m',
      'money_1b',
      'combo_50',
    ]);
    for (const cat of CATS.slice(0, Math.ceil(CATS.length / 2))) {
      s.catdex[cat.id] = { seenGolden: false, seenHolo: false };
    }
    expect(newAchievements(s)).toContain('catdex_half');
    expect(newAchievements(s)).not.toContain('catdex_full');
  });

  it('el juego los anota una sola vez, avisa y suben el dinero', () => {
    const game = createGame(createInitialState('es'), createRng(1));
    const unlocked: string[] = [];
    game.events.on('achievement:unlocked', (e) => unlocked.push(e.id));
    game.state.eggs.push({
      id: game.state.nextEggId++,
      rarity: 'common',
      variant: 'normal',
      catId: 'michi_pan',
      tapsLeft: 1,
      moneyMult: 1,
      fat: false,
    });
    game.tapEgg(game.state.eggs[0]!.id);
    expect(unlocked).toEqual(['first_egg']);
    expect(game.state.achievements).toEqual(['first_egg']);
    expect(game.achievementMult()).toBeCloseTo(1.02, 10);
    game.state.eggs.push({
      id: game.state.nextEggId++,
      rarity: 'common',
      variant: 'normal',
      catId: 'michi_pan',
      tapsLeft: 1,
      moneyMult: 1,
      fat: false,
    });
    game.tapEgg(game.state.eggs[0]!.id);
    expect(unlocked).toEqual(['first_egg']);
  });
});
