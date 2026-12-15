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
});
