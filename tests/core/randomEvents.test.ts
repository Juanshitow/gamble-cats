import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createGame, type GameCore } from '../../src/core/game';
import { createIncomeMeter } from '../../src/core/income';
import { rollWheel, wheelLayout } from '../../src/core/minigames/wheel';
import { createRng } from '../../src/core/rng';
import { createInitialState } from '../../src/core/state';
import { rarityIndex } from '../../src/data/rarities';
import {
  CHIP_PRIZES,
  DEALER,
  DEALER_WHEEL_SHARE,
  GOLDEN_CHIP,
  WHEEL_SLICES,
  type WeightedReward,
} from '../../src/data/events';
import type { RewardOutcome } from '../../src/core/rewards';

function newGame(seed = 1, eventSeed = 2): GameCore {
  return createGame(createInitialState('es'), createRng(seed), {
    eventRng: createRng(eventSeed),
  });
}

/** Avanza el reloj en pasos de 250 ms (sin jugar: nadie clickea). */
function advance(game: GameCore, ms: number): void {
  for (let t = 0; t < ms; t += 250) game.tick(250);
}

/** Lo mismo, jugando: un click a Mamá por paso. */
function play(game: GameCore, ms: number): void {
  for (let t = 0; t < ms; t += 250) {
    game.clickMom();
    game.tick(250);
  }
}

const sum = (list: readonly WeightedReward[]): number => list.reduce((a, p) => a + p.weight, 0);

describe('tablas de premios (GDD §6)', () => {
  it('los pesos de la Ficha y de la Rueda suman 100 y los ids no se repiten', () => {
    expect(sum(CHIP_PRIZES)).toBe(100);
    expect(sum(WHEEL_SLICES)).toBe(100);
    expect(WHEEL_SLICES).toHaveLength(8);
    expect(new Set(WHEEL_SLICES.map((s) => s.id)).size).toBe(8);
    expect(new Set(CHIP_PRIZES.map((s) => s.id)).size).toBe(CHIP_PRIZES.length);
  });

  it('el huevo Legendario garantizado es la casilla más chica', () => {
    const legendary = WHEEL_SLICES.find((s) => s.id === 'legendary_egg')!;
    for (const s of WHEEL_SLICES) expect(s.weight).toBeGreaterThanOrEqual(legendary.weight);
  });

  it('cada casilla ocupa en la rueda lo mismo que su probabilidad', () => {
    const layout = wheelLayout();
    expect(layout[0]!.start).toBe(0);
    expect(layout[layout.length - 1]!.end).toBeCloseTo(1, 10);
    for (const s of layout) expect(s.end - s.start).toBeCloseTo(s.chance, 10);
  });

  it('la tirada de la Rueda respeta las probabilidades (semilla fija)', () => {
    const rng = createRng(123);
    const counts = new Array<number>(WHEEL_SLICES.length).fill(0);
    const n = 50_000;
    for (let i = 0; i < n; i++) counts[rollWheel(rng)]!++;
    WHEEL_SLICES.forEach((s, i) => expect(counts[i]! / n).toBeCloseTo(s.weight / 100, 2));
  });
});

describe('medidor de ingresos (Botín)', () => {
  it('lleva lo ganado en la ventana a los minutos pedidos', () => {
    const m = createIncomeMeter(5 * 60_000, 60_000);
    // $100 por minuto durante 5 minutos.
    for (let min = 0; min < 5; min++) m.add(min * 60_000, new Decimal(100));
    // Al minuto 5 la ventana (5 min) tiene 500 → 15 min = 1500.
    expect(m.estimate(5 * 60_000 - 1, 15).toNumber()).toBeCloseTo(1500, 0);
  });

  it('al empezar no divide por casi nada: usa al menos el mínimo de tiempo', () => {
    const m = createIncomeMeter(5 * 60_000, 60_000);
    m.add(1000, new Decimal(50));
    // 50 en "un minuto" → 15 min = 750 (no 50 / 1 s).
    expect(m.estimate(2000, 15).toNumber()).toBeCloseTo(750, 5);
  });

  it('olvida lo que quedó fuera de la ventana', () => {
    const m = createIncomeMeter(60_000, 60_000);
    m.add(0, new Decimal(1000));
    m.add(90_000, new Decimal(10));
    expect(m.estimate(90_000, 1).toNumber()).toBeCloseTo(10, 5);
  });
});

describe('Ficha Dorada', () => {
  it('aparece entre 60 y 180 s y se va a los 10 s si nadie la toca', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const game = newGame(1, seed);
      let spawnedAt: number | null = null;
      let expiredAt: number | null = null;
      let t = 0;
      game.events.on('chip:spawned', () => (spawnedAt ??= t));
      game.events.on('chip:expired', () => (expiredAt ??= t));
      while (expiredAt === null && t < 400_000) {
        t += 250;
        play(game, 250);
      }
      expect(spawnedAt).not.toBeNull();
      expect(spawnedAt!).toBeGreaterThanOrEqual(GOLDEN_CHIP.minIntervalMs);
      expect(spawnedAt!).toBeLessThanOrEqual(GOLDEN_CHIP.maxIntervalMs + 250);
      expect(expiredAt! - spawnedAt!).toBeCloseTo(GOLDEN_CHIP.lifetimeMs, -3);
      expect(game.activeChip()).toBeNull();
    }
  });

  it('quedarse quieto no la trae: la espera solo corre mientras se juega', () => {
    const game = newGame();
    let chips = 0;
    let dealers = 0;
    game.events.on('chip:spawned', () => chips++);
    game.events.on('dealer:arrived', () => dealers++);
    advance(game, 30 * 60_000);
    expect([chips, dealers]).toEqual([0, 0]);
    // Un click vale por unos segundos de juego, no más.
    game.clickMom();
    advance(game, 30 * 60_000);
    expect([chips, dealers]).toEqual([0, 0]);
    play(game, 10 * 60_000);
    expect(chips).toBeGreaterThan(0);
    expect(dealers).toBeGreaterThan(0);
  });

  it('el Imán de Fichas la hace salir más seguido', () => {
    const count = (magnet: number): number => {
      const game = newGame(1, 9);
      game.state.upgrades.chip_magnet = magnet;
      game.replaceState(game.state); // vuelve a sortear la espera con el Imán
      let n = 0;
      game.events.on('chip:spawned', () => n++);
      play(game, 60 * 60_000);
      return n;
    };
    expect(count(10)).toBeGreaterThan(count(0) * 2);
  });

  it('clickearla da un premio de la tabla y la saca de pantalla', () => {
    const game = newGame();
    const prizes: string[] = [];
    game.events.on('chip:collected', (e) => prizes.push(e.prize));
    game.spawnChip();
    const chip = game.activeChip()!;
    expect(game.collectChip(chip.id + 1)).toBe(false); // otra ficha
    expect(game.collectChip(chip.id)).toBe(true);
    expect(game.collectChip(chip.id)).toBe(false); // ya no está
    expect(game.activeChip()).toBeNull();
    expect(CHIP_PRIZES.map((p) => p.id)).toContain(prizes[0]);
  });

  it('con muchas fichas salen todos los premios, más o menos en su proporción', () => {
    const game = newGame(1, 77);
    const counts: Record<string, number> = {};
    game.events.on('chip:collected', (e) => (counts[e.prize] = (counts[e.prize] ?? 0) + 1));
    const n = 4000;
    for (let i = 0; i < n; i++) {
      game.spawnChip();
      game.collectChip(game.activeChip()!.id);
    }
    for (const p of CHIP_PRIZES) expect((counts[p.id] ?? 0) / n).toBeCloseTo(p.weight / 100, 1);
  });
});

describe('premios', () => {
  /** Aplica un premio de la Ficha hasta que salga el pedido (semillas fijas: es repetible). */
  function collectUntil(game: GameCore, prize: string): RewardOutcome {
    for (let i = 0; i < 500; i++) {
      let got: { prize: string; outcome: RewardOutcome } | null = null;
      const off = game.events.on('chip:collected', (e) => (got = e));
      game.spawnChip();
      game.collectChip(game.activeChip()!.id);
      off();
      const result = got as { prize: string; outcome: RewardOutcome } | null;
      if (result && result.prize === prize) return result.outcome;
    }
    throw new Error(`no salió ${prize}`);
  }

  it('Frenesí: dinero ×5 por 20 s; si sale otra vez, se reinicia (no se apila)', () => {
    const game = newGame();
    const first = collectUntil(game, 'frenzy');
    expect(first).toMatchObject({ kind: 'buff', refreshed: false });
    expect(game.moneyMult().toNumber()).toBe(5);
    advance(game, 15_000);
    const again = collectUntil(game, 'frenzy');
    expect(again).toMatchObject({ kind: 'buff', refreshed: true });
    expect(game.state.buffs.filter((b) => b.source === 'frenzy')).toHaveLength(1);
    expect(game.state.buffs[0]!.msLeft).toBe(20_000);
  });

  it('Frenesí y Hora Feliz se multiplican entre sí (×25)', () => {
    const game = newGame();
    game.state.money = new Decimal(1e9);
    game.buyAbility('happy_hour');
    game.useAbility('happy_hour');
    collectUntil(game, 'frenzy');
    expect(game.moneyMult().toNumber()).toBe(25);
  });

  it('Click Furioso: poder de click ×20 por 10 s', () => {
    const game = newGame();
    collectUntil(game, 'click_frenzy');
    expect(game.clickPower()).toBe(20);
    advance(game, 10_000);
    expect(game.clickPower()).toBe(1);
  });

  it('Botín: con ingresos, 3 min de lo ganado, sin contar lo que multiplicó un buff', () => {
    const lootAfter = (moneyMult: number): number => {
      const game = newGame();
      for (let i = 0; i < 4; i++) {
        const id = game.state.nextEggId++;
        game.state.eggs.push({
          id,
          rarity: 'legendary',
          variant: 'normal',
          catId: 'rey_poker',
          tapsLeft: 1,
          moneyMult,
          fat: false,
        });
        game.tapEgg(id);
      }
      const perMinute = game.state.incomePerMin.toNumber();
      const loot = collectUntil(game, 'loot');
      if (loot.kind !== 'loot') throw new Error('no fue un Botín');
      expect(loot.money.toNumber()).toBe(Math.floor(perMinute * 3));
      return loot.money.toNumber();
    };
    expect(lootAfter(5)).toBe(lootAfter(1));
  });

  it('Botín: nunca menos de $50', () => {
    const game = newGame();
    const before = game.state.money;
    const loot = collectUntil(game, 'loot');
    expect(loot.kind).toBe('loot');
    if (loot.kind !== 'loot') return;
    expect(loot.money.toNumber()).toBe(50);
    expect(game.state.money.sub(before).toNumber()).toBe(50);
  });

  it('lluvia de la Ficha: caen 5 huevos aunque la canasta esté llena', () => {
    const game = newGame();
    for (let i = 0; i < game.basketCapacity(); i++) {
      game.state.eggs.push({
        id: game.state.nextEggId++,
        rarity: 'common',
        variant: 'normal',
        catId: 'michi_pan',
        tapsLeft: 1,
        moneyMult: 1,
        fat: false,
      });
    }
    const before = game.state.eggs.length;
    collectUntil(game, 'egg_shower');
    expect(game.state.eggs.length).toBe(before + 5);
  });

  it('giro gratis: suma un giro a la Rueda', () => {
    const game = newGame();
    collectUntil(game, 'free_spin');
    expect(game.state.freeSpins).toBe(1);
  });
});

describe('Rueda de la Fortuna', () => {
  it('sin giros no gira', () => {
    const game = newGame();
    expect(game.spinWheel()).toBeNull();
    expect(game.claimWheel()).toBeNull();
  });

  it('girar decide la casilla; cobrar aplica el premio y gasta el giro', () => {
    const game = newGame();
    game.state.freeSpins = 2;
    const slice = game.spinWheel()!;
    expect(slice).toBeGreaterThanOrEqual(0);
    // Volver a girar antes de cobrar no cambia el resultado (recargar no deja elegir).
    expect(game.spinWheel()).toBe(slice);
    expect(game.state.freeSpins).toBe(2);
    const claimed: string[] = [];
    game.events.on('wheel:claimed', (e) => claimed.push(e.prize));
    expect(game.claimWheel()).not.toBeNull();
    expect(claimed).toEqual([WHEEL_SLICES[slice]!.id]);
    expect(game.state.freeSpins).toBe(1);
    expect(game.state.wheelResult).toBeNull();
  });

  it('los huevos garantizados de la Rueda son como mínimo de su rareza', () => {
    const game = newGame(5, 5);
    const legendary = WHEEL_SLICES.findIndex((s) => s.id === 'legendary_egg');
    game.state.freeSpins = 1;
    game.state.wheelResult = legendary;
    game.claimWheel();
    const egg = game.state.eggs[game.state.eggs.length - 1]!;
    expect(rarityIndex(egg.rarity)).toBeGreaterThanOrEqual(rarityIndex('legendary'));
  });

  it('un huevo garantizado no gasta el "Todo al Rojo" pendiente', () => {
    const game = newGame();
    game.state.nextEggMinRarity = 'epic';
    game.state.freeSpins = 1;
    game.state.wheelResult = WHEEL_SLICES.findIndex((s) => s.id === 'epic_egg');
    game.claimWheel();
    expect(game.state.nextEggMinRarity).toBe('epic');
  });
});

describe('Visita del Crupier', () => {
  it('llega cada 5–8 min, cruza en 12 s y se va si nadie lo clickea', () => {
    const game = newGame(1, 3);
    let arrived: number | null = null;
    let left: { t: number; accepted: boolean } | null = null;
    let t = 0;
    game.events.on('dealer:arrived', () => (arrived ??= t));
    game.events.on('dealer:left', (e) => (left ??= { t, accepted: e.accepted }));
    while (left === null && t < 10 * 60_000) {
      t += 250;
      play(game, 250);
    }
    expect(arrived!).toBeGreaterThanOrEqual(DEALER.minIntervalMs);
    expect(arrived!).toBeLessThanOrEqual(DEALER.maxIntervalMs + 250);
    expect(left).toMatchObject({ accepted: false });
    expect(left!.t - arrived!).toBeCloseTo(DEALER.visitMs, -3);
  });

  it('aceptar su oferta da un giro gratis en la Rueda', () => {
    const game = newGame();
    game.summonDealer();
    const dealer = game.activeDealer()!;
    expect(game.acceptDealer(dealer.id)).toBe(true);
    expect(game.acceptDealer(dealer.id)).toBe(false);
    expect(game.state.freeSpins).toBe(1);
  });

  /** Llama al crupier hasta que traiga lo que se busca. */
  const dealerWith = (game: ReturnType<typeof newGame>, wheel: boolean) => {
    for (let i = 0; i < 60; i++) {
      game.summonDealer();
      const dealer = game.activeDealer()!;
      if ((dealer.offer === 'wheel') === wheel) return dealer;
    }
    throw new Error('El crupier nunca trajo ese regalo');
  };

  it('con una mesa abierta puede regalar una jugada en ella', () => {
    const game = newGame();
    game.state.vip = { scratch_table: 1 };
    const dealer = dealerWith(game, false);
    expect(dealer.offer).toBe('scratch');
    expect(game.acceptDealer(dealer.id)).toBe(true);
    expect(game.state.freeSpins).toBe(0);
    expect(game.tableStatus('scratch').freePlays).toBe(1);
  });

  it('con mesas, la mitad de las visitas trae un giro y la otra mitad, una mesa al azar', () => {
    const game = newGame();
    game.state.vip = { scratch_table: 1, slots_table: 1, dice_table: 1 };
    const N = 3000;
    const offers: Record<string, number> = {};
    for (let i = 0; i < N; i++) {
      game.summonDealer();
      const { offer } = game.activeDealer()!;
      offers[offer] = (offers[offer] ?? 0) + 1;
    }
    expect(Object.keys(offers).sort()).toEqual(['dice', 'scratch', 'slots', 'wheel']);
    expect(offers.wheel! / N).toBeCloseTo(DEALER_WHEEL_SHARE, 1);
    for (const id of ['dice', 'scratch', 'slots'])
      expect(offers[id]! / N).toBeCloseTo((1 - DEALER_WHEEL_SHARE) / 3, 1);
  });

  it('sin mesas siempre trae un giro, y con mesas el giro abre la Rueda igual', () => {
    const empty = newGame();
    for (let i = 0; i < 40; i++) {
      empty.summonDealer();
      expect(empty.activeDealer()!.offer).toBe('wheel');
    }
    const game = newGame();
    game.state.vip = { scratch_table: 1 };
    expect(game.acceptDealer(dealerWith(game, true).id)).toBe(true);
    expect(game.state.freeSpins).toBe(1);
    expect(game.tableStatus('scratch').freePlays).toBe(0);
  });
});

describe('tiempo congelado (revelación, tarjeta o Rueda en pantalla)', () => {
  it('no se gastan los buffs ni el combo, y nada trabaja gratis; al seguir, todo continúa igual', () => {
    const game = newGame();
    game.state.upgrades = { robo_paw: 4, cat_streak: 1 };
    game.state.buffs.push({
      source: 'frenzy',
      stat: 'money',
      mult: 5,
      msLeft: 20_000,
      durationMs: 20_000,
    });
    game.state.abilities.happy_hour = { cooldownMs: 60_000 };
    game.state.tables.scratch = { cooldownMs: 60_000, totalMs: 60_000 };
    game.spawnChip();
    game.summonDealer();
    game.clickMom();
    game.clickMom();
    advance(game, 500);
    const snapshot = (): unknown => ({
      state: JSON.parse(JSON.stringify(game.state)),
      combo: game.combo(),
      chip: game.activeChip()!.msLeft,
      dealer: game.activeDealer()!.msLeft,
    });
    const before = snapshot();
    const playedBefore = game.state.stats.playedMs;
    game.freezeTime(true);
    expect([game.isTimeFrozen(), game.visitsPaused()]).toEqual([true, true]);
    advance(game, 10 * 60_000);
    // Lo único que sigue corriendo es el tiempo jugado: mirar un gato nuevo también es jugar.
    expect(game.state.stats.playedMs - playedBefore).toBe(10 * 60_000);
    game.state.stats.playedMs = playedBefore;
    expect(snapshot()).toEqual(before);

    game.freezeTime(false);
    expect([game.isTimeFrozen(), game.visitsPaused()]).toEqual([false, false]);
    advance(game, 1000);
    expect(game.state.buffs[0]!.msLeft).toBe(18_500);
    expect(game.state.abilities.happy_hour.cooldownMs).toBe(58_500);
    expect(game.tableStatus('scratch').waitMs).toBe(58_500);
  });
});

describe('visitas en pausa (dentro de la Sala VIP)', () => {
  it('la Ficha y el crupier no llegan ni se van; al salir siguen donde estaban', () => {
    const game = newGame();
    game.spawnChip();
    game.summonDealer();
    advance(game, 2000);
    const chip = game.activeChip()!.msLeft;
    const dealer = game.activeDealer()!.msLeft;
    game.holdVisits(true);
    advance(game, 20 * 60_000);
    expect(game.activeChip()!.msLeft).toBe(chip);
    expect(game.activeDealer()!.msLeft).toBe(dealer);
    game.holdVisits(false);
    advance(game, 1000);
    expect(game.activeChip()!.msLeft).toBe(chip - 1000);
    expect(game.activeDealer()!.msLeft).toBe(dealer - 1000);
  });

  it('en pausa no aparece ninguna, y la espera de las mesas sigue corriendo', () => {
    const game = newGame();
    game.state.tables.scratch = { cooldownMs: 60_000, totalMs: 60_000 };
    game.holdVisits(true);
    advance(game, 30 * 60_000);
    expect(game.activeChip()).toBeNull();
    expect(game.activeDealer()).toBeNull();
    expect(game.tableStatus('scratch').waitMs).toBe(0);
  });
});
