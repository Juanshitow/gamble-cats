import { describe, expect, it } from 'vitest';
import {
  albumMult,
  catMoney,
  clicksRequired,
  momMoneyMult,
  momXpToNext,
} from '../../src/core/economy';

describe('clicks requeridos (GDD §2.1)', () => {
  it('empieza en 10 y crece 8% por nivel de Mamá', () => {
    expect(clicksRequired(0)).toBe(10);
    expect(clicksRequired(1)).toBe(11); // ceil(10.8)
    expect(clicksRequired(5)).toBe(15); // ceil(14.69)
    expect(clicksRequired(10)).toBe(22); // ceil(21.59)
  });

  it('Barra Exprés lo reduce ×0.93 por nivel, con mínimo 1', () => {
    expect(clicksRequired(0, 0.93)).toBe(10); // ceil(9.3)
    expect(clicksRequired(0, 0.93 ** 2)).toBe(9); // ceil(8.649)
    expect(clicksRequired(0, 0.93 ** 1000)).toBe(1);
  });
});

describe('nivel de Mamá (GDD §2.5)', () => {
  it('subir de nivel cuesta ceil(5 × 1.4^nivel) XP', () => {
    expect(momXpToNext(0)).toBe(5);
    expect(momXpToNext(1)).toBe(7);
    expect(momXpToNext(2)).toBe(10); // ceil(9.8)
    expect(momXpToNext(10)).toBe(145); // ceil(144.6)
  });

  it('cada nivel multiplica el dinero ×1.35', () => {
    expect(momMoneyMult(0).toNumber()).toBe(1);
    expect(momMoneyMult(2).toNumber()).toBeCloseTo(1.8225, 10);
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
    expect(m.toNumber()).toBeCloseTo(2500 * 5 * 1.35 * 1.1 * 2, 6);
  });

  it('holográfico ×50', () => {
    const m = catMoney({ rarity: 'epic', variant: 'holo', momLevel: 0, discoveredSpecies: 0 });
    expect(m.toNumber()).toBe(300 * 50);
  });

  it('bono de Álbum: +1% por especie', () => {
    expect(albumMult(0)).toBe(1);
    expect(albumMult(24)).toBeCloseTo(1.24, 10);
  });

  it('aguanta números gigantes sin perder el formato Decimal', () => {
    const m = catMoney({
      rarity: 'mythic',
      variant: 'holo',
      momLevel: 2000,
      discoveredSpecies: 24,
    });
    expect(m.log10().toNumber()).toBeGreaterThan(260);
    expect(m.isFinite()).toBe(true);
  });
});
