import { describe, expect, it } from 'vitest';
import { chipsFromInventory } from '../../src/core/rebirth';
import { catsOfRarity } from '../../src/data/cats';
import { MIN_CHIPS_TO_REBIRTH } from '../../src/data/rebirth';

const chipsOf = (summary: ReturnType<typeof chipsFromInventory>, rarity: string) =>
  summary.byRarity.find((r) => r.rarity === rarity);

describe('fichas del inventario (GDD §7.2)', () => {
  it('sin gatos: 0 fichas y no se puede renacer', () => {
    const s = chipsFromInventory({});
    expect(s.total).toBe(0);
    expect(s.canRebirth).toBe(false);
  });

  it('cada 10 Comunes de una misma especie = 1 ficha (las sobras no cuentan)', () => {
    const s = chipsFromInventory({ michi_pan: 25, bolita: 9 });
    expect(chipsOf(s, 'common')).toMatchObject({ lots: 2, chips: 2, fullSet: false });
    expect(s.total).toBe(2);
  });

  it('los lotes son por especie: 5 + 5 de dos Comunes distintos no hacen un lote', () => {
    expect(chipsFromInventory({ michi_pan: 5, bolita: 5 }).total).toBe(0);
  });

  it('un Mítico solo ya vale 50 fichas', () => {
    expect(chipsFromInventory({ luna: 1 }).total).toBe(50);
  });

  it('bono de set: ≥1 de cada especie de la rareza → +25% (hacia abajo)', () => {
    const cats: Record<string, number> = {};
    for (const c of catsOfRarity('epic')) cats[c.id] = 1;
    cats.magnate = 8; // 2 lotes de Épico = 16 fichas
    const s = chipsFromInventory(cats);
    expect(chipsOf(s, 'epic')).toMatchObject({ lots: 2, fullSet: true, chips: 20 });
  });

  it('se puede renacer desde 150 fichas (balance del Hito 5)', () => {
    expect(MIN_CHIPS_TO_REBIRTH).toBe(150);
    // 10 Michi Pan = 1 ficha (sin el set de Comunes completo).
    const lots = (n: number) => ({ michi_pan: n * 10 });
    expect(chipsFromInventory(lots(MIN_CHIPS_TO_REBIRTH - 1)).canRebirth).toBe(false);
    expect(chipsFromInventory(lots(MIN_CHIPS_TO_REBIRTH)).canRebirth).toBe(true);
  });
});
