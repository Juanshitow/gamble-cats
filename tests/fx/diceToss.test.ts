import { describe, expect, it } from 'vitest';
import { SUSPENSE_ARCS, TOSS_ARCS, tossAt, type Toss } from '../../src/fx/diceToss';

const toss: Toss = {
  from: { x: 120, y: 0 },
  to: { x: 98, y: 40 },
  start: 100,
  land: 700,
  peak: 30,
  arcs: TOSS_ARCS,
};

describe('el vuelo de un dado', () => {
  it('no se ve antes de salir y termina quieto justo en su lugar', () => {
    expect(tossAt(toss, 50).phase).toBe('hidden');
    expect(tossAt(toss, 700)).toMatchObject({ x: 98, y: 40, z: 0, phase: 'still', hits: 3 });
    expect(tossAt(toss, 9999)).toMatchObject({ x: 98, y: 40, phase: 'still' });
  });

  it.each([
    { name: 'normal', arcs: TOSS_ARCS },
    { name: 'con suspenso', arcs: SUSPENSE_ARCS },
    { name: 'con Reducir efectos', arcs: [1] },
  ])('$name: nunca se hunde en el tapete ni sube de más', ({ arcs }) => {
    let hits = 0;
    for (let ms = 100; ms < 700; ms += 5) {
      const v = tossAt({ ...toss, arcs }, ms);
      expect(v.z).toBeGreaterThanOrEqual(0);
      expect(v.z).toBeLessThanOrEqual(30.001);
      expect(v.hits).toBeGreaterThanOrEqual(hits);
      hits = v.hits;
    }
    expect(hits).toBe(arcs.length - 1);
  });

  it('cada rebote es más bajo y en el último ya muestra su número', () => {
    const tops = [0, 0, 0];
    for (let ms = 100; ms < 700; ms++) {
      const v = tossAt(toss, ms);
      tops[v.hits] = Math.max(tops[v.hits] ?? 0, v.z);
      expect(v.phase).toBe(v.hits === 2 ? 'settling' : 'rolling');
    }
    expect(tops[0]).toBeGreaterThan(tops[1]! * 2);
    expect(tops[1]).toBeGreaterThan(tops[2]! * 2);
  });
});
