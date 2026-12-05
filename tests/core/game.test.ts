import { describe, expect, it } from 'vitest';
import { createGame, type GameCore } from '../../src/core/game';
import type { GameEvents } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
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
  const full: Egg = { id: game.state.nextEggId++, variant: 'normal', tapsLeft: 1, ...egg };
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
    game.clickMom();
    expect(gained).toBe(0);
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
  it('un Común se abre de un toque y da $1 la primera vez (NUEVO)', () => {
    const game = newGame();
    const egg = putEgg(game, { rarity: 'common', catId: 'michi_pan' });
    const revealed: GameEvents['cat:revealed'][] = [];
    game.events.on('cat:revealed', (e) => revealed.push(e));

    expect(game.tapEgg(egg.id)).toBe(true);
    expect(game.state.eggs).toHaveLength(0);
    expect(game.state.money.toNumber()).toBe(1);
    expect(game.state.cats.michi_pan).toBe(1);
    expect(game.state.catdex.michi_pan).toEqual({ seenGolden: false, seenHolo: false });
    expect(revealed[0]).toMatchObject({ catId: 'michi_pan', rarity: 'common', isNew: true });
    expect(revealed[0]!.money.toNumber()).toBe(1);
  });

  it('el segundo igual ya no es nuevo y cobra el bono de Álbum', () => {
    const game = newGame();
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'michi_pan' }).id);
    let last: GameEvents['cat:revealed'] | undefined;
    game.events.on('cat:revealed', (e) => (last = e));
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'michi_pan' }).id);
    expect(last?.isNew).toBe(false);
    expect(last?.money.toNumber()).toBeCloseTo(1.01, 10);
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
    expect(game.state.money.toNumber()).toBe(300);
  });

  it('variante dorada: ×5 y queda el sello en el Catdex', () => {
    const game = newGame();
    let ev: GameEvents['cat:revealed'] | undefined;
    game.events.on('cat:revealed', (e) => (ev = e));
    game.tapEgg(putEgg(game, { rarity: 'special', catId: 'crupier', variant: 'golden' }).id);
    expect(ev?.isNewVariant).toBe(true);
    expect(game.state.money.toNumber()).toBe(200);
    expect(game.state.catdex.crupier?.seenGolden).toBe(true);
  });

  it('tocar un huevo que no existe no hace nada', () => {
    const game = newGame();
    expect(game.tapEgg(999)).toBe(false);
  });
});

describe('nivel de Mamá', () => {
  it('cada huevo da 1 XP; con 5 sube a nivel 1 y la barra pide 11 clicks', () => {
    const game = newGame();
    const levels: number[] = [];
    game.events.on('mom:levelUp', (e) => levels.push(e.level));
    for (let i = 0; i < 5; i++) game.tapEgg(putEgg(game, { rarity: 'common', catId: 'bolita' }).id);
    expect(game.state.momLevel).toBe(1);
    expect(game.state.momXp).toBe(0);
    expect(levels).toEqual([1]);
    expect(game.clicksRequired()).toBe(11);
  });

  it('el dinero usa el nivel que tenía Mamá al abrir el huevo', () => {
    const game = newGame();
    game.state.momLevel = 2;
    game.tapEgg(putEgg(game, { rarity: 'common', catId: 'bolita' }).id);
    expect(game.state.money.toNumber()).toBeCloseTo(1.35 ** 2, 10);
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
