import { describe, expect, it } from 'vitest';
import { RARITY_IDS } from '../src/data/rarities';
import { CARD_POP_MS, revealTier } from '../src/data/reveal';

// Secuencias de revelación (GDD §9.2): cuanto más rara, más larga y con más efectos.

describe('secuencias de revelación', () => {
  it('cada rareza tarda más que la anterior', () => {
    const times = RARITY_IDS.map((id) => revealTier(id).cardAtMs);
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1] as number);
  });

  it('duran lo que dice el GDD (último toque → tarjeta completa)', () => {
    const total = (id: (typeof RARITY_IDS)[number]): number =>
      revealTier(id).cardAtMs + CARD_POP_MS;
    expect(total('common')).toBe(400);
    expect(total('legendary')).toBe(2500);
    expect(total('cosmic')).toBe(5000);
  });

  it('las rarezas altas se rompen en el centro, antes de que salga la tarjeta', () => {
    for (const id of RARITY_IDS) {
      const tier = revealTier(id);
      if (!tier.center) continue;
      expect(tier.burstAtMs).toBeGreaterThan(0);
      expect(tier.burstAtMs).toBeLessThan(tier.cardAtMs);
    }
    expect(revealTier('epic').center).toBe(true);
    expect(revealTier('special').center).toBe(false);
  });

  it('los efectos solo se suman al subir de rareza (nunca se pierden)', () => {
    for (let i = 1; i < RARITY_IDS.length; i++) {
      const prev = revealTier(RARITY_IDS[i - 1] as (typeof RARITY_IDS)[number]);
      const tier = revealTier(RARITY_IDS[i] as (typeof RARITY_IDS)[number]);
      expect(tier.sparkles).toBeGreaterThanOrEqual(prev.sparkles);
      expect(tier.shakePx).toBeGreaterThanOrEqual(prev.shakePx);
      expect(tier.confetti).toBeGreaterThanOrEqual(prev.confetti);
      for (const flag of ['center', 'flash', 'slowMo', 'coinRain', 'banner'] as const) {
        if (prev[flag]) expect(tier[flag]).toBe(true);
      }
    }
  });
});
