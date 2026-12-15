import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import {
  bulkCost,
  effectValue,
  maxAffordable,
  quoteUpgrade,
  upgradeCost,
  upgradeModifiers,
} from '../../src/core/upgrades';
import { UPGRADES, getUpgrade, type UpgradeDef } from '../../src/data/upgrades';

const def = (id: string): UpgradeDef => {
  const d = getUpgrade(id);
  if (!d) throw new Error(`falta la mejora ${id}`);
  return d;
};

const paws = def('strong_paws'); // sin tope
const nest = def('extra_nest'); // máximo 9

describe('costos (GDD §5)', () => {
  it('el nivel n cuesta base × crecimiento^n', () => {
    expect(upgradeCost(paws, 0).toNumber()).toBe(paws.baseCost);
    expect(upgradeCost(paws, 1).toNumber()).toBeCloseTo(paws.baseCost * paws.costGrowth, 10);
    expect(upgradeCost(nest, 2).toNumber()).toBeCloseTo(nest.baseCost * nest.costGrowth ** 2, 6);
  });

  it('comprar varios = la suma de cada nivel (serie geométrica)', () => {
    let sum = new Decimal(0);
    for (let i = 3; i < 13; i++) sum = sum.add(upgradeCost(paws, i));
    expect(bulkCost(paws, 3, 10).toNumber()).toBeCloseTo(sum.toNumber(), 6);
    expect(bulkCost(paws, 3, 0).toNumber()).toBe(0);
  });

  it('MAX: cuántos niveles alcanza el dinero, sin pasarse ni quedarse corto', () => {
    // Justo el costo de 5 niveles: alcanza para 5, un centavo menos para 4.
    const five = bulkCost(paws, 0, 5);
    expect(maxAffordable(paws, 0, five)).toBe(5);
    expect(maxAffordable(paws, 0, five.sub(0.01))).toBe(4);
    expect(maxAffordable(paws, 0, new Decimal(paws.baseCost - 1))).toBe(0);
    // Con dinero gigante no rompe (y respeta el tope de las que tienen máximo).
    expect(maxAffordable(paws, 0, new Decimal('1e300'))).toBeGreaterThan(1000);
    expect(maxAffordable(nest, 7, new Decimal('1e300'))).toBe(2);
    expect(maxAffordable(nest, 9, new Decimal('1e300'))).toBe(0);
  });

  it('la cotización de x1, x10 y MAX', () => {
    const money = new Decimal(100);
    expect(quoteUpgrade(paws, 0, money, 1)).toMatchObject({ count: 1, affordable: true });
    const ten = quoteUpgrade(paws, 0, money, 10);
    expect(ten.count).toBe(10);
    expect(ten.affordable).toBe(false); // 10 niveles cuestan ~$203
    const max = quoteUpgrade(paws, 0, money, 'max');
    expect(max.count).toBe(maxAffordable(paws, 0, money));
    expect(max.affordable).toBe(true);
    // Sin dinero, MAX muestra el precio de 1 (no 0).
    expect(quoteUpgrade(paws, 0, new Decimal(0), 'max')).toMatchObject({
      count: 1,
      affordable: false,
    });
  });

  it('x10 cerca del máximo compra solo lo que queda; al máximo no se puede comprar', () => {
    expect(quoteUpgrade(nest, 7, new Decimal('1e10'), 10).count).toBe(2);
    expect(quoteUpgrade(nest, 9, new Decimal('1e10'), 1)).toMatchObject({
      maxed: true,
      affordable: false,
      count: 0,
    });
  });
});

describe('efectos', () => {
  it('sin mejoras: los valores base', () => {
    const m = upgradeModifiers({});
    expect(m).toMatchObject({
      clickPower: 1,
      barMult: 1,
      goldenMult: 1,
      eggsPerBar: 1,
      critChance: 0,
      luck: 0,
      comboMax: 0,
      autoClicks: 0,
    });
    expect(m.moneyMult.toNumber()).toBe(1);
  });

  it('cada mejora cambia lo suyo (los aditivos suman, los × multiplican)', () => {
    const m = upgradeModifiers({
      strong_paws: 4,
      express_bar: 2,
      golden_milk: 3,
      midas_touch: 2,
      extra_nest: 1,
      crit_swipe: 5,
      four_leaf: 3,
      cat_streak: 2,
      robo_paw: 7,
    });
    expect(m.clickPower).toBe(5);
    expect(m.barMult).toBeCloseTo(0.93 ** 2, 12);
    expect(m.moneyMult.toNumber()).toBeCloseTo(1.25 ** 3, 10);
    expect(m.goldenMult).toBeCloseTo(1.15 ** 2, 12);
    expect(m.eggsPerBar).toBe(2);
    expect(m.critChance).toBeCloseTo(0.1, 12);
    expect(m.luck).toBe(3);
    expect(m.comboMax).toBe(20);
    expect(m.autoClicks).toBeCloseTo(7 * def('robo_paw').perLevel, 12);
  });

  it('el dinero de Leche de Oro no se desborda con niveles enormes', () => {
    const m = upgradeModifiers({ golden_milk: 5000 });
    expect(m.moneyMult.gt('1e400')).toBe(true);
    expect(m.moneyMult.isFinite()).toBe(true);
  });

  it('effectValue: lo que da una mejora en un nivel', () => {
    expect(effectValue(paws, 3)).toBe(3);
    expect(effectValue(def('express_bar'), 2)).toBeCloseTo(0.8649, 12);
  });
});

describe('datos de la Tienda', () => {
  it('ids únicos, costos y crecimientos válidos', () => {
    const ids = UPGRADES.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const u of UPGRADES) {
      expect(u.baseCost, u.id).toBeGreaterThan(0);
      expect(u.costGrowth, u.id).toBeGreaterThan(1);
      expect(u.maxLevel, u.id).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('accesorios de Mamá (GDD §2.5)', () => {
  it('uno nuevo cada 5 niveles, y cada uno reemplaza al anterior', async () => {
    const { accessoryForLevel, MOM_ACCESSORIES } = await import('../../src/data/momAccessories');
    expect(accessoryForLevel(0)).toBeNull();
    expect(accessoryForLevel(4)).toBeNull();
    expect(accessoryForLevel(5)?.id).toBe('clover_pin');
    expect(accessoryForLevel(14)?.id).toBe('party_hat');
    expect(accessoryForLevel(30)?.id).toBe('crown');
    expect(accessoryForLevel(500)?.id).toBe('crown');
    expect(MOM_ACCESSORIES.map((a) => a.level)).toEqual([5, 10, 15, 20, 25, 30]);
  });
});
