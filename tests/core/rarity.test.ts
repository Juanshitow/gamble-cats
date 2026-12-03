import { describe, expect, it } from 'vitest';
import {
  rarityChances,
  rarityWeights,
  rollEgg,
  rollRarity,
  rollVariant,
} from '../../src/core/rarity';
import { createRng } from '../../src/core/rng';
import { getCat } from '../../src/data/cats';
import { RARITY_IDS, type RarityId } from '../../src/data/rarities';

describe('rarezas (GDD §3)', () => {
  it('sin suerte: las probabilidades de la tabla, y el Cósmico bloqueado', () => {
    const p = rarityChances();
    // La tabla del GDD dice 60/25/10/4/0.9/0.09/0.01 contando el Cósmico; bloqueado, su peso se reparte.
    const total = 6000 + 2500 + 1000 + 400 + 90 + 9;
    expect(p.common).toBeCloseTo(6000 / total, 10);
    expect(p.mythic).toBeCloseTo(9 / total, 10);
    expect(p.cosmic).toBe(0);
    expect(Object.values(p).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
  });

  it('con el Telescopio el Cósmico sale 1 de cada 10.000', () => {
    const p = rarityChances({ luckLevel: 0, cosmicUnlocked: true });
    expect(p.common).toBeCloseTo(0.6, 10);
    expect(p.legendary).toBeCloseTo(0.009, 10);
    expect(p.cosmic).toBeCloseTo(0.0001, 10);
  });

  it('suerte: peso[i] × (1 + 0.05 × nivel)^i', () => {
    const w = rarityWeights({ luckLevel: 4, cosmicUnlocked: true });
    expect(w[0]).toBe(6000);
    expect(w[1]).toBeCloseTo(2500 * 1.2, 9);
    expect(w[4]).toBeCloseTo(90 * 1.2 ** 4, 9);
    expect(w[6]).toBeCloseTo(1 * 1.2 ** 6, 9);
  });

  it('la tirada con semilla coincide con las probabilidades', () => {
    const rng = createRng(2026);
    const counts = Object.fromEntries(RARITY_IDS.map((id) => [id, 0])) as Record<RarityId, number>;
    const n = 200_000;
    for (let i = 0; i < n; i++) counts[rollRarity(rng)]++;
    const p = rarityChances();
    for (const id of RARITY_IDS) {
      // Margen de ~4 desviaciones estándar.
      const sd = Math.sqrt(n * p[id] * (1 - p[id]));
      expect(Math.abs(counts[id] - n * p[id]), id).toBeLessThanOrEqual(4 * sd + 1);
    }
    expect(counts.cosmic).toBe(0);
  });

  it('es repetible: con la misma semilla salen los mismos huevos', () => {
    const a = createRng(99);
    const b = createRng(99);
    for (let i = 0; i < 50; i++) expect(rollEgg(a)).toEqual(rollEgg(b));
  });
});

describe('variantes', () => {
  it('dorado ~1/64 y holo ~1/1024', () => {
    const rng = createRng(5);
    const n = 400_000;
    let golden = 0;
    let holo = 0;
    for (let i = 0; i < n; i++) {
      const v = rollVariant(rng);
      if (v === 'golden') golden++;
      if (v === 'holo') holo++;
    }
    expect(golden / n).toBeCloseTo(1 / 64, 3);
    expect(holo / n).toBeCloseTo(1 / 1024, 3);
  });
});

describe('rollEgg', () => {
  it('el gato siempre es de la rareza que salió', () => {
    const rng = createRng(8);
    for (let i = 0; i < 2000; i++) {
      const egg = rollEgg(rng, { luckLevel: 30, cosmicUnlocked: true });
      expect(getCat(egg.catId)?.rarity).toBe(egg.rarity);
    }
  });
});
