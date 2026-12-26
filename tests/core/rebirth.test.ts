import { describe, expect, it } from 'vitest';
import Decimal from 'break_eternity.js';
import { chipsFromInventory, lotSize, rebirthState } from '../../src/core/rebirth';
import { createInitialState, type GameState } from '../../src/core/state';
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

describe('Mesa de Canje: detalle por especie', () => {
  it('cada especie dice copias, lotes, fichas y cuántas faltan para el próximo lote', () => {
    const s = chipsFromInventory({ michi_pan: 23 });
    const common = chipsOf(s, 'common');
    const pan = common?.species.find((x) => x.catId === 'michi_pan');
    expect(pan).toEqual({ catId: 'michi_pan', copies: 23, lots: 2, chips: 2, toNextLot: 7 });
    expect(common).toMatchObject({ lotSize: 10, owned: 1, fullSet: false });
    expect(common?.species.length).toBe(catsOfRarity('common').length);
  });

  it('Mejor Tasa: una copia menos por lote y nivel, nunca menos de 1', () => {
    expect(lotSize('common', 2)).toBe(8);
    expect(lotSize('legendary', 1)).toBe(1);
    expect(lotSize('mythic', 5)).toBe(1);
    // 16 Michi Pan: 1 lote sin la mejora, 2 con dos niveles.
    expect(chipsFromInventory({ michi_pan: 16 }).total).toBe(1);
    expect(chipsFromInventory({ michi_pan: 16 }, 2).total).toBe(2);
  });
});

function richState(): GameState {
  const s = createInitialState('en', true);
  s.money = new Decimal(1e9);
  s.barProgress = 40;
  s.eggs = [
    {
      id: 7,
      rarity: 'common',
      variant: 'normal',
      catId: 'michi_pan',
      tapsLeft: 1,
      moneyMult: 1,
      fat: false,
    },
  ];
  s.nextEggId = 8;
  s.momLevel = 12;
  s.momXp = 30;
  s.cats = { luna: 3, michi_pan: 40 }; // 3 Míticos = 150 fichas, + 4 de Comunes
  s.catdex = { luna: { seenGolden: true, seenHolo: false } };
  s.upgrades = { strong_paws: 20 };
  s.abilities = { happy_hour: { cooldownMs: 0 } };
  s.buffs = [{ source: 'frenzy', stat: 'money', mult: 7, msLeft: 5000, durationMs: 30000 }];
  s.nextEggMinRarity = 'epic';
  s.achievements = ['first_egg'];
  s.freeSpins = 2;
  s.chips = 10;
  s.vip = { feline_legacy: 1, seed_money: 2, scratch_table: 1 };
  s.freePlays = { dice: 2 };
  s.stats.eggsOpened = 500;
  s.stats.rebirths = 1;
  s.stats.chipsEarned = 200;
  return s;
}

describe('renacer: qué se pierde y qué se conserva (GDD §7.3)', () => {
  it('sin llegar al mínimo no se puede', () => {
    expect(rebirthState(createInitialState('es'))).toBeNull();
  });

  it('se pierde la partida y se conservan fichas, VIP, Catdex, logros, estadísticas y ajustes', () => {
    const before = richState();
    const result = rebirthState(before);
    expect(result?.chips).toBe(154);
    const s = result?.state as GameState;
    // Se pierde.
    expect(s.barProgress).toBe(0);
    expect(s.eggs).toEqual([]);
    expect(s.momLevel).toBe(0);
    expect(s.momXp).toBe(0);
    expect(s.cats).toEqual({});
    expect(s.upgrades).toEqual({});
    expect(s.abilities).toEqual({});
    expect(s.buffs).toEqual([]);
    expect(s.nextEggMinRarity).toBeNull();
    // Se conserva (y suma).
    expect(s.chips).toBe(10 + 154);
    expect(s.vip).toEqual({ feline_legacy: 1, seed_money: 2, scratch_table: 1 });
    expect(s.freePlays).toEqual({ dice: 2 }); // el regalo del primero no se repite
    expect(s.catdex).toEqual(before.catdex);
    expect(s.achievements).toEqual(['first_egg']);
    expect(s.freeSpins).toBe(2);
    expect(s.stats).toMatchObject({ eggsOpened: 500, rebirths: 2, chipsEarned: 354 });
    expect(s.settings).toEqual(before.settings);
    expect(s.nextEggId).toBe(8);
    // Capital Inicial Nv. 2: la partida nueva empieza con 0K.
    expect(s.money.eq(10_000)).toBe(true);
  });

  it('el primero abre la Sala VIP: Rasca y Gana de regalo y una jugada gratis', () => {
    const before = richState();
    before.vip = {};
    before.freePlays = {};
    before.stats.rebirths = 0;
    const first = rebirthState(before)!.state;
    expect(first.vip).toEqual({ scratch_table: 1 });
    expect(first.freePlays).toEqual({ scratch: 1 });
    expect(before.vip).toEqual({});
    // En el segundo sigue siendo tuyo, sin otra jugada.
    first.cats = { luna: 3 };
    first.freePlays = {};
    const second = rebirthState(first)!.state;
    expect(second.vip).toEqual({ scratch_table: 1 });
    expect(second.freePlays).toEqual({});
  });

  it('no toca el estado viejo', () => {
    const before = richState();
    rebirthState(before);
    expect(before.cats).toEqual({ luna: 3, michi_pan: 40 });
    expect(before.chips).toBe(10);
  });

  it('el canje usa la Mejor Tasa comprada', () => {
    const s = richState();
    s.cats = { magnate: 3 * 50 }; // Épico: 4 por lote → 37 lotes; con Mejor Tasa 1 → 50 lotes
    expect(rebirthState(s)?.chips).toBe(37 * 8);
    s.vip.better_rate = 1;
    expect(rebirthState(s)?.chips).toBe(50 * 8);
  });
});
