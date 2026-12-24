import { describe, expect, it } from 'vitest';
import {
  LEVEL_GIFT_EGGS,
  MOM_LEVEL_CLICK_GROWTH,
  MOM_MONEY_GROWTH,
  albumMult,
  catMoney,
  clicksRequired,
  momMoneyMult,
  momXpToNext,
} from '../../src/core/economy';
import { getRarity } from '../../src/data/rarities';

describe('clicks requeridos (GDD §2.1)', () => {
  it('empieza en 10 y crece 60% por nivel de Mamá', () => {
    expect(clicksRequired(0)).toBe(10);
    expect(clicksRequired(1)).toBe(16);
    expect(clicksRequired(5)).toBe(105); // ceil(104.86)
    expect(clicksRequired(10)).toBe(1100); // ceil(1099.51)
  });

  it('Barra Exprés lo reduce ×0.93 por nivel, con mínimo 1', () => {
    expect(clicksRequired(0, 0.93)).toBe(10); // ceil(9.3)
    expect(clicksRequired(0, 0.93 ** 2)).toBe(9); // ceil(8.649)
    expect(clicksRequired(0, 0.93 ** 1000)).toBe(1);
  });
});

describe('nivel de Mamá (GDD §2.5)', () => {
  it('subir de nivel cuesta ceil(5 × 1.3^nivel) XP', () => {
    expect(momXpToNext(0)).toBe(5);
    expect(momXpToNext(1)).toBe(7); // ceil(6.5)
    expect(momXpToNext(2)).toBe(9); // ceil(8.45)
    expect(momXpToNext(10)).toBe(69); // ceil(68.93)
  });

  it('cada nivel multiplica el dinero ×1.6', () => {
    expect(momMoneyMult(0).toNumber()).toBe(1);
    expect(momMoneyMult(2).toNumber()).toBeCloseTo(2.56, 10);
  });

  it('subir de nivel nunca empobrece: el dinero crece al menos lo que crece la barra', () => {
    expect(MOM_MONEY_GROWTH).toBeGreaterThanOrEqual(MOM_LEVEL_CLICK_GROWTH);
    // Y el regalo no se paga solo: pide más huevos de los que da (no hay niveles infinitos).
    expect(LEVEL_GIFT_EGGS).toBeLessThan(momXpToNext(0));
  });
});

describe('dinero por gato (GDD §2.4)', () => {
  it('un Común normal al inicio vale $1', () => {
    const m = catMoney({ rarity: 'common', variant: 'normal', momLevel: 0, discoveredSpecies: 0 });
    expect(m.toNumber()).toBe(1);
  });

  it('multiplica valor base × variante × Mamá × Álbum × extra', () => {
    const m = catMoney({
      rarity: 'legendary',
      variant: 'golden',
      momLevel: 1,
      discoveredSpecies: 10,
      extraMult: 2,
    });
    expect(m.toNumber()).toBeCloseTo(getRarity('legendary').baseValue * 5 * 1.6 * 1.1 * 2, 6);
  });

  it('holográfico ×50', () => {
    const m = catMoney({ rarity: 'epic', variant: 'holo', momLevel: 0, discoveredSpecies: 0 });
    expect(m.toNumber()).toBe(getRarity('epic').baseValue * 50);
  });

  it('bono de Álbum: +1% por especie', () => {
    expect(albumMult(0)).toBe(1);
    expect(albumMult(24)).toBeCloseTo(1.24, 10);
  });

  it('aguanta números gigantes sin perder el formato Decimal', () => {
    const m = catMoney({
      rarity: 'mythic',
      variant: 'holo',
      momLevel: 5000,
      discoveredSpecies: 24,
    });
    expect(m.log10().toNumber()).toBeGreaterThan(330);
    expect(m.isFinite()).toBe(true);
  });
});
