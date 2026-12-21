import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createGame, type GameCore } from '../../src/core/game';
import { createIncomeMeter } from '../../src/core/income';
import {
  diceMult,
  diceNeeds,
  diceReachChance,
  diceRtp,
  diceWinChance,
  diceWon,
  rollDice,
  throwOutcome,
  type DiceThrow,
} from '../../src/core/minigames/dice';
import {
  rollScratchPrize,
  scratchCells,
  scratchLoseChance,
  scratchPrize,
  scratchRtp,
} from '../../src/core/minigames/scratch';
import {
  rollSlots,
  slotsChance,
  slotsHope,
  slotsLine,
  slotsPrize,
  slotsRtp,
} from '../../src/core/minigames/slots';
import {
  isRouletteBet,
  rouletteChance,
  rouletteColor,
  roulettePocket,
  rouletteRtp,
  rouletteWins,
  spinRoulette,
} from '../../src/core/minigames/roulette';
import { betCap, quoteBet, tablePayout } from '../../src/core/minigames/table';
import { createRng } from '../../src/core/rng';
import { createInitialState } from '../../src/core/state';
import {
  BASE_RTP,
  BET_CAP_MIN,
  BET_CAP_MINUTES,
  BET_FRACTIONS,
  CASINO_SYMBOLS,
  DICE_MAX_DOUBLES,
  ROULETTE_PAYS,
  ROULETTE_RED,
  ROULETTE_WHEEL,
  RTP_TOLERANCE,
  type RouletteBet,
  SCRATCH_CELLS,
  SCRATCH_PRIZES,
  SLOTS_PRIZES,
  SLOTS_REELS,
  type CasinoSymbol,
  type ScratchPrize,
  type SlotsPrize,
  TABLES,
  WAIT_MIN_MS,
  WAIT_MS_PER_BET_MINUTE,
} from '../../src/data/minigames';
import { getVip } from '../../src/data/vip';

const RATE = 1000;

/** Partida con la mesa de Rasca y Gana abierta, $1M y $1000 por minuto de ingresos. */
function newGame(vip: Record<string, number> = {}, eventSeed = 2): GameCore {
  const state = createInitialState('es');
  state.vip = { scratch_table: 1, ...vip };
  state.money = new Decimal(1e6);
  state.incomePerMin = new Decimal(RATE);
  return createGame(state, createRng(1), { eventRng: createRng(eventSeed) });
}

describe('mesas: apuesta, tope y espera', () => {
  it('cada mesa tiene su nodo en el Árbol Cósmico', () => {
    for (const table of TABLES) expect(getVip(table.vip)?.effect).toBe('table');
  });

  it('el tope son 10 min de ingresos × Bolsillos Profundos, con un mínimo', () => {
    expect(betCap(new Decimal(0), 3).toNumber()).toBe(BET_CAP_MIN);
    expect(betCap(new Decimal(RATE), 1).toNumber()).toBe(RATE * BET_CAP_MINUTES);
    expect(betCap(new Decimal(RATE), 1.5).toNumber()).toBe(RATE * BET_CAP_MINUTES * 1.5);
  });

  it('las fracciones son de lo máximo posible: tu dinero o el tope, lo que sea menor', () => {
    const cap = new Decimal(10_000);
    const rich = BET_FRACTIONS.map((f) => quoteBet(new Decimal(1e9), cap, 1, f).bet.toNumber());
    expect(rich).toEqual([1000, 2500, 5000, 10_000]);
    const poor = BET_FRACTIONS.map((f) => quoteBet(new Decimal(50), cap, 1, f).bet.toNumber());
    expect(poor).toEqual([5, 12, 25, 50]);
    expect(quoteBet(new Decimal(0.5), cap, 1, 1).bet.toNumber()).toBe(0);
  });

  it('la espera es proporcional a lo apostado, con un mínimo', () => {
    const cap = new Decimal(10_000);
    const wait = (bet: number, capMult = 1): number =>
      quoteBet(new Decimal(bet), cap, capMult, 1).waitMs;
    expect(wait(10_000)).toBe(BET_CAP_MINUTES * WAIT_MS_PER_BET_MINUTE);
    expect(wait(5000)).toBe((BET_CAP_MINUTES * WAIT_MS_PER_BET_MINUTE) / 2);
    expect(wait(1)).toBe(WAIT_MIN_MS);
    // Con el doble de tope, apostarlo entero hace esperar el doble: nunca es una granja.
    expect(wait(10_000, 2)).toBe(2 * wait(10_000));
  });

  it('la propina es un extra sobre lo que paga la mesa', () => {
    expect(tablePayout(new Decimal(100), 3, 0).toNumber()).toBe(300);
    expect(tablePayout(new Decimal(100), 3, 0.1).toNumber()).toBe(330);
    expect(tablePayout(new Decimal(100), 0, 0.1).toNumber()).toBe(0);
  });

  it('el medidor sembrado sigue con el ritmo guardado y lo va reemplazando por lo nuevo', () => {
    const meter = createIncomeMeter();
    meter.seed(0, new Decimal(RATE));
    expect(meter.estimate(0, 1).toNumber()).toBeCloseTo(RATE, 6);
    // A los 2,5 min sin ganar nada queda la mitad; a los 5, nada.
    expect(meter.estimate(2.4 * 60_000, 1).toNumber()).toBeCloseTo(RATE * 0.6, 6);
    expect(meter.estimate(5 * 60_000, 1).toNumber()).toBe(0);
  });
});

describe('Rasca y Gana: la tarjeta', () => {
  it('el RTP exacto de la tabla es 97%, y 107% con la propina al máximo', () => {
    expect(scratchRtp()).toBeCloseTo(BASE_RTP, 6);
    expect(scratchRtp(0.1)).toBeCloseTo(1.067, 6);
    expect(scratchLoseChance()).toBeGreaterThan(0);
    expect(SCRATCH_PRIZES.map((p) => p.symbol)).toEqual([...CASINO_SYMBOLS]);
  });

  // 10M y no 1M: el premio de ×50 hace que con 1M el azar solo ya mueva el RTP ±0,33% (una
  // desviación). Con 10M el margen de 0,5% son casi 5 desviaciones: pasa con cualquier semilla.
  it('10M de sorteos con semilla: RTP ±0,5% y cada premio con su probabilidad', () => {
    const rng = createRng(8);
    const n = 10_000_000;
    const hits = new Map<ScratchPrize | null, number>();
    for (let i = 0; i < n; i++) {
      const prize = rollScratchPrize(rng);
      hits.set(prize, (hits.get(prize) ?? 0) + 1);
    }
    let paid = 0;
    for (const p of SCRATCH_PRIZES) {
      const count = hits.get(p) ?? 0;
      paid += count * p.mult;
      expect(Math.abs(count / n - p.chance)).toBeLessThan(0.0007);
    }
    expect(Math.abs(paid / n - BASE_RTP)).toBeLessThan(RTP_TOLERANCE);
  }, 30_000);

  it('la tarjeta muestra el premio sorteado, y solo ese llega a 3 iguales', () => {
    const rng = createRng(9);
    for (const prize of [...SCRATCH_PRIZES, null]) {
      for (let i = 0; i < 500; i++) {
        const cells = scratchCells(prize?.symbol, rng);
        const counts = CASINO_SYMBOLS.map((s) => cells.filter((c) => c === s).length);
        counts.sort((a, b) => b - a);
        expect(cells).toHaveLength(SCRATCH_CELLS);
        expect(scratchPrize(cells)).toBe(prize);
        expect(counts[0]).toBe(prize ? 3 : 2);
        expect(counts[1]).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe('Rasca y Gana: jugar', () => {
  it('cobra la apuesta, guarda la tarjeta y paga recién al cobrarla', () => {
    const game = newGame();
    const { bet, waitMs } = game.quoteBet(0.5);
    expect(bet.toNumber()).toBe(5000);
    const card = game.playScratch(0.5)!;
    expect(card.stake.eq(bet)).toBe(true);
    expect(game.state.money.toNumber()).toBe(1e6 - 5000);
    expect(game.tableStatus('scratch')).toMatchObject({ waitMs, totalMs: waitMs });
    // Con una tarjeta sin cobrar no se compra otra.
    game.readyTables();
    game.tick(16);
    expect(game.playScratch(0.5)).toBeNull();
    const result = game.claimScratch()!;
    expect(result.payout.eq(card.payout)).toBe(true);
    expect(game.state.money.toNumber()).toBe(1e6 - 5000 + card.payout.toNumber());
    expect(game.claimScratch()).toBeNull();
  });

  it('mientras espera no se puede apostar; al terminar avisa', () => {
    const game = newGame();
    const ready: string[] = [];
    game.events.on('table:ready', (e) => ready.push(e.table));
    game.playScratch(0.1);
    game.claimScratch();
    expect(game.playScratch(0.1)).toBeNull();
    for (let t = 0; t < 40_000; t += 250) game.tick(250);
    expect(ready).toEqual(['scratch']);
    expect(game.playScratch(0.1)).not.toBeNull();
  });

  it('cerrada (sin comprar en el Árbol Cósmico) o sin dinero no se juega', () => {
    const closed = newGame();
    closed.state.vip = {};
    expect(closed.playScratch(1)).toBeNull();
    const broke = newGame();
    broke.state.money = new Decimal(0);
    expect(broke.playScratch(1)).toBeNull();
  });

  it('la jugada gratis la pone la casa: no cobra, no mira la espera y se gasta', () => {
    const game = newGame({ deep_pockets: 4 });
    expect(game.playScratch('free')).toBeNull();
    game.state.freePlays = { scratch: 1 };
    game.state.tables = { scratch: { cooldownMs: 9000, totalMs: 10_000 } };
    const card = game.playScratch('free')!;
    expect(card.free).toBe(true);
    // 10 min de ingresos, sin Bolsillos Profundos.
    expect(card.stake.toNumber()).toBe(RATE * 10);
    expect(game.state.money.toNumber()).toBe(1e6);
    expect(game.tableStatus('scratch')).toMatchObject({ freePlays: 0, waitMs: 9000 });
  });

  it('en lo ganado en total solo cuenta la ganancia, y no infla el tope de apuesta', () => {
    const game = newGame();
    const cap = game.betCap();
    const play = (cells: 'mom' | 'fish', payout: number): void => {
      game.state.scratch = {
        stake: new Decimal(100),
        free: false,
        cells: new Array(9).fill(cells),
        payout: new Decimal(payout),
      };
      game.claimScratch();
    };
    play('fish', 100);
    expect(game.state.stats.moneyEarned.toNumber()).toBe(0);
    play('mom', 5000);
    expect(game.state.stats.moneyEarned.toNumber()).toBe(4900);
    expect(game.betCap().eq(cap)).toBe(true);
  });

  it('Crupier Amigo: la propina ya viene en lo que paga la tarjeta', () => {
    const win = (tip: number): number => {
      const game = newGame(tip > 0 ? { friendly_dealer: tip } : {}, 11);
      for (let i = 0; i < 200; i++) {
        game.state.tables = {};
        const card = game.playScratch(1)!;
        game.claimScratch();
        const prize = scratchPrize(card.cells);
        if (prize) return card.payout.div(card.stake).toNumber() / prize.mult;
      }
      throw new Error('200 tarjetas sin premio');
    };
    expect(win(0)).toBe(1);
    expect(win(5)).toBeCloseTo(1.1, 4);
  });

  it('al renacer se pierde la tarjeta en curso y la espera, pero no las jugadas gratis', () => {
    const game = newGame();
    game.playScratch(1);
    game.state.freePlays = { scratch: 2 };
    for (const id of ['michi_pan', 'bolita', 'calcetines', 'siestas', 'bigotes', 'ovillo'])
      game.state.cats[id] = 2000;
    expect(game.rebirth()).not.toBeNull();
    expect(game.state.scratch).toBeNull();
    expect(game.tableStatus('scratch')).toMatchObject({ waitMs: 0, freePlays: 2, unlocked: true });
    expect(game.betCap().toNumber()).toBe(BET_CAP_MIN);
  });
});

describe('Tragamonedas: las reglas', () => {
  it('el RTP exacto, contando las 8.000 combinaciones, es 97% (y 107% con la propina al máximo)', () => {
    expect(SLOTS_REELS.map((strip) => strip.length)).toEqual([20, 20, 20]);
    for (const symbol of SLOTS_REELS.flat()) expect(CASINO_SYMBOLS).toContain(symbol);
    expect(slotsRtp()).toBeCloseTo(BASE_RTP, 6);
    expect(slotsRtp(0.1)).toBeCloseTo(1.067, 6);
    const all = [...SLOTS_PRIZES, null].reduce((sum, p) => sum + slotsChance(p), 0);
    expect(all).toBeCloseTo(1, 10);
  });

  it('Mamá es comodín, gana el mejor premio y dos pescados devuelven la apuesta', () => {
    const win = (line: string): string | undefined =>
      slotsPrize(line.split(' ') as CasinoSymbol[])?.id;
    expect(win('mom mom mom')).toBe('mom');
    expect(win('seven seven seven')).toBe('seven');
    expect(win('mom seven mom')).toBe('seven');
    expect(win('bell mom bell')).toBe('bell');
    expect(win('fish fish fish')).toBe('fish');
    expect(win('fish yarn fish')).toBe('fish2');
    expect(win('mom fish bell')).toBe('fish2');
    expect(win('mom mom yarn')).toBe('yarn');
    expect(win('mom yarn bell')).toBeUndefined();
    expect(win('seven seven bell')).toBeUndefined();
  });

  it('el suspenso es solo cuando los dos primeros rodillos todavía pueden dar tres', () => {
    expect(slotsHope(['bell', 'mom'])?.id).toBe('bell');
    expect(slotsHope(['mom', 'mom'])?.id).toBe('mom');
    expect(slotsHope(['fish', 'fish'])?.id).toBe('fish');
    expect(slotsHope(['bell', 'seven'])).toBeNull();
    expect(slotsHope(['bell'])).toBeNull();
  });

  // El premio de ×100 mueve el RTP ±0,12% (una desviación) con 10M: el margen son unas 4.
  it('10M de tiradas con semilla: RTP ±0,5% y cada premio con su probabilidad', () => {
    const rng = createRng(8);
    const n = 10_000_000;
    // Contar por parada y ver el premio al final: 8.000 combinaciones en vez de 10M de búsquedas.
    const counts = new Uint32Array(20 * 20 * 20);
    for (let i = 0; i < n; i++) {
      const [a = 0, b = 0, c = 0] = rollSlots(rng);
      const k = (a * 20 + b) * 20 + c;
      counts[k] = (counts[k] ?? 0) + 1;
    }
    const hits = new Map<SlotsPrize | null, number>();
    counts.forEach((count, k) => {
      const prize = slotsPrize(slotsLine([Math.floor(k / 400), Math.floor(k / 20) % 20, k % 20]));
      hits.set(prize, (hits.get(prize) ?? 0) + count);
    });
    let paid = 0;
    for (const p of SLOTS_PRIZES) {
      const count = hits.get(p) ?? 0;
      paid += count * p.mult;
      expect(Math.abs(count / n - slotsChance(p))).toBeLessThan(0.0007);
    }
    expect(Math.abs(paid / n - BASE_RTP)).toBeLessThan(RTP_TOLERANCE);
  }, 30_000);
});

describe('Tragamonedas: jugar', () => {
  const stopOf = (reel: number, symbol: CasinoSymbol): number => SLOTS_REELS[reel]!.indexOf(symbol);

  it('cobra, guarda la tirada y paga recién al cobrarla; su espera es solo suya', () => {
    const game = newGame({ slots_table: 1 });
    const { bet, waitMs } = game.quoteBet(0.5);
    const spin = game.playSlots(0.5)!;
    expect(spin.stake.eq(bet)).toBe(true);
    expect(game.state.money.toNumber()).toBe(1e6 - 5000);
    const mult = slotsPrize(slotsLine(spin.stops))?.mult ?? 0;
    expect(spin.payout.toNumber()).toBe(5000 * mult);
    expect(game.tableStatus('slots')).toMatchObject({ waitMs, totalMs: waitMs });
    expect(game.tableStatus('scratch').waitMs).toBe(0);
    game.readyTables();
    game.tick(16);
    expect(game.playSlots(0.5)).toBeNull();
    expect(game.claimSlots()).toMatchObject({ table: 'slots', free: false });
    expect(game.claimSlots()).toBeNull();
    expect(game.playSlots(0.5)).not.toBeNull();
  });

  it('cerrada no se juega; la jugada gratis la pone la casa', () => {
    expect(newGame().playSlots(1)).toBeNull();
    const game = newGame({ slots_table: 1 });
    expect(game.playSlots('free')).toBeNull();
    game.state.freePlays = { slots: 1 };
    expect(game.playSlots('free')?.stake.toNumber()).toBe(RATE * 10);
    expect(game.state.money.toNumber()).toBe(1e6);
  });

  it('tres 7 o tres Mamás cuentan como jackpot y dan el logro; una campana no', () => {
    const game = newGame({ slots_table: 1 });
    const spin = (symbol: CasinoSymbol): void => {
      const stops = [0, 1, 2].map((reel) => stopOf(reel, symbol));
      game.state.slots = { stake: new Decimal(1), free: false, stops, payout: new Decimal(1) };
      game.claimSlots();
    };
    spin('bell');
    expect(game.state.stats.jackpots).toBe(0);
    expect(game.state.achievements).not.toContain('slots_jackpot');
    spin('seven');
    expect(game.state.stats.jackpots).toBe(1);
    expect(game.state.achievements).toContain('slots_jackpot');
    spin('mom');
    expect(game.state.stats.jackpots).toBe(2);
  });
});

describe('Dados: las reglas', () => {
  it('contando las 1296 tiradas: 575 de 1186 la primera, 50/50 cada doble', () => {
    expect(diceWinChance(0)).toBeCloseTo(575 / 1186, 12);
    for (let d = 1; d <= DICE_MAX_DOUBLES; d++) expect(diceWinChance(d)).toBe(0.5);
    expect(diceReachChance(0)).toBeCloseTo(0.4848, 4);
    expect(diceReachChance(DICE_MAX_DOUBLES)).toBeCloseTo(0.01515, 5);
    expect([0, 1, 2, 3, 4, 5].map(diceMult)).toEqual([2, 4, 8, 16, 32, 64]);
  });

  it('el RTP exacto es 96,96% arriesgues las veces que arriesgues (106,66% con toda la propina)', () => {
    for (let d = 0; d <= DICE_MAX_DOUBLES; d++) {
      expect(diceRtp(d)).toBeCloseTo(0.96965, 5);
      expect(Math.abs(diceRtp(d) - BASE_RTP)).toBeLessThan(RTP_TOLERANCE);
      expect(diceRtp(d, 0.1)).toBeCloseTo(1.06661, 5);
    }
  });

  it('gana la suma mayor; el empate en 7 es de la casa solo en la primera tirada', () => {
    const toss = (house: [number, number], you: [number, number]): DiceThrow => ({ house, you });
    expect(throwOutcome(toss([3, 4], [4, 4]), 0)).toBe('win');
    expect(throwOutcome(toss([6, 6], [6, 5]), 0)).toBe('lose');
    expect(throwOutcome(toss([3, 4], [5, 2]), 0)).toBe('lose');
    expect(throwOutcome(toss([3, 4], [5, 2]), 1)).toBe('tie');
    expect(throwOutcome(toss([4, 4], [2, 6]), 0)).toBe('tie');
    expect(throwOutcome(toss([1, 1], [1, 1]), 3)).toBe('tie');
  });

  it('cuánto tiene que salir el último dado, solo si todavía no está decidido', () => {
    expect(diceNeeds(8, 4, 0)).toBe(5);
    expect(diceNeeds(8, 2, 0)).toBeNull(); // ni un 6 alcanza: empata
    expect(diceNeeds(7, 2, 0)).toBe(6);
    expect(diceNeeds(12, 5, 0)).toBeNull();
    expect(diceNeeds(5, 5, 0)).toBeNull(); // ya ganaste
    expect(diceNeeds(4, 3, 1)).toBe(2);
  });

  it('cada ronda son empates y, al final, una tirada que decide', () => {
    const rng = createRng(5);
    let ties = 0;
    for (let i = 0; i < 2000; i++) {
      const doubles = i % (DICE_MAX_DOUBLES + 1);
      const outcomes = rollDice(rng, doubles).map((t) => throwOutcome(t, doubles));
      expect(outcomes.pop()).not.toBe('tie');
      expect(outcomes.every((o) => o === 'tie')).toBe(true);
      ties += outcomes.length;
    }
    expect(ties).toBeGreaterThan(100);
  });

  // Se prueban por separado: jugando siempre hasta el ×64, con 10M el azar solo ya mueve ±0,25%.
  it.each([
    { name: 'la primera tirada', doubles: 0, rtp: BASE_RTP },
    { name: 'cada doble', doubles: 1, rtp: 1 },
  ])(
    '10M de sorteos con semilla, $name: RTP ±0,5%',
    ({ doubles, rtp }) => {
      const rng = createRng(8 + doubles);
      const n = 10_000_000;
      let wins = 0;
      for (let i = 0; i < n; i++) if (diceWon(rollDice(rng, doubles), doubles)) wins++;
      expect(Math.abs((wins * 2) / n - rtp)).toBeLessThan(RTP_TOLERANCE);
      expect(Math.abs(wins / n - diceWinChance(doubles))).toBeLessThan(0.0007);
    },
    30_000,
  );
});

describe('Dados: jugar', () => {
  const WIN: DiceThrow = { house: [1, 2], you: [6, 5] };
  const LOSE: DiceThrow = { house: [6, 5], you: [1, 2] };
  /** Una partida a medias: ya arriesgó `doubles` veces y la última la ganó (o la perdió). */
  const midGame = (game: GameCore, doubles: number, won = true): void => {
    const stake = new Decimal(100);
    game.state.dice = {
      stake,
      free: false,
      doubles,
      throws: [won ? WIN : LOSE],
      payout: won ? stake.mul(diceMult(doubles)) : new Decimal(0),
    };
  };

  it('cobra la apuesta, guarda la tirada y no deja apostar otra vez hasta terminarla', () => {
    const game = newGame({ dice_table: 1 });
    const { waitMs } = game.quoteBet(0.5);
    const dice = game.playDice(0.5)!;
    expect(game.state.money.toNumber()).toBe(1e6 - 5000);
    expect(dice).toMatchObject({ doubles: 0, free: false });
    expect(dice.payout.toNumber()).toBe(diceWon(dice.throws, 0) ? 10_000 : 0);
    expect(game.tableStatus('dice')).toMatchObject({ waitMs, totalMs: waitMs });
    game.readyTables();
    game.tick(16);
    expect(game.playDice(0.5)).toBeNull();
    const before = game.state.money;
    expect(game.claimDice()?.payout.eq(dice.payout)).toBe(true);
    expect(game.state.money.eq(before.add(dice.payout))).toBe(true);
    expect(game.claimDice()).toBeNull();
    expect(game.playDice(0.5)).not.toBeNull();
  });

  it('arriesgar vuelve a tirar por todo: paga el doble o nada, sin tocar el dinero ni la espera', () => {
    const seen = { win: 0, lose: 0 };
    const game = newGame({ dice_table: 1 });
    for (let i = 0; i < 40; i++) {
      midGame(game, 1);
      const money = game.state.money;
      const next = game.doubleDice()!;
      const won = diceWon(next.throws, 2);
      seen[won ? 'win' : 'lose']++;
      expect(next.doubles).toBe(2);
      expect(next.payout.toNumber()).toBe(won ? 800 : 0);
      expect(game.state.money.eq(money)).toBe(true);
      expect(game.tableStatus('dice').waitMs).toBe(0);
      if (!won) expect(game.doubleDice()).toBeNull();
      game.claimDice();
    }
    expect(Math.min(seen.win, seen.lose)).toBeGreaterThan(5);
  });

  it('no se arriesga sin partida, después de perder ni más de 5 veces', () => {
    const game = newGame({ dice_table: 1 });
    expect(game.doubleDice()).toBeNull();
    midGame(game, 0, false);
    expect(game.doubleDice()).toBeNull();
    expect(game.claimDice()?.payout.toNumber()).toBe(0);
    midGame(game, DICE_MAX_DOUBLES);
    expect(game.doubleDice()).toBeNull();
    expect(game.claimDice()?.payout.toNumber()).toBe(6400);
  });

  it('el logro pide cobrar 5 dobles seguidos: ni 4, ni perder el quinto', () => {
    const game = newGame({ dice_table: 1 });
    midGame(game, 4);
    game.claimDice();
    midGame(game, DICE_MAX_DOUBLES, false);
    game.claimDice();
    expect(game.state.stats.diceDoubles).toBe(4);
    expect(game.state.achievements).not.toContain('dice_doubles_5');
    midGame(game, DICE_MAX_DOUBLES);
    game.claimDice();
    expect(game.state.achievements).toContain('dice_doubles_5');
    midGame(game, 1);
    game.claimDice();
    expect(game.state.stats.diceDoubles).toBe(DICE_MAX_DOUBLES);
  });

  it('la propina de Crupier Amigo se suma una sola vez, también después de doblar', () => {
    const game = newGame({ dice_table: 1, friendly_dealer: 5 });
    for (let i = 0; i < 30; i++) {
      midGame(game, 2);
      const next = game.doubleDice()!;
      if (next.payout.gt(0)) {
        expect(next.payout.toNumber()).toBe(1760);
        return;
      }
      game.claimDice();
    }
    throw new Error('nunca ganó un doble');
  });

  it('cerrada no se juega; la jugada gratis la pone la casa y también se puede doblar', () => {
    expect(newGame().playDice(1)).toBeNull();
    const game = newGame({ dice_table: 1 });
    expect(game.playDice('free')).toBeNull();
    for (let i = 0; i < 30; i++) {
      game.state.freePlays = { dice: 1 };
      const first = game.playDice('free')!;
      expect(first.stake.toNumber()).toBe(RATE * 10);
      expect(game.tableStatus('dice')).toMatchObject({ waitMs: 0, freePlays: 0 });
      if (first.payout.gt(0)) {
        expect(game.doubleDice()).toMatchObject({ free: true, doubles: 1 });
        return;
      }
      game.claimDice();
    }
    throw new Error('nunca ganó la primera tirada');
  });
});

const ROULETTE_BETS: readonly RouletteBet[] = [
  { kind: 'red' },
  { kind: 'black' },
  { kind: 'even' },
  { kind: 'odd' },
  { kind: 'dozen', dozen: 1 },
  { kind: 'dozen', dozen: 2 },
  { kind: 'dozen', dozen: 3 },
  ...Array.from({ length: 37 }, (_, number): RouletteBet => ({ kind: 'number', number })),
];

describe('Ruleta: las reglas', () => {
  it('la rueda europea: 37 casillas del 0 al 36, una vez cada una, rojo y negro alternados', () => {
    expect([...ROULETTE_WHEEL].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 37 }, (_, i) => i),
    );
    expect(ROULETTE_RED).toHaveLength(18);
    expect(rouletteColor(0)).toBe('green');
    for (let i = 2; i < ROULETTE_WHEEL.length; i++) {
      expect(rouletteColor(ROULETTE_WHEEL[i]!)).not.toBe(rouletteColor(ROULETTE_WHEEL[i - 1]!));
    }
    expect(roulettePocket(0)).toBe(0);
    expect(roulettePocket(26)).toBe(36);
  });

  it('el 0 hace perder todo menos al 0; docenas de 1–12, 13–24 y 25–36', () => {
    for (const bet of ROULETTE_BETS) {
      const zeroWins = bet.kind === 'number' && bet.number === 0;
      expect(rouletteWins(bet, 0), JSON.stringify(bet)).toBe(zeroWins);
    }
    expect(rouletteWins({ kind: 'dozen', dozen: 1 }, 12)).toBe(true);
    expect(rouletteWins({ kind: 'dozen', dozen: 2 }, 13)).toBe(true);
    expect(rouletteWins({ kind: 'dozen', dozen: 3 }, 36)).toBe(true);
    expect(rouletteWins({ kind: 'red' }, 19)).toBe(true);
    expect(rouletteWins({ kind: 'black' }, 10)).toBe(true);
    expect(rouletteWins({ kind: 'even' }, 36)).toBe(true);
    expect(rouletteWins({ kind: 'odd' }, 35)).toBe(true);
  });

  it('el RTP exacto de cada apuesta es 36/37 (97,30%), y 107,03% con la propina al máximo', () => {
    expect(rouletteChance({ kind: 'red' })).toBeCloseTo(18 / 37, 12);
    expect(rouletteChance({ kind: 'dozen', dozen: 2 })).toBeCloseTo(12 / 37, 12);
    expect(rouletteChance({ kind: 'number', number: 7 })).toBeCloseTo(1 / 37, 12);
    for (const bet of ROULETTE_BETS) {
      expect(rouletteRtp(bet), JSON.stringify(bet)).toBeCloseTo(36 / 37, 12);
    }
    const tip = getVip('friendly_dealer')!;
    expect(rouletteRtp({ kind: 'odd' }, tip.perLevel * tip.maxLevel)).toBeCloseTo(
      (36 / 37) * 1.1,
      12,
    );
    expect(ROULETTE_PAYS).toMatchObject({ red: 2, dozen: 3, number: 36 });
  });

  it('10M de giros con semilla: cada número 1/37 y cada apuesta devuelve 97,30% ±0,5%', () => {
    const rng = createRng(37);
    const n = 10_000_000;
    const counts = new Uint32Array(37);
    for (let i = 0; i < n; i++) {
      const k = spinRoulette(rng);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    for (const count of counts) expect(Math.abs(count / n - 1 / 37)).toBeLessThan(0.0003);
    for (const bet of ROULETTE_BETS) {
      let paid = 0;
      counts.forEach((count, k) => {
        if (rouletteWins(bet, k)) paid += count * ROULETTE_PAYS[bet.kind];
      });
      expect(Math.abs(paid / n - 36 / 37), JSON.stringify(bet)).toBeLessThan(RTP_TOLERANCE);
    }
  }, 30_000);

  it('solo se leen apuestas que existen', () => {
    for (const bet of ROULETTE_BETS) expect(isRouletteBet(bet)).toBe(true);
    for (const bad of [
      null,
      3,
      {},
      { kind: 'green' },
      { kind: 'dozen', dozen: 0 },
      { kind: 'number', number: 37 },
      { kind: 'number', number: 1.5 },
    ]) {
      expect(isRouletteBet(bad), JSON.stringify(bad)).toBe(false);
    }
  });
});

describe('Ruleta: jugar', () => {
  const RED: RouletteBet = { kind: 'red' };

  it('cobra, guarda el número y paga recién al cobrar; su espera es solo suya', () => {
    const game = newGame({ dice_table: 1, roulette_table: 1 });
    const { bet, waitMs } = game.quoteBet(0.5);
    const spin = game.playRoulette(0.5, RED)!;
    expect(spin).toMatchObject({ free: false, bet: RED });
    expect(spin.stake.eq(bet)).toBe(true);
    expect(game.state.money.toNumber()).toBe(1e6 - 5000);
    expect(spin.payout.toNumber()).toBe(rouletteWins(RED, spin.number) ? 10_000 : 0);
    expect(game.tableStatus('roulette')).toMatchObject({ waitMs, totalMs: waitMs });
    expect(game.tableStatus('dice').waitMs).toBe(0);
    game.readyTables();
    game.tick(16);
    expect(game.playRoulette(0.5, RED)).toBeNull();
    expect(game.claimRoulette()).toMatchObject({ table: 'roulette', free: false });
    expect(game.claimRoulette()).toBeNull();
    expect(game.state.roulette).toBeNull();
    expect(game.playRoulette(0.5, RED)).not.toBeNull();
  });

  it('la apuesta que se guarda es una copia: cambiar el tapete después no la toca', () => {
    const game = newGame({ dice_table: 1, roulette_table: 1 });
    const bet: RouletteBet = { kind: 'number', number: 4 };
    game.playRoulette(0.1, bet);
    (bet as { number: number }).number = 5;
    expect(game.state.roulette?.bet).toEqual({ kind: 'number', number: 4 });
  });

  it('cerrada no se juega; la jugada gratis la pone la casa', () => {
    expect(newGame({ dice_table: 1 }).playRoulette(1, RED)).toBeNull();
    const game = newGame({ dice_table: 1, roulette_table: 1 });
    expect(game.playRoulette('free', RED)).toBeNull();
    game.state.freePlays = { roulette: 1 };
    expect(game.playRoulette('free', RED)?.stake.toNumber()).toBe(RATE * 10);
    expect(game.state.money.toNumber()).toBe(1e6);
  });

  it('el cero verde se compra con fichas recién al tener 2 mesas', () => {
    const game = newGame();
    game.state.chips = 500;
    expect(game.quoteVip('roulette_table')).toMatchObject({ locked: true, affordable: false });
    expect(game.buyVip('roulette_table')).toBe(false);
    game.state.vip.slots_table = 1;
    expect(game.quoteVip('roulette_table')).toMatchObject({
      locked: false,
      cost: 150,
      affordable: true,
    });
    expect(game.buyVip('roulette_table')).toBe(true);
    expect(game.state.chips).toBe(350);
    expect(game.tableStatus('roulette').unlocked).toBe(true);
  });

  it('acertar un número da el logro; un color, o fallar el número, no', () => {
    const game = newGame({ dice_table: 1, roulette_table: 1 });
    const spin = (bet: RouletteBet, number: number): void => {
      const payout = new Decimal(rouletteWins(bet, number) ? 36 : 0);
      game.state.roulette = { stake: new Decimal(1), free: false, bet, number, payout };
      game.claimRoulette();
    };
    spin(RED, 3);
    spin({ kind: 'number', number: 8 }, 9);
    expect(game.state.stats.rouletteNumbers).toBe(0);
    expect(game.state.achievements).not.toContain('roulette_exact');
    spin({ kind: 'number', number: 0 }, 0);
    expect(game.state.stats.rouletteNumbers).toBe(1);
    expect(game.state.achievements).toContain('roulette_exact');
  });

  it('Crupier Amigo: la propina ya viene en lo que paga', () => {
    const game = newGame({ dice_table: 1, roulette_table: 1, friendly_dealer: 5 });
    for (let i = 0; i < 40; i++) {
      game.readyTables();
      game.tick(16);
      const spin = game.playRoulette(0.1, RED)!;
      if (spin.payout.gt(0)) {
        expect(spin.payout.toNumber()).toBe(Math.floor(spin.stake.toNumber() * 2 * 1.1));
        return;
      }
      game.claimRoulette();
    }
    throw new Error('en 40 giros nunca salió rojo');
  });
});
