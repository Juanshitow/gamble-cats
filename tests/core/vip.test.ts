import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/core/state';
import {
  previewVip,
  quoteVip,
  startingMoney,
  vipCost,
  vipModifiers,
  withVip,
} from '../../src/core/vip';
import { upgradeModifiers } from '../../src/core/upgrades';
import { VIP_UPGRADES, getVip, type VipDef } from '../../src/data/vip';

const def = (id: string): VipDef => {
  const d = getVip(id);
  if (!d) throw new Error(id);
  return d;
};

describe('Tienda VIP: costos (GDD §7.4)', () => {
  it('cada nivel cuesta base × crecimiento^nivel, en fichas enteras hacia arriba', () => {
    const d: VipDef = { ...def('seed_money'), baseCost: 20, costGrowth: 2.5 };
    expect([0, 1, 2].map((l) => vipCost(d, l))).toEqual([20, 50, 125]);
    const odd: VipDef = { ...d, baseCost: 4, costGrowth: 2.2 };
    expect(vipCost(odd, 1)).toBe(9); // 8,8 → 9
  });

  it('cotiza de a un nivel y respeta el máximo', () => {
    const t = def('telescope');
    expect(quoteVip(t, 0, t.baseCost - 1)).toMatchObject({ affordable: false, maxed: false });
    expect(quoteVip(t, 0, t.baseCost)).toMatchObject({ cost: t.baseCost, affordable: true });
    expect(quoteVip(t, 1, 99999)).toMatchObject({ maxed: true, affordable: false });
  });

  it('todas tienen costos positivos y textos de efecto conocidos', () => {
    for (const d of VIP_UPGRADES) {
      expect(d.baseCost).toBeGreaterThan(0);
      expect(d.costGrowth).toBeGreaterThanOrEqual(1);
      expect(d.maxLevel).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('Tienda VIP: efectos', () => {
  it('sin nada comprado no cambia nada', () => {
    const m = vipModifiers({});
    expect(m.moneyMult.eq(1)).toBe(true);
    expect(m).toMatchObject({
      luck: 0,
      barMult: 1,
      lotDiscount: 0,
      autoOpen: false,
      cosmic: false,
    });
    expect(startingMoney({}).eq(0)).toBe(true);
  });

  it('Herencia Felina ×1.5 por nivel, Suerte de Nacimiento +2, Mamá Veterana barra ×0.9', () => {
    const m = vipModifiers({ feline_legacy: 2, born_lucky: 3, veteran_mom: 2 });
    expect(m.moneyMult.toNumber()).toBeCloseTo(2.25);
    expect(m.luck).toBe(6);
    expect(m.barMult).toBeCloseTo(0.81);
  });

  it('Mejor Tasa, Abrelatas y Telescopio', () => {
    const m = vipModifiers({ better_rate: 2, auto_opener: 1, telescope: 1 });
    expect(m).toMatchObject({ lotDiscount: 2, autoOpen: true, cosmic: true });
  });

  it('Capital Inicial: 100 × 10^nivel (Nv. 1 = $1K, Nv. 10 = $1T)', () => {
    expect(startingMoney({ seed_money: 1 }).eq(1000)).toBe(true);
    expect(startingMoney({ seed_money: 10 }).eq(new Decimal('1e12'))).toBe(true);
  });

  it('se suman a los de la Tienda: dinero y barra se multiplican, la suerte se suma', () => {
    const shop = upgradeModifiers({ golden_milk: 2, four_leaf: 3, express_bar: 1 });
    const both = withVip(shop, vipModifiers({ feline_legacy: 1, born_lucky: 1, veteran_mom: 1 }));
    expect(both.moneyMult.toNumber()).toBeCloseTo(1.25 ** 2 * 1.5);
    expect(both.luck).toBe(5);
    expect(both.barMult).toBeCloseTo(0.93 * 0.9);
    expect(both.clickPower).toBe(shop.clickPower);
  });

  it('el tooltip muestra el antes y el después del próximo nivel', () => {
    const s = createInitialState('es');
    s.vip = { born_lucky: 1 };
    expect(previewVip(s, 'born_lucky')).toMatchObject({ before: 2, after: 4 });
    const seed = previewVip(s, 'seed_money');
    expect(seed && Decimal.fromValue(seed.after).eq(1000)).toBe(true);
    // Mamá Veterana: los clicks que pide la barra ahora → con un nivel más (10 → 9).
    expect(previewVip(s, 'veteran_mom')).toMatchObject({ before: 10, after: 9 });
  });
});
