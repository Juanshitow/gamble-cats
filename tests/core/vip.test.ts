import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/core/state';
import {
  previewVip,
  quoteVip,
  vipUnlocked,
  startingMoney,
  tablesOwned,
  vipCost,
  vipModifiers,
  withVip,
} from '../../src/core/vip';
import { upgradeModifiers } from '../../src/core/upgrades';
import { TABLES, getTable } from '../../src/data/minigames';
import { MIN_CHIPS_TO_REBIRTH, REBIRTH_GIFT_TABLE } from '../../src/data/rebirth';
import {
  VIP_COMING_SOON,
  VIP_SUITS,
  VIP_UPGRADES,
  getVip,
  vipParent,
  type VipDef,
} from '../../src/data/vip';

const def = (id: string): VipDef => {
  const d = getVip(id);
  if (!d) throw new Error(id);
  return d;
};

describe('Árbol Cósmico: costos (GDD §7.4)', () => {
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

  it('un nodo bloqueado no se puede pagar aunque alcancen las fichas', () => {
    const t = def('telescope');
    expect(quoteVip(t, 0, 99999, true)).toMatchObject({ affordable: false, locked: true });
  });

  it('todas tienen costos positivos y textos de efecto conocidos', () => {
    for (const d of VIP_UPGRADES) {
      // Un regalo no tiene precio: no se compra.
      if (d.gift) expect(d.baseCost).toBe(0);
      else expect(d.baseCost).toBeGreaterThan(0);
      expect(d.costGrowth).toBeGreaterThanOrEqual(1);
      expect(d.maxLevel).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('Árbol Cósmico: el árbol', () => {
  it('cada rama tiene una sola raíz y los padres existen en la misma rama', () => {
    for (const suit of VIP_SUITS) {
      const nodes = VIP_UPGRADES.filter((d) => d.suit === suit);
      expect(nodes.filter((d) => d.parent === undefined)).toHaveLength(1);
      for (const d of nodes) {
        if (d.parent === undefined) continue;
        // El padre puede ser una mesa que todavía no llegó (Crupier Amigo cuelga de los Dados).
        const parent = getVip(d.parent) ?? VIP_COMING_SOON.find((s) => s.id === d.parent);
        expect(parent?.suit).toBe(suit);
      }
    }
    for (const soon of VIP_COMING_SOON) expect(getVip(soon.parent)?.suit).toBe(soon.suit);
  });

  it('el cero verde (la Ruleta) no tiene rama: se puede comprar al tener 2 mesas', () => {
    const zero = def('roulette_table');
    expect(zero).toMatchObject({ suit: 'zero', effect: 'table', tables: 2, baseCost: 150 });
    expect(zero.parent).toBeUndefined();
    expect(vipUnlocked({}, zero)).toBe(false);
    expect(vipUnlocked({ scratch_table: 1, feline_legacy: 3 }, zero)).toBe(false);
    expect(vipUnlocked({ scratch_table: 1, dice_table: 1 }, zero)).toBe(true);
    expect(vipUnlocked({ slots_table: 1, dice_table: 0 }, zero)).toBe(false);
    // Ella misma no cuenta como una de las dos.
    expect(tablesOwned({ roulette_table: 1, slots_table: 1 }, 'roulette_table')).toBe(1);
    expect(tablesOwned({ roulette_table: 1, slots_table: 1 })).toBe(2);
  });

  it('sin ciclos: desde cualquier nodo se llega a la raíz', () => {
    for (const d of VIP_UPGRADES) {
      let parent = vipParent(d.id);
      for (let steps = 0; parent !== undefined; steps++) {
        expect(steps).toBeLessThan(VIP_UPGRADES.length);
        parent = vipParent(parent);
      }
    }
  });

  it('el camino entero hasta cada mesa cuesta lo que da un renacer (150)', () => {
    for (const { vip } of TABLES) {
      let total = 0;
      for (let id: string | undefined = vip; id !== undefined; id = vipParent(id))
        total += def(id).baseCost;
      if (def(vip).gift) continue;
      expect(total, vip).toBe(MIN_CHIPS_TO_REBIRTH);
    }
  });

  it('el Rasca y Gana es un regalo: ni con su padre comprado se puede pagar', () => {
    const scratch = def('scratch_table');
    expect(getTable(REBIRTH_GIFT_TABLE).vip).toBe('scratch_table');
    expect(VIP_UPGRADES.filter((d) => d.gift)).toEqual([scratch]);
    expect(vipUnlocked({ generous_nest: 1, golden_glow: 1 }, scratch)).toBe(false);
    // Ya regalado: es tuyo, no está bloqueado (aunque no tengas su padre).
    expect(quoteVip(scratch, 1, 0, true)).toMatchObject({ maxed: true, locked: false });
  });

  it('se desbloquea con el padre en nivel 1 o más', () => {
    expect(vipUnlocked({}, def('feline_legacy'))).toBe(true);
    expect(vipUnlocked({}, def('high_roller'))).toBe(false);
    expect(vipUnlocked({ better_rate: 1 }, def('high_roller'))).toBe(true);
  });
});

describe('Árbol Cósmico: las mesas de la rama ♣', () => {
  it('los Dados cuelgan de Cliente Habitual y abren Crupier Amigo', () => {
    expect(vipUnlocked({ born_lucky: 1 }, def('dice_table'))).toBe(false);
    expect(vipUnlocked({ born_lucky: 1, regular_client: 1 }, def('dice_table'))).toBe(true);
    expect(vipUnlocked({ regular_client: 1 }, def('friendly_dealer'))).toBe(false);
    expect(vipUnlocked({ dice_table: 1 }, def('friendly_dealer'))).toBe(true);
  });
});

describe('Árbol Cósmico: la mesa de la rama ♠', () => {
  it('el Blackjack cuelga de Combo Eterno y ya no queda nada "Próximamente"', () => {
    expect(def('blackjack_table')).toMatchObject({
      suit: 'spades',
      effect: 'table',
      baseCost: 40,
    });
    expect(vipUnlocked({ sharp_claw: 1 }, def('blackjack_table'))).toBe(false);
    expect(vipUnlocked({ eternal_combo: 1 }, def('blackjack_table'))).toBe(true);
    expect(VIP_COMING_SOON).toEqual([]);
  });
});

describe('Árbol Cósmico: efectos', () => {
  it('sin nada comprado no cambia nada', () => {
    const m = vipModifiers({});
    expect(m.moneyMult.eq(1)).toBe(true);
    expect(m).toMatchObject({
      luck: 0,
      barMult: 1,
      lotDiscount: 0,
      autoOpen: false,
      cosmic: false,
      clickPower: 0,
      goldenMult: 1,
      eggChance: 0,
      critChance: 0,
      comboMax: 0,
      autoClicks: 0,
      sweepRarities: 0,
      chipFrequency: 1,
      dealerFrequency: 1,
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

  it('los nodos nuevos se suman a la Tienda con sus topes (crítico ≤ 1, Barredora ≤ 3)', () => {
    const shop = upgradeModifiers({ crit_swipe: 25, sweeping_paw: 3, chip_magnet: 1 });
    const vip = vipModifiers({
      sharp_claw: 10,
      inherited_sweep: 3,
      golden_lure: 2,
      generous_nest: 3,
      high_roller: 2,
    });
    const both = withVip(shop, vip);
    expect(both.critChance).toBeLessThanOrEqual(1);
    expect(both.sweepRarities).toBe(3);
    expect(both.chipFrequency).toBeCloseTo(1.1 * 1.15 ** 2);
    expect(both.eggsPerBar).toBeCloseTo(shop.eggsPerBar + 0.6);
    expect(vip.moneyMult.toNumber()).toBe(4); // Gran Apostador ×2 por nivel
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
