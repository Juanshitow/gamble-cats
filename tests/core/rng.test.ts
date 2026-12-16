import { describe, expect, it } from 'vitest';
import { createRng, randomSeed } from '../../src/core/rng';

describe('rng', () => {
  it('con la misma semilla da la misma secuencia', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('semillas distintas dan secuencias distintas', () => {
    expect(createRng(1).next()).not.toBe(createRng(2).next());
  });

  it('next() queda en [0, 1) y se reparte parejo', () => {
    const rng = createRng(7);
    const buckets = new Array(10).fill(0);
    const n = 100_000;
    // Sin expect dentro del bucle: 200.000 expect tardaban más de 5 s con la máquina ocupada.
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = rng.next();
      min = Math.min(min, x);
      max = Math.max(max, x);
      buckets[Math.floor(x * 10)]++;
    }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThan(1);
    for (const count of buckets) expect(Math.abs(count - n / 10)).toBeLessThan(n / 100);
  });

  it('int() incluye ambos extremos', () => {
    const rng = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) seen.add(rng.int(1, 6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('weighted() respeta los pesos e ignora los de peso 0', () => {
    const rng = createRng(11);
    const counts = [0, 0, 0];
    const n = 60_000;
    for (let i = 0; i < n; i++) counts[rng.weighted([1, 0, 2])]!++;
    expect(counts[1]).toBe(0);
    expect(counts[0]! / n).toBeCloseTo(1 / 3, 1);
    expect(counts[2]! / n).toBeCloseTo(2 / 3, 1);
  });

  it('weighted() y pick() rechazan entradas imposibles', () => {
    const rng = createRng(1);
    expect(() => rng.weighted([0, 0])).toThrow();
    expect(() => rng.weighted([1, -1])).toThrow();
    expect(() => rng.pick([])).toThrow();
  });

  it('randomSeed() da un entero de 32 bits', () => {
    const seed = randomSeed();
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThan(2 ** 32);
  });
});
