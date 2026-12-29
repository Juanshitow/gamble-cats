import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY,
  CORRUPT_KEY,
  SAVE_KEY,
  SAVE_VERSION,
  SaveError,
  deserializeState,
  erasedState,
  exportSave,
  importSave,
  migrate,
  openStorage,
  readSave,
  restoredState,
  serializeState,
  writeSave,
  type SaveStorage,
} from '../../src/core/save';
import type { DiceThrow } from '../../src/core/minigames/dice';
import { DEFAULT_VOLUME, createInitialState, type GameState } from '../../src/core/state';

const NOW = 1_764_700_000_000;

function sampleState(): GameState {
  const s = createInitialState('es');
  s.money = new Decimal('1.2345e300');
  s.barProgress = 7;
  s.eggs = [
    {
      id: 4,
      rarity: 'epic',
      variant: 'golden',
      catId: 'magnate',
      tapsLeft: 2,
      moneyMult: 5,
      fat: true,
    },
    {
      id: 5,
      rarity: 'common',
      variant: 'normal',
      catId: 'michi_pan',
      tapsLeft: 1,
      moneyMult: 1,
      fat: false,
    },
  ];
  s.nextEggId = 6;
  s.momLevel = 3;
  s.momXp = 2;
  s.cats = { michi_pan: 12, rey_poker: 1 };
  s.catdex = {
    michi_pan: { seenGolden: true, seenHolo: false },
    rey_poker: { seenGolden: false, seenHolo: false },
  };
  s.upgrades = { strong_paws: 12, golden_milk: 3 };
  s.abilities = { happy_hour: { cooldownMs: 120_000 } };
  s.buffs = [{ source: 'happy_hour', stat: 'money', mult: 7, msLeft: 12_345, durationMs: 30_000 }];
  s.nextEggMinRarity = 'epic';
  s.stats = {
    momClicks: 321,
    crits: 17,
    maxCombo: 42,
    eggsDropped: 30,
    eggsOpened: 28,
    moneyEarned: new Decimal(5000.5),
    rebirths: 2,
    chipsEarned: 410,
    jackpots: 1,
    diceDoubles: 3,
    rouletteNumbers: 2,
    blackjackNaturals: 4,
    playedMs: 5_025_500.25,
  };
  s.lessons = ['mom', 'upgrade'];
  s.chips = 37;
  s.vip = { feline_legacy: 3, telescope: 1 };
  s.settings = {
    lang: 'en',
    notation: 'scientific',
    reduceEffects: true,
    volume: { master: 0.5, sfx: 0.3, music: 0 },
  };
  return s;
}

class MemoryStorage implements SaveStorage {
  data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

/** Lleno: deja cambiar lo que ya está si no crece, pero no entra nada más. */
class FullStorage extends MemoryStorage {
  full = false;
  override setItem(key: string, value: string): void {
    if (this.full && value.length > (this.data.get(key)?.length ?? 0)) throw new Error('lleno');
    super.setItem(key, value);
  }
}

/** Compara estados convirtiendo los Decimal a texto. */
function plain(s: GameState): unknown {
  return JSON.parse(
    JSON.stringify(s, (_k, v: unknown) => (v instanceof Decimal ? `D:${v.toString()}` : v)),
  );
}

describe('serializar y leer', () => {
  it('ida y vuelta sin perder nada (incluido dinero gigante)', () => {
    const s = sampleState();
    const back = deserializeState(serializeState(s, NOW));
    expect(plain(back)).toEqual(plain(s));
    expect(back.money.eq(s.money)).toBe(true);
  });

  it('el archivo lleva juego, versión y fecha', () => {
    const file = JSON.parse(serializeState(createInitialState(), NOW));
    expect(file).toMatchObject({ game: 'gamble-cats', version: SAVE_VERSION, savedAt: NOW });
  });

  it('rechaza lo que no es un guardado nuestro', () => {
    const code = (fn: () => unknown): string | undefined => {
      try {
        fn();
      } catch (e) {
        return e instanceof SaveError ? e.code : 'otro';
      }
      return undefined;
    };
    expect(code(() => deserializeState('{no json'))).toBe('notJson');
    expect(code(() => deserializeState('{"game":"otro","version":1,"state":{}}'))).toBe('notOurs');
    expect(code(() => deserializeState('{"game":"gamble-cats","version":99,"state":{}}'))).toBe(
      'futureVersion',
    );
    expect(code(() => deserializeState('{"game":"gamble-cats","version":1,"state":{}}'))).toBe(
      'invalid',
    );
  });

  it('rechaza dinero inválido (NaN, negativo)', () => {
    for (const bad of ['"NaN"', '"-5"', '"hola"', 'null']) {
      const text = serializeState(createInitialState(), NOW).replace(
        '"money":"0"',
        `"money":${bad}`,
      );
      expect(() => deserializeState(text), bad).toThrow(SaveError);
    }
  });

  it('tolera contenido que ya no existe: gatos borrados y huevos de rareza desconocida', () => {
    const s = sampleState();
    const json = JSON.parse(serializeState(s, NOW));
    json.state.cats.gato_borrado = 3;
    json.state.catdex.gato_borrado = { seenGolden: false, seenHolo: false };
    json.state.eggs.push({ id: 9, rarity: 'ultra', variant: 'normal', catId: 'x', tapsLeft: 1 });
    json.state.eggs.push({ id: 10, rarity: 'common', variant: 'normal', catId: 'x', tapsLeft: 1 });
    const back = deserializeState(JSON.stringify(json));
    expect(back.cats.gato_borrado).toBeUndefined();
    expect(back.catdex.gato_borrado).toBeUndefined();
    expect(back.eggs.map((e) => e.id)).toEqual([4, 5, 10]);
    expect(back.eggs[2]?.catId).toBe('michi_pan'); // reemplazado por un Común que sí existe
    expect(back.nextEggId).toBe(11); // nunca repite ids
  });
});

describe('Tienda en el guardado (v3)', () => {
  it('ignora mejoras y habilidades que ya no existen y recorta niveles de más', () => {
    const json = JSON.parse(serializeState(sampleState(), NOW));
    json.state.upgrades.mejora_borrada = 4;
    json.state.upgrades.extra_nest = 999; // máximo 9
    json.state.abilities.habilidad_borrada = { cooldownMs: 0 };
    json.state.abilities.happy_hour.cooldownMs = 99_999_999; // espera de más
    const back = deserializeState(JSON.stringify(json));
    expect(back.upgrades).toEqual({ strong_paws: 12, golden_milk: 3, extra_nest: 9 });
    expect(Object.keys(back.abilities)).toEqual(['happy_hour']);
    expect(back.abilities.happy_hour?.cooldownMs).toBe(5 * 60_000);
  });

  it('un buff raro se descarta sin invalidar la partida', () => {
    const json = JSON.parse(serializeState(sampleState(), NOW));
    json.state.buffs.push({ source: 'x', stat: 'velocidad', mult: 2, msLeft: 5, durationMs: 9 });
    json.state.buffs.push({ source: 'x', stat: 'money', mult: 'mucho', msLeft: 5, durationMs: 9 });
    json.state.buffs.push(null);
    const back = deserializeState(JSON.stringify(json));
    expect(back.buffs).toEqual(sampleState().buffs);
  });

  it('un nivel de mejora negativo sí invalida (es un guardado roto)', () => {
    const json = JSON.parse(serializeState(sampleState(), NOW));
    json.state.upgrades.strong_paws = -3;
    expect(() => deserializeState(JSON.stringify(json))).toThrow(SaveError);
  });
});

describe('migraciones', () => {
  it('aplica cada paso en orden hasta la versión actual', () => {
    const migrations = {
      1: (s: Record<string, unknown>) => ({ ...s, steps: ['1→2'] }),
      2: (s: Record<string, unknown>) => ({ ...s, steps: [...(s.steps as string[]), '2→3'] }),
    };
    expect(migrate({}, 1, 3, migrations)).toEqual({ steps: ['1→2', '2→3'] });
    expect(migrate({ a: 1 }, 3, 3, migrations)).toEqual({ a: 1 });
  });

  it('un guardado viejo se migra al leerlo', () => {
    // Simula una versión 2 que renombró "dinero" → "money".
    const v1 = JSON.parse(serializeState(sampleState(), NOW));
    v1.version = 1;
    v1.state.dinero = v1.state.money;
    delete v1.state.money;
    const migrations = {
      1: ({ dinero, ...rest }: Record<string, unknown>) => ({ ...rest, money: dinero }),
    };
    const back = deserializeState(JSON.stringify(v1), migrations, 2);
    expect(back.money.eq(new Decimal('1.2345e300'))).toBe(true);
  });

  it('v2 → v3: un guardado del Hito 4 recibe la Tienda vacía sin perder nada', () => {
    const v2 = JSON.parse(serializeState(sampleState(), NOW));
    v2.version = 2;
    for (const key of ['upgrades', 'abilities', 'buffs', 'nextEggMinRarity']) delete v2.state[key];
    delete v2.state.stats.crits;
    delete v2.state.stats.maxCombo;
    const back = deserializeState(JSON.stringify(v2));
    expect(back.upgrades).toEqual({});
    expect(back.abilities).toEqual({});
    expect(back.buffs).toEqual([]);
    expect(back.nextEggMinRarity).toBeNull();
    expect(back.stats).toMatchObject({ crits: 0, maxCombo: 0, momClicks: 321 });
    expect(back.momLevel).toBe(3);
    expect(back.money.eq(new Decimal('1.2345e300'))).toBe(true);
  });

  it('v3 → v4: un guardado del Hito 5 recibe logros y giros vacíos sin perder nada', () => {
    const v3 = JSON.parse(serializeState(sampleState(), NOW));
    v3.version = 3;
    for (const key of ['achievements', 'freeSpins', 'wheelResult']) delete v3.state[key];
    const back = deserializeState(JSON.stringify(v3));
    expect(back.achievements).toEqual([]);
    expect(back.freeSpins).toBe(0);
    expect(back.wheelResult).toBeNull();
    expect(back.momLevel).toBe(3);
  });

  it('v4 → v5: un guardado del Hito 6 recibe fichas y VIP vacíos sin perder nada', () => {
    const v4 = JSON.parse(serializeState(sampleState(), NOW));
    v4.version = 4;
    for (const key of ['chips', 'vip']) delete v4.state[key];
    delete v4.state.stats.rebirths;
    delete v4.state.stats.chipsEarned;
    const back = deserializeState(JSON.stringify(v4));
    expect(back.chips).toBe(0);
    expect(back.vip).toEqual({});
    expect(back.stats).toMatchObject({ rebirths: 0, chipsEarned: 0, momClicks: 321 });
    expect(back.achievements).toEqual(sampleState().achievements);
    expect(back.momLevel).toBe(3);
  });

  it('v5 → v6: un guardado del Hito 7 recibe el casino vacío sin perder nada', () => {
    const v5 = JSON.parse(serializeState(sampleState(), NOW));
    v5.version = 5;
    for (const key of ['incomePerMin', 'tables', 'freePlays', 'scratch']) delete v5.state[key];
    const back = deserializeState(JSON.stringify(v5));
    expect(back.incomePerMin.toNumber()).toBe(0);
    expect(back).toMatchObject({
      tables: {},
      freePlays: {},
      scratch: null,
      chips: 37,
      momLevel: 3,
    });
  });

  it('v6 → v7: un guardado del Rasca y Gana recibe la Tragamonedas sin perder nada', () => {
    const v6 = JSON.parse(serializeState(sampleState(), NOW));
    v6.version = 6;
    delete v6.state.slots;
    delete v6.state.stats.jackpots;
    v6.state.freePlays = { scratch: 1 };
    const back = deserializeState(JSON.stringify(v6));
    // La jugada gratis que tenía, más la del regalo de la v14 (esta partida ya renació).
    expect(back).toMatchObject({ slots: null, freePlays: { scratch: 2 }, chips: 37, momLevel: 3 });
    expect(back.stats).toMatchObject({ jackpots: 0, momClicks: 321 });
  });

  it('Tragamonedas: la tirada sin cobrar vuelve igual; una con paradas raras se descarta', () => {
    const state = sampleState();
    state.slots = {
      stake: new Decimal('5e30'),
      free: true,
      stops: [10, 0, 19],
      payout: new Decimal('2.5e32'),
    };
    const file = JSON.parse(serializeState(state, NOW));
    const back = deserializeState(JSON.stringify(file));
    expect(back.slots).toMatchObject({ free: true, stops: [10, 0, 19] });
    expect(back.slots?.payout.eq(state.slots.payout)).toBe(true);
    for (const stops of [[0, 0], [0, 0, 20], [0, 'x', 0], [0, 0, 0, 0], null]) {
      file.state.slots.stops = stops;
      expect(deserializeState(JSON.stringify(file))).toMatchObject({ slots: null, momLevel: 3 });
    }
  });

  it('v7 → v8: un guardado de la Tragamonedas recibe los Dados sin perder nada', () => {
    const v7 = JSON.parse(serializeState(sampleState(), NOW));
    v7.version = 7;
    delete v7.state.dice;
    delete v7.state.stats.diceDoubles;
    const back = deserializeState(JSON.stringify(v7));
    expect(back).toMatchObject({ dice: null, chips: 37, momLevel: 3 });
    expect(back.stats).toMatchObject({ diceDoubles: 0, jackpots: 1, momClicks: 321 });
  });

  it('Dados: la partida sin terminar vuelve igual; una con tiradas imposibles se descarta', () => {
    const state = sampleState();
    const tie = { house: [3, 4], you: [5, 2] };
    const win = { house: [1, 2], you: [6, 5] };
    state.dice = {
      stake: new Decimal('5e30'),
      free: true,
      doubles: 3,
      throws: [tie, win] as DiceThrow[],
      payout: new Decimal('8e31'),
    };
    const file = JSON.parse(serializeState(state, NOW));
    const back = deserializeState(JSON.stringify(file));
    expect(back.dice).toMatchObject({ free: true, doubles: 3, throws: [tie, win] });
    expect(back.dice?.payout.eq(state.dice.payout)).toBe(true);
    const broken: [number, unknown][] = [
      [3, []],
      [3, null],
      [3, [tie]], // sin la tirada que decide
      [3, [win, tie]],
      [3, [win, win]],
      [3, [{ house: [0, 7], you: [6, 5] }]],
      [3, [{ house: [1, 2, 3], you: [6, 5] }]],
      [6, [win]],
    ];
    for (const [doubles, throws] of broken) {
      file.state.dice = { ...file.state.dice, doubles, throws };
      expect(deserializeState(JSON.stringify(file))).toMatchObject({ dice: null, momLevel: 3 });
    }
  });

  it('v8 → v9: un guardado de los Dados recibe la Ruleta sin perder nada', () => {
    const v8 = JSON.parse(serializeState(sampleState(), NOW));
    v8.version = 8;
    delete v8.state.roulette;
    delete v8.state.stats.rouletteNumbers;
    const back = deserializeState(JSON.stringify(v8));
    expect(back).toMatchObject({ roulette: null, chips: 37, momLevel: 3 });
    expect(back.stats).toMatchObject({ rouletteNumbers: 0, diceDoubles: 3, momClicks: 321 });
  });

  it('v9 → v10: la tirada sin cobrar de antes pasa a ser una pila (o la ficha de la casa)', () => {
    const old = (free: boolean) => {
      const v9 = JSON.parse(serializeState(sampleState(), NOW));
      v9.version = 9;
      v9.state.roulette = {
        stake: '5e30',
        free,
        bet: { kind: 'dozen', dozen: 2 },
        number: 17,
        payout: '1.5e31',
      };
      return deserializeState(JSON.stringify(v9));
    };
    const paid = old(false);
    expect(paid.roulette).toMatchObject({ gift: null, number: 17 });
    expect(paid.roulette?.wagers).toHaveLength(1);
    expect(paid.roulette?.wagers[0]?.bet).toEqual({ kind: 'dozen', dozen: 2 });
    expect(paid.roulette?.wagers[0]?.stake.eq('5e30')).toBe(true);
    expect(paid.roulette?.payout.eq('1.5e31')).toBe(true);
    const free = old(true);
    expect(free.roulette?.wagers).toEqual([]);
    expect(free.roulette?.gift?.bet).toEqual({ kind: 'dozen', dozen: 2 });
    expect(free.roulette?.gift?.stake.eq('5e30')).toBe(true);
    const none = JSON.parse(serializeState(sampleState(), NOW));
    none.version = 9;
    none.state.roulette = null;
    expect(deserializeState(JSON.stringify(none))).toMatchObject({ roulette: null, momLevel: 3 });
  });

  it('v14 → v15: el tiempo jugado empieza en 0 sin perder nada', () => {
    const v14 = JSON.parse(serializeState(sampleState(), NOW));
    v14.version = 14;
    delete v14.state.stats.playedMs;
    const back = deserializeState(JSON.stringify(v14));
    expect(back.stats).toMatchObject({ playedMs: 0, blackjackNaturals: 4, momClicks: 321 });
    expect(back.chips).toBe(37);
  });

  it('v17 → v18: la intro no interrumpe una partida empezada; una sin tocar sí la ve', () => {
    const introSeen = (edit: (s: GameState) => void): boolean => {
      const s = createInitialState('es');
      edit(s);
      const v17 = JSON.parse(serializeState(s, NOW));
      v17.version = 17;
      delete v17.state.introSeen;
      return deserializeState(JSON.stringify(v17)).introSeen;
    };
    expect(introSeen(() => {})).toBe(false);
    expect(introSeen((s) => (s.stats.momClicks = 1))).toBe(true);
    expect(introSeen((s) => (s.stats.rebirths = 1))).toBe(true);
  });

  it('v15 → v16: una partida empezada no ve el tutorial de lo que ya descubrió', () => {
    const lessons = (edit: (s: GameState) => void): string[] => {
      const fresh = createInitialState('es');
      edit(fresh);
      const v15 = JSON.parse(serializeState(fresh, NOW));
      v15.version = 15;
      delete v15.state.lessons;
      return deserializeState(JSON.stringify(v15)).lessons;
    };
    // Sin un solo click todavía: el Crupier la recibe como a una partida nueva.
    expect(lessons(() => {})).toEqual([]);
    expect(lessons((s) => (s.stats.momClicks = 3))).toEqual(['mom', 'egg', 'upgrade']);
    expect(
      lessons((s) => {
        s.stats.momClicks = 900;
        s.abilities = { happy_hour: { cooldownMs: 0 } };
      }),
    ).toEqual(['mom', 'egg', 'upgrade', 'abilities']);
    // La deuda es nueva para todos: esa sí se la cuenta.
    expect(lessons((s) => (s.stats.rebirths = 1))).toEqual([
      'mom',
      'egg',
      'upgrade',
      'abilities',
      'rebirth',
      'tree',
      'lounge',
    ]);
  });

  it('lecciones que no existen o repetidas se ignoran', () => {
    const file = JSON.parse(serializeState(sampleState(), NOW));
    file.state.lessons = ['mom', 'mom', 'volar', 7];
    expect(deserializeState(JSON.stringify(file)).lessons).toEqual(['mom']);
  });

  it('v13 → v14: quien ya renació recibe el Rasca y Gana; si lo había pagado, vuelven sus fichas', () => {
    const v13 = (edit: (s: Record<string, unknown>, rebirths: (n: number) => void) => void) => {
      const file = JSON.parse(serializeState(sampleState(), NOW));
      file.version = 13;
      edit(file.state, (n) => (file.state.stats.rebirths = n));
      return deserializeState(JSON.stringify(file));
    };
    const gifted = v13((s, rebirths) => {
      rebirths(2);
      Object.assign(s, { vip: { feline_legacy: 1 }, freePlays: { dice: 1 }, chips: 30 });
    });
    expect(gifted.vip).toEqual({ feline_legacy: 1, scratch_table: 1 });
    expect(gifted.freePlays).toEqual({ dice: 1, scratch: 1 });
    expect(gifted.chips).toBe(30);

    const paid = v13((s, rebirths) => {
      rebirths(1);
      Object.assign(s, { vip: { scratch_table: 1 }, freePlays: { scratch: 2 }, chips: 30 });
    });
    expect(paid.vip).toEqual({ scratch_table: 1 });
    expect(paid.freePlays).toEqual({ scratch: 3 });
    expect(paid.chips).toBe(90);

    const never = v13((s, rebirths) => {
      rebirths(0);
      Object.assign(s, { vip: {}, freePlays: {}, chips: 0 });
    });
    expect([never.vip, never.freePlays, never.chips]).toEqual([{}, {}, 0]);
  });

  it('v12 → v13: los huevos del piso son normales y la cuenta del gordo empieza en 0', () => {
    const v12 = JSON.parse(serializeState(sampleState(), NOW));
    v12.version = 12;
    delete v12.state.fatProgress;
    for (const egg of v12.state.eggs) delete egg.fat;
    const back = deserializeState(JSON.stringify(v12));
    expect(back.fatProgress).toBe(0);
    expect(back.eggs.map((e) => e.fat)).toEqual([false, false]);
    expect(back.eggs[0]?.moneyMult).toBe(5);

    const odd = JSON.parse(serializeState(sampleState(), NOW));
    odd.state.fatProgress = 500; // nunca pasa del último antes del gordo
    expect(deserializeState(JSON.stringify(odd)).fatProgress).toBe(9);
  });

  it('v11 → v12: los huevos de antes valen lo normal; un multiplicador raro no invalida nada', () => {
    const v11 = JSON.parse(serializeState(sampleState(), NOW));
    v11.version = 11;
    for (const egg of v11.state.eggs) delete egg.moneyMult;
    const back = deserializeState(JSON.stringify(v11));
    expect(back.eggs.map((e) => e.moneyMult)).toEqual([1, 1]);

    const odd = JSON.parse(serializeState(sampleState(), NOW));
    odd.state.eggs[0].moneyMult = 'mucho';
    odd.state.eggs[1].moneyMult = -3;
    expect(deserializeState(JSON.stringify(odd)).eggs.map((e) => e.moneyMult)).toEqual([1, 1]);
  });

  it('v10 → v11: un guardado de la Ruleta recibe el Blackjack sin perder nada', () => {
    const v10 = JSON.parse(serializeState(sampleState(), NOW));
    v10.version = 10;
    delete v10.state.blackjack;
    delete v10.state.stats.blackjackNaturals;
    const back = deserializeState(JSON.stringify(v10));
    expect(back).toMatchObject({ blackjack: null, chips: 37, momLevel: 3 });
    expect(back.stats).toMatchObject({ blackjackNaturals: 0, rouletteNumbers: 2, momClicks: 321 });
  });

  it('Blackjack: la mano a medias vuelve igual; una imposible se descarta', () => {
    const state = sampleState();
    state.blackjack = {
      stake: new Decimal('5e30'),
      free: true,
      doubled: false,
      player: [9, 5],
      dealer: [5, 22],
      done: false,
      payout: new Decimal(0),
    };
    state.tables = { blackjack: { cooldownMs: 9000, totalMs: 20_000 } };
    const file = JSON.parse(serializeState(state, NOW));
    const back = deserializeState(JSON.stringify(file));
    expect(back.blackjack).toMatchObject({ free: true, doubled: false, done: false });
    expect(back.blackjack?.player).toEqual([9, 5]);
    expect(back.blackjack?.dealer).toEqual([5, 22]);
    expect(back.blackjack?.stake.eq('5e30')).toBe(true);
    expect(back.tables.blackjack).toEqual({ cooldownMs: 9000, totalMs: 20_000 });
    const done = {
      ...file.state.blackjack,
      doubled: true,
      done: true,
      player: [9, 5, 3],
      dealer: [5, 22, 7],
      payout: '2e31',
    };
    file.state.blackjack = done;
    expect(deserializeState(JSON.stringify(file)).blackjack?.payout.eq('2e31')).toBe(true);
    const ok = file.state.blackjack;
    const broken: unknown[] = [
      { ...ok, player: [9] },
      { ...ok, player: [9, 52] },
      { ...ok, dealer: [5, -1] },
      { ...ok, dealer: null },
      { ...ok, player: [9, 5], doubled: true },
      { ...ok, done: false },
      { ...ok, done: false, doubled: false, player: [9, 0] },
      { ...ok, done: false, doubled: false, player: [9, 5, 12] },
    ];
    for (const blackjack of broken) {
      file.state.blackjack = blackjack;
      expect(deserializeState(JSON.stringify(file))).toMatchObject({
        blackjack: null,
        momLevel: 3,
      });
    }
  });

  it('Ruleta: la tirada sin cobrar vuelve igual; una con número o apuesta imposibles se descarta', () => {
    const state = sampleState();
    state.roulette = {
      wagers: [
        { bet: { kind: 'number', number: 17 }, stake: new Decimal('5e30') },
        { bet: { kind: 'column', column: 2 }, stake: new Decimal('2e29') },
      ],
      gift: { bet: { kind: 'red' }, stake: new Decimal('1e28') },
      number: 17,
      payout: new Decimal('1.8e32'),
    };
    state.tables = { roulette: { cooldownMs: 9000, totalMs: 20_000 } };
    state.freePlays = { roulette: 1 };
    const file = JSON.parse(serializeState(state, NOW));
    const back = deserializeState(JSON.stringify(file));
    expect(back.roulette).toMatchObject({ number: 17, gift: { bet: { kind: 'red' } } });
    expect(back.roulette?.wagers.map((w) => w.bet)).toEqual([
      { kind: 'number', number: 17 },
      { kind: 'column', column: 2 },
    ]);
    expect(back.roulette?.wagers[1]?.stake.eq('2e29')).toBe(true);
    expect(back.roulette?.gift?.stake.eq('1e28')).toBe(true);
    expect(back.roulette?.payout.eq(state.roulette.payout)).toBe(true);
    expect(back.tables.roulette).toEqual({ cooldownMs: 9000, totalMs: 20_000 });
    expect(back.freePlays).toEqual({ roulette: 1 });
    const ok = file.state.roulette;
    const broken: unknown[] = [
      { ...ok, number: 37 },
      { ...ok, number: -1 },
      { ...ok, number: 2.5 },
      { ...ok, number: null },
      { ...ok, wagers: null },
      { ...ok, wagers: [], gift: null },
      { ...ok, wagers: [{ bet: { kind: 'green' }, stake: '1' }] },
      { ...ok, wagers: [{ bet: { kind: 'dozen', dozen: 4 }, stake: '1' }] },
      { ...ok, wagers: [{ bet: { kind: 'column', column: 0 }, stake: '1' }] },
      { ...ok, wagers: [{ bet: null, stake: '1' }] },
      { ...ok, gift: { bet: { kind: 'number', number: 40 }, stake: '1' } },
    ];
    for (const roulette of broken) {
      file.state.roulette = roulette;
      expect(deserializeState(JSON.stringify(file))).toMatchObject({ roulette: null, momLevel: 3 });
    }
  });

  it('casino: la tarjeta sin cobrar, las esperas y las jugadas gratis vuelven iguales', () => {
    const state = sampleState();
    state.incomePerMin = new Decimal('1.5e30');
    state.tables = { scratch: { cooldownMs: 12_000, totalMs: 60_000 } };
    state.freePlays = { scratch: 2 };
    state.scratch = {
      stake: new Decimal('5e30'),
      free: false,
      cells: ['paw', 'paw', 'paw', 'fish', 'fish', 'yarn', 'yarn', 'bell', 'mom'],
      payout: new Decimal('1.5e31'),
    };
    const back = deserializeState(serializeState(state, NOW));
    expect(back.incomePerMin.eq(state.incomePerMin)).toBe(true);
    expect(back.tables).toEqual(state.tables);
    expect(back.freePlays).toEqual({ scratch: 2 });
    expect(back.scratch?.cells).toEqual(state.scratch.cells);
    expect(back.scratch?.payout.eq(state.scratch.payout)).toBe(true);
  });

  it('casino: mesas y símbolos desconocidos se descartan sin romper la partida', () => {
    const file = JSON.parse(serializeState(sampleState(), NOW));
    file.state.tables = { scratch: { cooldownMs: 'x', totalMs: 5 }, ajedrez: { cooldownMs: 1 } };
    file.state.freePlays = { ajedrez: 3 };
    file.state.scratch = { stake: '1', free: false, cells: ['zanahoria'], payout: '0' };
    const back = deserializeState(JSON.stringify(file));
    expect(back).toMatchObject({ tables: {}, freePlays: {}, scratch: null, momLevel: 3 });
  });

  it('VIP: mejoras que no existen se ignoran y un nivel de más se recorta al máximo', () => {
    const file = JSON.parse(serializeState(sampleState(), NOW));
    file.state.vip = { feline_legacy: 4, telescope: 9, no_existe: 2 };
    const back = deserializeState(JSON.stringify(file));
    expect(back.vip).toEqual({ feline_legacy: 4, telescope: 1 });
    expect(back.chips).toBe(37);
  });

  it('logros y Rueda: ids desconocidos o repetidos y casillas que no existen se descartan', () => {
    const file = JSON.parse(serializeState(sampleState(), NOW));
    file.state.achievements = ['first_egg', 'no_existe', 'first_egg', 7];
    file.state.freeSpins = 2;
    file.state.wheelResult = 99;
    const back = deserializeState(JSON.stringify(file));
    expect(back.achievements).toEqual(['first_egg']);
    expect(back.freeSpins).toBe(2);
    expect(back.wheelResult).toBeNull();
  });

  it('v1 → v2: un guardado del Hito 2 recibe los ajustes nuevos sin perder nada', () => {
    const v1 = JSON.parse(serializeState(sampleState(), NOW));
    v1.version = 1;
    v1.state.settings = { lang: 'en', notation: 'scientific' };
    const back = deserializeState(JSON.stringify(v1));
    expect(back.settings).toEqual({
      lang: 'en',
      notation: 'scientific',
      reduceEffects: false,
      volume: DEFAULT_VOLUME,
    });
    expect(back.momLevel).toBe(3);
    expect(back.money.eq(new Decimal('1.2345e300'))).toBe(true);
  });

  it('un ajuste raro vuelve a su valor por defecto sin invalidar la partida', () => {
    const json = JSON.parse(serializeState(sampleState(), NOW));
    json.state.settings.reduceEffects = 'sí';
    json.state.settings.volume = { master: 7, sfx: 'alto', music: -1 };
    const back = deserializeState(JSON.stringify(json));
    expect(back.settings.reduceEffects).toBe(false);
    expect(back.settings.volume).toEqual({ master: 1, sfx: DEFAULT_VOLUME.sfx, music: 0 });
    delete json.state.settings.volume;
    expect(deserializeState(JSON.stringify(json)).settings.volume).toEqual(DEFAULT_VOLUME);
  });

  it('si falta una migración, falla con un error claro', () => {
    expect(() => migrate({}, 1, 2, {})).toThrow(/Falta la migración 1 → 2/);
  });
});

describe('exportar / importar (base64)', () => {
  it('ida y vuelta, incluso con espacios o saltos de línea al pegar', () => {
    const s = sampleState();
    const code = exportSave(s, NOW);
    expect(code).toMatch(/^[A-Za-z0-9+/=]+$/);
    const pasted = `  ${code.slice(0, 20)}\n${code.slice(20)}  `;
    const back = importSave(pasted);
    expect(plain(back.state)).toEqual(plain(s));
    expect(back.savedAt).toBe(NOW);
  });

  it('una fecha imposible no invalida la copia: se lee sin fecha', () => {
    const odd = JSON.parse(serializeState(sampleState(), NOW));
    odd.savedAt = 1e300;
    const back = importSave(btoa(JSON.stringify(odd)));
    expect(back.savedAt).toBeNull();
    expect(back.state.stats.momClicks).toBe(321);
  });

  it('una copia vieja se migra, y sin fecha también se lee', () => {
    const old = JSON.parse(serializeState(sampleState(), NOW));
    old.version = 14;
    delete old.savedAt;
    delete old.state.stats.playedMs;
    const back = importSave(btoa(JSON.stringify(old)));
    expect(back.savedAt).toBeNull();
    expect(back.state.stats).toMatchObject({ playedMs: 0, momClicks: 321 });
  });

  it('una copia cortada o de una versión más nueva se rechaza diciendo por qué', () => {
    const codeOf = (text: string): string => {
      try {
        importSave(text);
      } catch (err) {
        return err instanceof SaveError ? err.code : 'otra';
      }
      return 'ninguno';
    };
    const code = exportSave(sampleState(), NOW);
    expect(['badCode', 'notJson']).toContain(codeOf(code.slice(0, code.length / 2)));
    const future = JSON.parse(serializeState(sampleState(), NOW));
    future.version = SAVE_VERSION + 1;
    expect(codeOf(btoa(JSON.stringify(future)))).toBe('futureVersion');
  });

  it('acentos y ñ sobreviven (UTF-8)', () => {
    const json = JSON.parse(serializeState(createInitialState(), NOW));
    json.note = 'Mamá ñandú ¡sí!';
    const code = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(json))));
    expect(() => importSave(code)).not.toThrow();
  });

  it('un código roto da SaveError, no una excepción cualquiera', () => {
    expect(() => importSave('esto no es base64 !!!')).toThrow(SaveError);
    expect(() => importSave(btoa('hola'))).toThrow(SaveError);
  });
});

describe('cargar una copia y borrar la partida', () => {
  it('la copia trae todo lo suyo, pero no apaga "Reducir efectos" si aquí está encendido', () => {
    const copy = sampleState();
    copy.settings.reduceEffects = false;
    const calm = createInitialState('es', true);
    const restored = restoredState(copy, calm);
    expect(restored.settings).toEqual({ ...copy.settings, reduceEffects: true });
    expect(plain({ ...restored, settings: copy.settings })).toEqual(plain(copy));
    // Encendido en la copia: también queda encendido.
    copy.settings.reduceEffects = true;
    expect(restoredState(copy, createInitialState()).settings.reduceEffects).toBe(true);
  });

  it('borrar deja todo en cero menos los ajustes, que son una copia aparte', () => {
    const before = sampleState();
    const fresh = erasedState(before);
    expect(fresh.settings).toEqual(before.settings);
    expect(plain(fresh)).toEqual(plain({ ...createInitialState(), settings: before.settings }));
    fresh.settings.volume.master = 0.1;
    expect(before.settings.volume.master).toBe(0.5);
  });
});

describe('guardar y cargar con respaldo', () => {
  it('sin nada guardado: partida nueva sin problemas', () => {
    const r = readSave(new MemoryStorage(), () => createInitialState('en'));
    expect(r.source).toBe('new');
    expect(r.problem).toBeNull();
    expect(r.state.settings.lang).toBe('en');
  });

  it('carga lo último guardado; el guardado anterior queda como respaldo', () => {
    const storage = new MemoryStorage();
    const a = createInitialState();
    a.momLevel = 1;
    writeSave(storage, a, NOW);
    expect(storage.getItem(BACKUP_KEY)).toBeNull();
    const b = createInitialState();
    b.momLevel = 2;
    writeSave(storage, b, NOW + 15_000);
    expect(deserializeState(storage.getItem(BACKUP_KEY)!).momLevel).toBe(1);
    const r = readSave(storage, createInitialState);
    expect(r).toMatchObject({ source: 'main', problem: null });
    expect(r.state.momLevel).toBe(2);
  });

  it('si el principal está corrupto: carga el respaldo, avisa y guarda el texto roto aparte', () => {
    const storage = new MemoryStorage();
    const a = createInitialState();
    a.momLevel = 4;
    writeSave(storage, a, NOW);
    writeSave(storage, a, NOW + 1);
    storage.setItem(SAVE_KEY, '{"game":"gamble-cats","version":1,"sta');
    const r = readSave(storage, createInitialState);
    expect(r).toMatchObject({ source: 'backup', problem: 'mainCorrupt' });
    expect(r.state.momLevel).toBe(4);
    expect(storage.getItem(CORRUPT_KEY)).toContain('"sta');
  });

  it('un principal corrupto nunca pisa un respaldo bueno', () => {
    const storage = new MemoryStorage();
    writeSave(storage, sampleState(), NOW);
    writeSave(storage, sampleState(), NOW + 1);
    const goodBackup = storage.getItem(BACKUP_KEY);
    storage.setItem(SAVE_KEY, 'basura');
    writeSave(storage, createInitialState(), NOW + 2);
    expect(storage.getItem(BACKUP_KEY)).toBe(goodBackup);
  });

  it('si los dos están corruptos: partida nueva y aviso, sin romper el juego', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, 'basura 1');
    storage.setItem(BACKUP_KEY, 'basura 2');
    const r = readSave(storage, createInitialState);
    expect(r).toMatchObject({ source: 'new', problem: 'allCorrupt' });
    expect(storage.getItem(CORRUPT_KEY)).toBe('basura 1');
  });

  it('con el almacenamiento lleno: la partida se lee, y se guarda aunque no entre el respaldo', () => {
    const real = new FullStorage();
    const a = createInitialState();
    a.momLevel = 4;
    writeSave(real, a, NOW);
    real.full = true;
    const { storage, blocked } = openStorage(() => real);
    expect(blocked).toBe(false);
    expect(readSave(storage, createInitialState).state.momLevel).toBe(4);
    a.momLevel = 5;
    writeSave(storage, a, NOW);
    expect(storage.getItem(BACKUP_KEY)).toBeNull();
    expect(readSave(storage, createInitialState).state.momLevel).toBe(5);
  });

  it('lleno y sin lugar para la partida: avisa con un error y lo guardado sigue ahí', () => {
    const storage = new FullStorage();
    writeSave(storage, createInitialState(), NOW);
    const before = storage.getItem(SAVE_KEY);
    storage.full = true;
    expect(() => writeSave(storage, sampleState(), NOW)).toThrow('lleno');
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });

  it('lleno y con el guardado roto: el juego arranca igual', () => {
    const storage = new FullStorage();
    storage.setItem(SAVE_KEY, 'basura');
    storage.full = true;
    expect(readSave(storage, createInitialState)).toMatchObject({
      source: 'new',
      problem: 'allCorrupt',
    });
  });

  it('si el navegador no deja ni leer: se juega en la memoria, y se sabe', () => {
    const { storage, blocked } = openStorage(() => {
      throw new Error('bloqueado');
    });
    expect(blocked).toBe(true);
    writeSave(storage, sampleState(), NOW);
    expect(readSave(storage, createInitialState).source).toBe('main');
  });
});
