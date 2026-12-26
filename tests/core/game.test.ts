import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createGame, type GameCore } from '../../src/core/game';
import type { GameEvents } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { FAT_EGG_EVERY, FAT_EGG_MULT, LEVEL_GIFT_EGGS, NEW_CAT_MULT } from '../../src/core/economy';
import { getAbility } from '../../src/data/abilities';
import { getRarity } from '../../src/data/rarities';
import { getUpgrade } from '../../src/data/upgrades';
import { createInitialState, type Egg } from '../../src/core/state';

function newGame(seed = 1): GameCore {
  return createGame(createInitialState('es'), createRng(seed));
}

/** Registra todos los eventos emitidos, en orden. */
function record(game: GameCore): (keyof GameEvents)[] {
  const log: (keyof GameEvents)[] = [];
  const types: (keyof GameEvents)[] = [
    'mom:clicked',
    'bar:changed',
    'egg:dropped',
    'egg:cracked',
    'cat:revealed',
    'money:changed',
    'mom:levelUp',
    'state:replaced',
  ];
  for (const type of types) game.events.on(type, () => log.push(type));
  return log;
}

function putEgg(game: GameCore, egg: Partial<Egg> & Pick<Egg, 'rarity' | 'catId'>): Egg {
  const full: Egg = {
    id: game.state.nextEggId++,
    variant: 'normal',
    tapsLeft: 1,
    moneyMult: 1,
    fat: false,
    ...egg,
  };
  game.state.eggs.push(full);
  return full;
}

describe('click a Mamá → barra → huevo', () => {
  it('la canasta aguanta muchos huevos (tope alto, no 6)', () => {
    expect(newGame().basketCapacity()).toBeGreaterThanOrEqual(100);
  });

  it('10 clicks llenan la barra y cae 1 huevo; la barra vuelve a 0', () => {
    const game = newGame();
    const log = record(game);
    for (let i = 0; i < 9; i++) game.clickMom();
    expect(game.state.barProgress).toBe(9);
    expect(game.state.eggs).toHaveLength(0);
    game.clickMom();
    expect(game.state.eggs).toHaveLength(1);
    expect(game.state.barProgress).toBe(0);
    expect(game.state.stats.momClicks).toBe(10);
    expect(game.state.stats.eggsDropped).toBe(1);
    expect(log.filter((e) => e === 'egg:dropped')).toHaveLength(1);
    // El orden importa para la presentación: el click, luego el huevo, luego la barra.
    expect(log.slice(-3)).toEqual(['mom:clicked', 'egg:dropped', 'bar:changed']);
  });

  it('el huevo trae su rareza, gato y toques decididos al caer', () => {
    const game = newGame(3);
    for (let i = 0; i < 10; i++) game.clickMom();
    const egg = game.state.eggs[0]!;
    expect(egg.id).toBe(1);
    expect(egg.catId).toBeTruthy();
    expect(egg.tapsLeft).toBeGreaterThanOrEqual(1);
  });

  it('con la canasta llena la barra se queda llena y bloqueada', () => {
    const game = newGame();
    const capacity = game.basketCapacity();
    // Llenar la canasta sin abrir nada (el nivel de Mamá no sube: solo sube al abrir huevos).
    for (let i = 0; i < capacity * 10; i++) game.clickMom();
    expect(game.state.eggs).toHaveLength(capacity);
    for (let i = 0; i < 10; i++) game.clickMom();
    expect(game.isBarBlocked()).toBe(true);
    expect(game.state.barProgress).toBe(10);

    let gained = -1;
    game.events.on('mom:clicked', (e) => (gained = e.gained));
    const money = game.state.money;
    game.clickMom();
    expect(gained).toBe(0);
    expect(game.state.money.eq(money)).toBe(true); // ni progreso ni dinero
    expect(game.state.eggs).toHaveLength(capacity);

    // Al abrir un huevo, el que estaba esperando cae enseguida y la barra se vacía.
    const first = game.state.eggs[0]!;
    first.tapsLeft = 1;
    const log = record(game);
    game.tapEgg(first.id);
    expect(game.isBarBlocked()).toBe(false);
    expect(game.state.eggs).toHaveLength(capacity);
    expect(game.state.barProgress).toBe(0);
    expect(log.indexOf('egg:dropped')).toBeGreaterThan(log.indexOf('cat:revealed'));
  });
});

describe('abrir huevos → gato → dinero', () => {
  it('un Común se abre de un toque y da $1 ×3 la primera vez (NUEVO)', () => {
    const game = newGame();
    const egg = putEgg(game, { rarity: 'common', catId: 'michi_pan' });
    const revealed: GameEvents['cat:revealed'][] = [];
    game.events.on('cat:revealed', (e) => revealed.push(e));

    expect(game.tapEgg(egg.id)).toBe(true);
    expect(game.state.eggs).toHaveLength(0);
    expect(game.state.money.toNumber()).toBe(NEW_CAT_MULT);
    expect(game.state.cats.michi_pan).toBe(1);
    expect(game.state.catdex.michi_pan).toEqual({ seenGolden: false, seenHolo: false });
    expect(revealed[0]).toMatchObject({ catId: 'michi_pan', rarity: 'common', isNew: true });
    expect(revealed[0]!.money.toNumber()).toBe(NEW_CAT_MULT);
  });

  it('el segundo igual ya no es nuevo y cobra el bono de Álbum', () => {
    const game = newGame();
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'michi_pan' }).id);
    let last: GameEvents['cat:revealed'] | undefined;
    game.events.on('cat:revealed', (e) => (last = e));
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'michi_pan' }).id);
    expect(last?.isNew).toBe(false);
    // Álbum +1% y el logro "Primer huevo" (+2%) del primer gato.
    expect(last?.money.toNumber()).toBeCloseTo(1.01 * 1.02, 10);
    expect(game.state.cats.michi_pan).toBe(2);
  });

  it('un Épico necesita 2 toques: el primero lo agrieta', () => {
    const game = newGame();
    const egg = putEgg(game, { rarity: 'epic', catId: 'magnate', tapsLeft: 2 });
    const log = record(game);
    game.tapEgg(egg.id);
    expect(log).toEqual(['egg:cracked']);
    expect(game.state.eggs[0]?.tapsLeft).toBe(1);
    game.tapEgg(egg.id);
    expect(log).toContain('cat:revealed');
    expect(game.state.money.toNumber()).toBe(getRarity('epic').baseValue * NEW_CAT_MULT);
  });

  it('variante dorada: ×5 y queda el sello en el Catdex', () => {
    const game = newGame();
    let ev: GameEvents['cat:revealed'] | undefined;
    game.events.on('cat:revealed', (e) => (ev = e));
    game.tapEgg(putEgg(game, { rarity: 'special', catId: 'crupier', variant: 'golden' }).id);
    expect(ev?.isNewVariant).toBe(true);
    expect(game.state.money.toNumber()).toBe(getRarity('special').baseValue * 5 * NEW_CAT_MULT);
    expect(game.state.catdex.crupier?.seenGolden).toBe(true);
  });

  it('tocar un huevo que no existe no hace nada', () => {
    const game = newGame();
    expect(game.tapEgg(999)).toBe(false);
  });
});

describe('nivel de Mamá', () => {
  it('cada huevo da 1 XP; con 5 sube a nivel 1 y la barra pide 16 clicks', () => {
    const game = newGame();
    const levels: number[] = [];
    game.events.on('mom:levelUp', (e) => levels.push(e.level));
    for (let i = 0; i < 5; i++) game.tapEgg(putEgg(game, { rarity: 'common', catId: 'bolita' }).id);
    expect(game.state.momLevel).toBe(1);
    expect(game.state.momXp).toBe(0);
    expect(levels).toEqual([1]);
    expect(game.clicksRequired()).toBe(16);
  });

  it('el dinero usa el nivel que tenía Mamá al abrir el huevo', () => {
    const game = newGame();
    game.state.momLevel = 2;
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'bolita' }).id);
    expect(game.state.money.toNumber()).toBeCloseTo(1.6 ** 2 * NEW_CAT_MULT, 10);
  });

  it('al subir de nivel suelta 2 huevos de regalo, justo antes del aviso', () => {
    const game = newGame();
    game.state.momXp = 4;
    const log = record(game);
    const incoming: GameEvents['eggs:incoming'][] = [];
    game.events.on('eggs:incoming', (e) => incoming.push(e));
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'bolita' }).id);
    expect(incoming).toEqual([{ count: LEVEL_GIFT_EGGS, source: 'level' }]);
    expect(game.state.eggs).toHaveLength(LEVEL_GIFT_EGGS);
    const level = log.indexOf('mom:levelUp');
    expect(log.slice(level - 2, level)).toEqual(['egg:dropped', 'egg:dropped']);
  });
});

describe('todo el dinero sale de los huevos (GDD §2.4)', () => {
  /** Llena la barra de a un huevo y devuelve los que cayeron de ahí (no los de regalo). */
  const barEgg = (game: GameCore): Egg => {
    const dropped: Egg[] = [];
    const off = game.events.on('egg:dropped', (e) => dropped.push(e.egg));
    game.state.barProgress = game.clicksRequired() - 1;
    game.clickMom();
    off();
    game.state.eggs.length = 0;
    expect(dropped).toHaveLength(1);
    return dropped[0]!;
  };

  it('clickear a Mamá no da dinero, ni con un Frenesí', () => {
    const game = newGame();
    game.state.buffs.push({
      source: 'frenzy',
      stat: 'money',
      mult: 5,
      msLeft: 60_000,
      durationMs: 60_000,
    });
    for (let i = 0; i < 50; i++) game.clickMom();
    expect(game.state.money.toNumber()).toBe(0);
    expect(game.state.eggs.length).toBeGreaterThan(0);
  });

  it('un gato paga ×3 la primera vez, y lo normal desde la segunda', () => {
    const game = newGame();
    const earned = (): number => {
      const before = game.state.money;
      game.tapEgg(putEgg(game, { rarity: 'common', catId: 'michi_pan' }).id);
      return game.state.money.sub(before).toNumber();
    };
    const first = earned();
    const second = earned();
    expect(first).toBeCloseTo(NEW_CAT_MULT, 10); // un común vale 1
    expect(second).toBeGreaterThanOrEqual(1);
    expect(second).toBeLessThan(1.1); // solo el bono de Álbum
  });

  it('cada 10 huevos de la barra sale uno gordo, siempre', () => {
    const game = newGame();
    const fat = Array.from({ length: FAT_EGG_EVERY * 3 }, () => barEgg(game).fat);
    const every = Array.from({ length: FAT_EGG_EVERY }, (_, i) => i === FAT_EGG_EVERY - 1);
    expect(fat).toEqual([...every, ...every, ...every]);
    expect(game.state.fatProgress).toBe(0);
  });

  it('los huevos de regalo y los de una habilidad no cuentan para el gordo', () => {
    const game = newGame();
    game.state.fatProgress = FAT_EGG_EVERY - 1;
    game.state.abilities.egg_rain = { cooldownMs: 0 };
    expect(game.useAbility('egg_rain')).toBe(true);
    expect(game.state.eggs.length).toBeGreaterThan(0);
    expect(game.state.eggs.some((e) => e.fat)).toBe(false);
    expect(game.state.fatProgress).toBe(FAT_EGG_EVERY - 1);
    expect(barEgg(game).fat).toBe(true);
  });

  it('el gordo paga ×5 y se multiplica con el buff que traía y con el gato nuevo', () => {
    const paid = (egg: Partial<Egg>, known: boolean): number => {
      const game = newGame();
      if (known) game.state.catdex.michi_pan = { seenGolden: false, seenHolo: false };
      game.tapEgg(putEgg(game, { rarity: 'common', catId: 'michi_pan', ...egg }).id);
      return game.state.money.toNumber();
    };
    const base = paid({}, true);
    expect(paid({ fat: true }, true) / base).toBeCloseTo(FAT_EGG_MULT, 8);
    expect(paid({ fat: true, moneyMult: 5 }, true) / base).toBeCloseTo(FAT_EGG_MULT * 5, 8);
    expect(paid({ fat: true }, false)).toBeCloseTo(FAT_EGG_MULT * NEW_CAT_MULT, 8);
  });
});

describe('partida completa con semilla', () => {
  it('es repetible: misma semilla, mismo resultado', () => {
    const play = (seed: number): string => {
      const game = newGame(seed);
      for (let i = 0; i < 500; i++) {
        game.clickMom();
        const egg = game.state.eggs[0];
        if (egg && i % 3 === 0) game.tapEgg(egg.id);
      }
      return JSON.stringify({ ...game.state, money: game.state.money.toString(), stats: null });
    };
    expect(play(77)).toBe(play(77));
  });

  it('replaceState cambia la partida y avisa', () => {
    const game = newGame();
    const log = record(game);
    const other = createInitialState('en');
    game.replaceState(other);
    expect(game.state).toBe(other);
    expect(log).toEqual(['state:replaced']);
  });
});

describe('Tienda: comprar mejoras (GDD §5)', () => {
  it('comprar cobra, sube el nivel y avisa; sin dinero no hace nada', () => {
    const game = newGame();
    expect(game.buyUpgrade('strong_paws', 1)).toBe(false);
    game.state.money = new Decimal(25);
    const bought: GameEvents['upgrade:bought'][] = [];
    const deltas: number[] = [];
    game.events.on('upgrade:bought', (e) => bought.push(e));
    game.events.on('money:changed', (e) => deltas.push(e.delta.toNumber()));
    expect(game.buyUpgrade('strong_paws', 1)).toBe(true);
    expect(game.upgradeLevel('strong_paws')).toBe(1);
    const price = getUpgrade('strong_paws')!.baseCost;
    expect(game.state.money.toNumber()).toBeCloseTo(25 - price, 10);
    expect(bought).toEqual([{ id: 'strong_paws', level: 1, count: 1 }]);
    expect(deltas).toEqual([-price]);
    expect(game.clickPower()).toBe(2);
    expect(game.buyUpgrade('no_existe', 1)).toBe(false);
  });

  it('MAX compra todo lo que alcanza', () => {
    const game = newGame();
    game.state.money = new Decimal(1000);
    const quote = game.quoteUpgrade('strong_paws', 'max');
    expect(game.buyUpgrade('strong_paws', 'max')).toBe(true);
    expect(game.upgradeLevel('strong_paws')).toBe(quote.count);
    expect(game.quoteUpgrade('strong_paws', 1).affordable).toBe(false);
  });

  it('Patitas Fuertes: cada click suma más a la barra', () => {
    const game = newGame();
    game.state.upgrades.strong_paws = 4;
    game.clickMom();
    expect(game.state.barProgress).toBe(5);
  });

  it('Barra Exprés que deja la barra llena hace caer el huevo al comprarla', () => {
    const game = newGame();
    for (let i = 0; i < 9; i++) game.clickMom();
    game.state.money = new Decimal(1e6);
    game.state.upgrades.express_bar = 1;
    expect(game.clicksRequired()).toBe(10); // ceil(9.3)
    game.buyUpgrade('express_bar', 1); // nivel 2: ceil(8.649) = 9 ≤ 9 de progreso
    expect(game.state.eggs).toHaveLength(1);
    expect(game.state.barProgress).toBe(0);
  });

  it('Leche de Oro multiplica el dinero de cada gato', () => {
    const game = newGame();
    game.state.upgrades.golden_milk = 2;
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'michi_pan' }).id);
    expect(game.state.money.toNumber()).toBeCloseTo(1.25 ** 2 * NEW_CAT_MULT, 10);
  });

  it('Nido Extra: caen varios huevos por barra', () => {
    const game = newGame();
    game.state.upgrades.extra_nest = 2;
    for (let i = 0; i < 10; i++) game.clickMom();
    expect(game.state.eggs).toHaveLength(3);
  });

  it('Trébol y Midas llegan a la tirada (y a la tabla del Catdex)', () => {
    const game = newGame();
    game.state.upgrades.four_leaf = 3;
    game.state.upgrades.midas_touch = 1;
    expect(game.rollOptions()).toEqual({ luckLevel: 3, cosmicUnlocked: false, goldenMult: 1.15 });
  });
});

describe('combo y críticos (GDD §2.1)', () => {
  it('clicks rápidos suben el combo; el multiplicador solo cuenta hasta Racha Gatuna', () => {
    const game = newGame();
    for (let i = 0; i < 5; i++) {
      game.clickMom();
      game.tick(100);
    }
    expect(game.combo()).toEqual({ count: 4, mult: 1, max: 0 });
    expect(game.state.barProgress).toBe(5); // sin Racha Gatuna el combo no suma
    game.state.upgrades.cat_streak = 1; // máximo 10
    game.clickMom();
    expect(game.combo()).toMatchObject({ count: 5, max: 10 });
    expect(game.combo().mult).toBeCloseTo(1.1, 12);
    expect(game.state.barProgress).toBeCloseTo(6.1, 12);
  });

  it('el combo se pierde tras 1,5 s sin clickear y avisa', () => {
    const game = newGame();
    for (let i = 0; i < 4; i++) {
      game.clickMom();
      game.tick(100);
    }
    const changes: GameEvents['combo:changed'][] = [];
    game.events.on('combo:changed', (e) => changes.push(e));
    for (let i = 0; i < 8; i++) game.tick(200);
    expect(game.combo().count).toBe(0);
    expect(changes).toEqual([{ count: 0, mult: 1, max: 0, lost: true }]);
    expect(game.state.stats.maxCombo).toBe(3);
  });

  it('crítico: suma ×10 y cuenta en las estadísticas', () => {
    const game = newGame(4);
    game.state.upgrades.crit_swipe = 25; // 50%
    let crits = 0;
    let normal = 0;
    game.events.on('mom:clicked', (e) => {
      if (e.crit) {
        crits++;
        expect(e.gained).toBe(10);
      } else {
        normal++;
        expect(e.gained).toBe(1);
      }
    });
    for (let i = 0; i < 400; i++) {
      game.clickMom();
      game.tick(1000); // lento: sin combo
      game.state.eggs.length = 0; // que la canasta no se llene
    }
    expect(crits + normal).toBe(400);
    expect(crits / 400).toBeGreaterThan(0.4);
    expect(crits / 400).toBeLessThan(0.6);
    expect(game.state.stats.crits).toBe(crits);
  });

  it('sin Zarpazo Crítico no se gasta azar en el click (partidas con semilla iguales)', () => {
    // Con 30 clicks caen 3 huevos; el primero es el mismo que con solo 10 clicks.
    const game = newGame(9);
    for (let i = 0; i < 30; i++) game.clickMom();
    expect(game.state.eggs[0]).toEqual(newGameEgg(9));
  });
});

/** El primer huevo de una partida con esta semilla (10 clicks sin mejoras). */
function newGameEgg(seed: number): Egg {
  const game = newGame(seed);
  for (let i = 0; i < 10; i++) game.clickMom();
  return game.state.eggs[0]!;
}

describe('Patita Mecánica', () => {
  it('hace clicks solos mientras corre el tiempo, sin tocar el combo', () => {
    const game = newGame();
    game.state.upgrades.robo_paw = 4; // 4 × 0,25 = 1 click por segundo
    let auto = 0;
    game.events.on('mom:autoClicked', () => auto++);
    for (let t = 0; t < 10_000; t += 50) game.tick(50);
    expect(auto).toBe(10);
    expect(game.state.eggs).toHaveLength(1);
    expect(game.combo().count).toBe(0);
    expect(game.state.stats.momClicks).toBe(0);
  });

  it('un salto de una hora (pestaña oculta) no da una hora de clicks', () => {
    const game = newGame();
    game.state.upgrades.robo_paw = 20;
    game.tick(3_600_000);
    expect(game.state.barProgress + game.state.eggs.length * 10).toBeLessThanOrEqual(5);
  });
});

describe('Patita Barredora (abrir pasando el mouse)', () => {
  it('sin la mejora, pasar el mouse no abre nada', () => {
    const game = newGame();
    const egg = putEgg(game, { rarity: 'common', catId: 'michi_pan' });
    expect(game.canSweep(egg.id)).toBe(false);
    expect(game.sweepEgg(egg.id)).toBe(false);
    expect(game.state.eggs).toHaveLength(1);
  });

  it('cada nivel suma una rareza: Común, Poco común, Especial', () => {
    const game = newGame();
    const common = putEgg(game, { rarity: 'common', catId: 'michi_pan' });
    const uncommon = putEgg(game, { rarity: 'uncommon', catId: 'dadito' });
    const special = putEgg(game, { rarity: 'special', catId: 'crupier' });
    game.state.upgrades.sweeping_paw = 1;
    expect([common, uncommon, special].map((e) => game.canSweep(e.id))).toEqual([
      true,
      false,
      false,
    ]);
    game.state.upgrades.sweeping_paw = 3;
    expect([common, uncommon, special].map((e) => game.canSweep(e.id))).toEqual([true, true, true]);
    let opened = 0;
    game.events.on('cat:revealed', () => opened++);
    for (const e of [common, uncommon, special]) expect(game.sweepEgg(e.id)).toBe(true);
    expect(opened).toBe(3);
    expect(game.state.eggs).toHaveLength(0);
  });

  it('del Épico en adelante siempre hace falta el click, aunque se suban niveles de más', () => {
    const game = newGame();
    game.state.upgrades.sweeping_paw = 99;
    const epic = putEgg(game, { rarity: 'epic', catId: 'magnate', tapsLeft: 2 });
    expect(game.canSweep(epic.id)).toBe(false);
    expect(game.sweepEgg(epic.id)).toBe(false);
    expect(game.state.eggs[0]?.tapsLeft).toBe(2);
    expect(game.sweepEgg(12345)).toBe(false);
  });
});

describe('habilidades (GDD §5.1)', () => {
  const rich = (seed = 1): GameCore => {
    const game = newGame(seed);
    game.state.money = new Decimal(1e9);
    return game;
  };

  it('se compran una vez; usarlas arranca la espera y al terminar avisan', () => {
    const game = rich();
    expect(game.useAbility('happy_hour')).toBe(false); // no comprada
    expect(game.buyAbility('happy_hour')).toBe(true);
    expect(game.buyAbility('happy_hour')).toBe(false); // ya la tiene
    expect(game.state.money.toNumber()).toBe(1e9 - getAbility('happy_hour')!.price);
    expect(game.abilityReady('happy_hour')).toBe(true);

    const ready: string[] = [];
    game.events.on('ability:ready', (e) => ready.push(e.id));
    expect(game.useAbility('happy_hour')).toBe(true);
    expect(game.useAbility('happy_hour')).toBe(false); // esperando
    for (let t = 0; t < getAbility('happy_hour')!.cooldownMs; t += 250) game.tick(250);
    expect(ready).toEqual(['happy_hour']);
    expect(game.abilityReady('happy_hour')).toBe(true);
  });

  it('Hora Feliz: dinero ×5 durante 30 s', () => {
    const game = rich();
    game.state.money = new Decimal(getAbility('happy_hour')!.price);
    game.buyAbility('happy_hour');
    game.useAbility('happy_hour');
    expect(game.moneyMult().toNumber()).toBe(5);
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'michi_pan', moneyMult: 5 }).id);
    expect(game.state.money.toNumber()).toBe(5 * NEW_CAT_MULT);
    const ended: string[] = [];
    game.events.on('buff:ended', (e) => ended.push(e.buff.source));
    for (let t = 0; t < 30_000; t += 250) game.tick(250);
    expect(ended).toEqual(['happy_hour']);
    // Queda el +2% del logro "Primer huevo".
    expect(game.moneyMult().toNumber()).toBe(1.02);
  });

  it('el multiplicador se pega al huevo cuando cae: guardar huevos no sirve', () => {
    const game = rich();
    game.buyAbility('happy_hour');
    const drop = (): Egg => {
      for (let i = 0; i < 10; i++) game.clickMom();
      return game.state.eggs[game.state.eggs.length - 1]!;
    };
    const before = drop();
    game.useAbility('happy_hour');
    const during = drop();
    expect([before.moneyMult, during.moneyMult]).toEqual([1, 5]);

    // El de antes, abierto en plena Hora Feliz, vale lo normal; el de durante, ×5 aunque ya terminó.
    const paid: number[] = [];
    game.events.on('cat:revealed', (e) => {
      paid.push(
        e.money.div(getRarity(e.rarity).baseValue * (e.isNew ? NEW_CAT_MULT : 1)).toNumber(),
      );
    });
    const open = (egg: Egg): void => {
      egg.variant = 'normal';
      egg.tapsLeft = 1;
      game.tapEgg(egg.id);
    };
    open(before);
    for (let t = 0; t < 31_000; t += 250) game.tick(250);
    expect(game.state.buffs).toHaveLength(0);
    open(during);
    expect(paid[0]).toBeLessThan(1.5); // logros y Álbum, sin el ×5
    expect(paid[1]).toBeGreaterThanOrEqual(5);
    expect(paid[1]).toBeLessThan(7);
  });

  it('Lluvia de Huevos: caen 10 aunque la canasta esté llena', () => {
    const game = rich();
    game.buyAbility('egg_rain');
    while (!game.isBarBlocked()) game.clickMom();
    const before = game.state.eggs.length;
    game.useAbility('egg_rain');
    expect(game.state.eggs.length).toBe(before + 10);
  });

  it('Todo al Rojo: el próximo huevo es como mínimo Épico (y solo ese)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const game = rich(seed);
      game.buyAbility('all_on_red');
      game.useAbility('all_on_red');
      for (let i = 0; i < 10; i++) game.clickMom();
      const egg = game.state.eggs[0]!;
      expect(['epic', 'legendary', 'mythic']).toContain(egg.rarity);
      expect(game.state.nextEggMinRarity).toBeNull();
    }
  });
});

describe('renacer y Árbol Cósmico (Hito 7)', () => {
  it('rebirth(): sin el mínimo no hace nada; con él da fichas, reinicia y avisa', () => {
    const game = newGame();
    expect(game.rebirth()).toBeNull();
    game.state.cats = { luna: 3 };
    game.state.money = new Decimal(1e6);
    const events: string[] = [];
    game.events.on('rebirth:done', (e) => events.push(`rebirth:${e.chips}:${e.rebirths}`));
    game.events.on('state:replaced', () => events.push('replaced'));
    expect(game.chips().total).toBe(150);
    expect(game.rebirth()).toBe(150);
    expect(events).toEqual(['rebirth:150:1', 'replaced']);
    expect(game.state.chips).toBe(150);
    expect(game.state.money.eq(0)).toBe(true);
    expect(game.state.cats).toEqual({});
  });

  it('el logro "Primer renacer" salta en el tick siguiente (con las escenas ya nuevas)', () => {
    const game = newGame();
    game.state.cats = { luna: 3 };
    const unlocked: string[] = [];
    game.events.on('achievement:unlocked', (e) => unlocked.push(e.id));
    game.rebirth();
    expect(unlocked).toEqual([]);
    game.tick(16);
    expect(unlocked).toContain('first_rebirth');
  });

  it('buyVip: cobra fichas, sube el nivel y respeta el máximo', () => {
    const game = newGame();
    game.state.chips = 1000;
    game.state.vip = { born_lucky: 1, golden_lure: 1 };
    const cost = game.quoteVip('telescope').cost;
    expect(game.buyVip('telescope')).toBe(true);
    expect(game.state.chips).toBe(1000 - cost);
    expect(game.vipLevel('telescope')).toBe(1);
    expect(game.buyVip('telescope')).toBe(false);
    expect(game.buyVip('no_existe')).toBe(false);
    game.state.chips = 0;
    expect(game.buyVip('feline_legacy')).toBe(false);
  });

  it('Herencia Felina multiplica el dinero; Suerte de Nacimiento suma suerte a la tirada', () => {
    const game = newGame();
    const before = game.moneyMult();
    game.state.vip = { feline_legacy: 2, born_lucky: 1 };
    expect(game.moneyMult().div(before).toNumber()).toBeCloseTo(2.25);
    expect(game.rollOptions().luckLevel).toBe(2);
  });

  it('Telescopio: desbloquea el Cósmico en la tirada', () => {
    const game = newGame();
    expect(game.rollOptions().cosmicUnlocked).toBe(false);
    game.state.vip = { telescope: 1 };
    expect(game.rollOptions().cosmicUnlocked).toBe(true);
  });

  it('Mamá Veterana: la barra pide menos clicks', () => {
    const game = newGame();
    expect(game.clicksRequired()).toBe(10);
    game.state.vip = { veteran_mom: 2 };
    expect(game.clicksRequired()).toBe(9); // 10 × 0.81 = 8,1 → 9
  });

  it('Capital Inicial comprado a mitad de partida da la diferencia ya mismo', () => {
    const game = newGame();
    game.state.chips = 10_000;
    game.state.money = new Decimal(5);
    game.state.vip = { feline_legacy: 1 };
    game.buyVip('seed_money');
    expect(game.state.money.eq(1005)).toBe(true);
    game.buyVip('seed_money');
    expect(game.state.money.eq(10_005)).toBe(true);
  });

  it('árbol: un nodo pide a su padre con al menos un nivel; las raíces no piden nada', () => {
    const game = newGame();
    game.state.chips = 10_000;
    expect(game.quoteVip('telescope')).toMatchObject({ locked: true, affordable: false });
    expect(game.buyVip('telescope')).toBe(false);
    expect(game.buyVip('golden_lure')).toBe(false);
    expect(game.buyVip('born_lucky')).toBe(true);
    expect(game.buyVip('golden_lure')).toBe(true);
    expect(game.quoteVip('telescope')).toMatchObject({ locked: false, affordable: true });
    expect(game.buyVip('telescope')).toBe(true);
  });

  it('Nido Generoso: la fracción de huevos por barra es la probabilidad de uno de más', () => {
    const count = (vip: Record<string, number>): number => {
      const game = newGame();
      game.state.vip = vip;
      let eggs = 0;
      game.events.on('egg:dropped', () => eggs++);
      for (let bar = 0; bar < 400; bar++) {
        for (let c = 0; c < game.clicksRequired(); c++) game.clickMom();
        game.state.eggs = [];
      }
      return eggs;
    };
    expect(count({})).toBe(400);
    const extra = count({ generous_nest: 2 }) - 400; // 40% de las barras
    expect(extra).toBeGreaterThan(120);
    expect(extra).toBeLessThan(200);
    expect(count({ generous_nest: 5 })).toBe(800); // 100%: siempre dos
  });

  it('las ramas ♠ y ♥ suman a la Tienda: click, críticos, combo, Patita, dorados y Barredora', () => {
    const game = newGame();
    const before = game.modifiers();
    game.state.vip = {
      feline_strength: 2,
      sharp_claw: 3,
      eternal_combo: 1,
      inherited_paw: 2,
      golden_glow: 1,
      inherited_sweep: 1,
    };
    const m = game.modifiers();
    expect(m.clickPower).toBe(before.clickPower + 2);
    expect(m.critChance).toBeCloseTo(before.critChance + 0.06);
    expect(m.comboMax).toBe(before.comboMax + 10);
    expect(m.autoClicks).toBe(before.autoClicks + 1);
    expect(m.goldenMult).toBeCloseTo(before.goldenMult * 1.25);
    expect(m.sweepRarities).toBe(before.sweepRarities + 1);
  });

  it('Cliente Habitual: el Crupier llega antes', () => {
    const firstVisit = (vip: Record<string, number>): number => {
      const game = newGame();
      game.state.vip = vip;
      game.replaceState(game.state);
      let at = -1;
      game.events.on('dealer:arrived', () => {
        if (at < 0) at = elapsed;
      });
      let elapsed = 0;
      while (at < 0 && elapsed < 3_600_000) {
        game.clickMom(); // la espera solo corre mientras se juega
        game.tick(1000);
        elapsed += 250; // un paso nunca avanza más de MAX_TICK_MS
      }
      return at;
    };
    const normal = firstVisit({});
    const regular = firstVisit({ regular_client: 4 }); // ×1,75
    expect(regular).toBeLessThan(normal);
    expect(regular / normal).toBeCloseTo(1 / 1.15 ** 4, 1);
  });

  it('Abrelatas: los huevos hasta Épico se abren solos a los 3 s; el Legendario espera', () => {
    const game = newGame();
    putEgg(game, { rarity: 'common', catId: 'michi_pan' });
    putEgg(game, { rarity: 'epic', catId: 'magnate', tapsLeft: 2 });
    const legend = putEgg(game, { rarity: 'legendary', catId: 'rey_poker', tapsLeft: 2 });
    for (let t = 0; t < 13; t++) game.tick(250);
    // Sin el Abrelatas no se abre nada.
    expect(game.state.eggs.length).toBe(3);
    game.state.vip = { auto_opener: 1 };
    for (let t = 0; t < 11; t++) game.tick(250);
    expect(game.state.eggs.length).toBe(3); // 2,75 s
    game.tick(250);
    expect(game.state.eggs.map((e) => e.id)).toEqual([legend.id]);
    expect(game.state.cats).toMatchObject({ michi_pan: 1, magnate: 1 });
  });
});
