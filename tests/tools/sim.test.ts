import { describe, expect, it } from 'vitest';
import { simulate } from '../../tools/lib/sim';

describe('simulador de balance (npm run sim)', () => {
  it('es repetible: misma semilla, mismos momentos y compras', () => {
    const a = simulate({ seed: 7, minutes: 3 });
    const b = simulate({ seed: 7, minutes: 3 });
    expect(a.milestones).toEqual(b.milestones);
    expect(a.purchases).toEqual(b.purchases);
  });

  it('juega de verdad: cae un huevo, compra algo y saca fotos por minuto', () => {
    const r = simulate({ seed: 1, minutes: 6 });
    expect(r.milestones.firstEgg).not.toBeNull();
    expect(r.milestones.firstEgg!).toBeLessThan(10);
    expect(r.purchases.length).toBeGreaterThan(0);
    expect(r.snapshots.map((s) => s.minute)).toEqual([5]);
    expect(r.final.state.stats.eggsOpened).toBeGreaterThan(10);
  });

  it('reparte todo el dinero ganado entre sus orígenes', () => {
    const r = simulate({ seed: 2, minutes: 20, rebirths: 1 });
    const run = r.runs[0]!;
    const total = Object.values(run.sources).reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(0);
    expect(Math.min(...Object.values(run.sources))).toBeGreaterThanOrEqual(0);
    expect(run.sources.eggs / total).toBeGreaterThan(0.2);
    expect(run.longestGap).toBeGreaterThan(0);
    expect(run.purchases).toBeGreaterThan(20);
  });
});
