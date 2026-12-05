import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import {
  REDUCED_PARTICLES,
  arcPoint,
  coinsForReveal,
  floatStyle,
  particleCount,
} from '../../src/fx/math';

describe('particleCount (Reducir efectos)', () => {
  it('sin reducir, sale todo', () => {
    expect(particleCount(12, false, createRng(1))).toBe(12);
  });

  it('reducido, sale ~30% en promedio, también en ráfagas de 1', () => {
    const rng = createRng(7);
    let total = 0;
    const runs = 10_000;
    for (let i = 0; i < runs; i++) total += particleCount(1, true, rng);
    expect(total / runs).toBeCloseTo(REDUCED_PARTICLES, 1);
    expect(particleCount(10, true, rng)).toBe(3);
  });
});

describe('arcPoint', () => {
  it('empieza y termina en los extremos y sube por encima de los dos', () => {
    const from = { x: 300, y: 200 };
    const to = { x: 20, y: 15 };
    expect(arcPoint(from, to, 40, 0)).toEqual(from);
    expect(arcPoint(from, to, 40, 1)).toEqual(to);
    const ys = Array.from({ length: 21 }, (_, i) => arcPoint(from, to, 40, i / 20).y);
    expect(Math.min(...ys)).toBeLessThan(to.y);
  });
});

describe('coinsForReveal', () => {
  it('más rareza, más monedas; las variantes suman', () => {
    expect(coinsForReveal('common', 'normal')).toBe(4);
    expect(coinsForReveal('cosmic', 'normal')).toBe(16);
    expect(coinsForReveal('common', 'golden')).toBeGreaterThan(coinsForReveal('common', 'normal'));
  });
});

describe('floatStyle', () => {
  it('el click normal es dorado; un crítico (×10) sale grande y naranja', () => {
    expect(floatStyle(1, 1)).toEqual({ color: 'gold_3', scale: 2 });
    expect(floatStyle(10, 1)).toEqual({ color: 'neon_orange', scale: 3 });
  });
});
