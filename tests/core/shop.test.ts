import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { clicksRequired } from '../../src/core/economy';
import { previewUpgrade } from '../../src/core/shop';
import { createInitialState } from '../../src/core/state';
import { getUpgrade } from '../../src/data/upgrades';

const num = (v: number | Decimal) => (v instanceof Decimal ? v.toNumber() : v);

describe('vista previa de la Tienda (actual → siguiente)', () => {
  it('Patitas Fuertes: progreso por click 1 → 2, y con x10 → 11', () => {
    const state = createInitialState();
    expect(previewUpgrade(state, 'strong_paws', 1)).toMatchObject({ before: 1, after: 2 });
    expect(previewUpgrade(state, 'strong_paws', 10)).toMatchObject({ before: 1, after: 11 });
  });

  it('Barra Exprés muestra los clicks que pide la barra', () => {
    const state = createInitialState();
    state.momLevel = 5;
    const p = previewUpgrade(state, 'express_bar', 1)!;
    expect(p.before).toBe(clicksRequired(5));
    expect(p.after).toBe(clicksRequired(5, 0.93));
  });

  it('Leche de Oro multiplica (Decimal) y Toque de Midas sube la probabilidad de dorado', () => {
    const state = createInitialState();
    state.upgrades.golden_milk = 2;
    const milk = previewUpgrade(state, 'golden_milk', 1)!;
    expect(num(milk.before)).toBeCloseTo(1.25 ** 2, 10);
    expect(num(milk.after)).toBeCloseTo(1.25 ** 3, 10);
    const midas = previewUpgrade(state, 'midas_touch', 1)!;
    expect(num(midas.before)).toBeCloseTo(1 / 64, 10);
    expect(num(midas.after)).toBeCloseTo(1.15 / 64, 10);
  });

  it('no pasa del nivel máximo', () => {
    const state = createInitialState();
    const def = getUpgrade('extra_nest')!;
    state.upgrades.extra_nest = def.maxLevel - 1;
    expect(previewUpgrade(state, 'extra_nest', 10)).toMatchObject({
      before: def.maxLevel,
      after: def.maxLevel + 1,
    });
    expect(previewUpgrade(state, 'no_existe', 1)).toBeNull();
  });

  it('Racha Gatuna muestra el multiplicador con el combo al máximo', () => {
    const state = createInitialState();
    const p = previewUpgrade(state, 'cat_streak', 1)!;
    expect(p.before).toBe(1);
    expect(p.after).toBeCloseTo(1.2, 10);
  });
});
