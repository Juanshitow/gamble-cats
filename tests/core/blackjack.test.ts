import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createGame, type GameCore } from '../../src/core/game';
import {
  blackjackAdvice,
  blackjackMult,
  blackjackMoveEvs,
  blackjackOdds,
  blackjackOutcome,
  blackjackRtp,
  bustChance,
  cardRank,
  cardSuit,
  cardValue,
  dealBlackjack,
  dealerHits,
  dealerPeeks,
  dealerPlay,
  drawCard,
  handTotal,
  houseBustChance,
  isBust,
  isCard,
  isNatural,
  settledOnDeal,
  type Card,
} from '../../src/core/minigames/blackjack';
import { createRng, type Rng } from '../../src/core/rng';
import { createInitialState } from '../../src/core/state';
import { BLACKJACK_PAYS, FREE_PLAY_MINUTES, RTP_TOLERANCE } from '../../src/data/minigames';
import { getVip } from '../../src/data/vip';

const RATE = 1000;
/** Una carta por su figura (1 = As … 13 = K) y su palo (0 = picas). */
const c = (rank: number, suit = 0): Card => suit * 13 + rank - 1;
const A = c(1);
const K = c(13);
const TEN = c(10);

function newGame(vip: Record<string, number> = {}, eventSeed = 2): GameCore {
  const state = createInitialState('es');
  state.vip = { blackjack_table: 1, ...vip };
  state.money = new Decimal(1e6);
  state.incomePerMin = new Decimal(RATE);
  return createGame(state, createRng(1), { eventRng: createRng(eventSeed) });
}

/** Un azar que da estas cartas, en orden (y después, siempre 2). */
function deck(...cards: Card[]): Rng {
  const queue = [...cards];
  const next = (): number => {
    const card = queue.shift() ?? c(2);
    return (card + 0.5) / 52;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[0]!,
    weighted: () => 0,
  };
}

describe('Blackjack: las cartas y las manos', () => {
  it('52 cartas: 13 figuras por palo; el As vale 1 (u 11) y las figuras 10', () => {
    expect([cardRank(A), cardSuit(A), cardValue(A)]).toEqual([1, 'spades', 1]);
    expect([cardRank(c(12, 1)), cardSuit(c(12, 1)), cardValue(c(12, 1))]).toEqual([
      12,
      'hearts',
      10,
    ]);
    expect(cardSuit(51)).toBe('clubs');
    expect(cardRank(51)).toBe(13);
    expect(isCard(0) && isCard(51)).toBe(true);
    for (const bad of [-1, 52, 2.5, '3', null]) expect(isCard(bad)).toBe(false);
  });

  it('el As vale 11 si no te pasas: blandas y duras', () => {
    expect(handTotal([A, K])).toEqual({ total: 21, soft: true });
    expect(handTotal([A, A])).toEqual({ total: 12, soft: true });
    expect(handTotal([A, A, c(9)])).toEqual({ total: 21, soft: true });
    expect(handTotal([A, c(6), TEN])).toEqual({ total: 17, soft: false });
    expect(handTotal([TEN, c(6), K])).toEqual({ total: 26, soft: false });
    expect(isNatural([A, K])).toBe(true);
    expect(isNatural([c(7), c(4), TEN])).toBe(false);
    expect(isBust([TEN, c(6), K])).toBe(true);
  });

  it('la casa pide hasta 17 y se planta en 17 blando; mira la tapada con As o 10', () => {
    expect(dealerHits([TEN, c(6)])).toBe(true);
    expect(dealerHits([A, c(6)])).toBe(false);
    expect(dealerHits([TEN, c(7)])).toBe(false);
    expect([A, TEN, c(11), c(12), K].every(dealerPeeks)).toBe(true);
    expect(dealerPeeks(c(9))).toBe(false);
  });

  it('reparte tú, la casa, tú, la casa; termina de entrada solo con un Blackjack', () => {
    expect(dealBlackjack(deck(c(5), c(6), c(7), c(8)))).toEqual({
      player: [c(5), c(7)],
      dealer: [c(6), c(8)],
    });
    expect(settledOnDeal([A, K], [c(5), c(6)])).toBe(true);
    expect(settledOnDeal([c(5), c(6)], [TEN, A])).toBe(true);
    expect(settledOnDeal([c(5), c(6)], [TEN, c(9)])).toBe(false);
  });

  it('la casa solo pide si hace falta', () => {
    expect(dealerPlay(deck(c(5)), [TEN, c(9), K], [c(6), TEN])).toEqual([c(6), TEN]);
    expect(dealerPlay(deck(c(5)), [A, K], [c(6), TEN])).toEqual([c(6), TEN]);
    // 6 + 5 + 3 = 14: pide otra; con el 4 llega a 18 y se planta.
    expect(dealerPlay(deck(c(3), c(4), c(9)), [TEN, c(8)], [c(6), c(5)])).toEqual([
      c(6),
      c(5),
      c(3),
      c(4),
    ]);
    // 4 + 2 + As = 17 blando: se planta.
    expect(dealerPlay(deck(A, c(9)), [TEN, c(8)], [c(4), c(2)])).toEqual([c(4), c(2), A]);
  });

  it('resultados y pagos: 3 a 2, 1 a 1, empate; doblando cuenta doble', () => {
    const cases: [Card[], Card[], string, number, number][] = [
      [[A, K], [c(9), c(8)], 'natural', 2.5, 2.5],
      [[A, K], [TEN, A], 'push', 1, 2],
      [[TEN, c(9)], [A, TEN], 'houseNatural', 0, 0],
      [[TEN, c(6), K], [c(6), TEN, TEN], 'bust', 0, 0],
      [[TEN, c(6)], [c(6), TEN, TEN], 'houseBust', 2, 4],
      [[TEN, c(9)], [TEN, c(8)], 'win', 2, 4],
      [[TEN, c(8)], [A, c(7)], 'push', 1, 2],
      [[TEN, c(7)], [TEN, c(8)], 'lose', 0, 0],
      [[c(7), c(4), TEN], [TEN, A], 'houseNatural', 0, 0],
    ];
    for (const [player, dealer, outcome, mult, doubled] of cases) {
      const out = blackjackOutcome(player, dealer);
      expect(out, `${player} vs ${dealer}`).toBe(outcome);
      expect(blackjackMult(out, false)).toBe(mult);
      if (out !== 'natural') expect(blackjackMult(out, true)).toBe(doubled);
    }
    expect(BLACKJACK_PAYS).toEqual({ natural: 2.5, win: 2, push: 1 });
  });
});

describe('Blackjack: probabilidades exactas', () => {
  it('jugando perfecto devuelve 98,91% (el GDD dice 98,9%); con la propina al máximo, más', () => {
    const odds = blackjackOdds();
    const { rtp, paid, ...outcomes } = odds;
    const total = Object.values(outcomes).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 12);
    expect(rtp).toBeCloseTo(0.98913, 5);
    expect(blackjackRtp()).toBe(rtp);
    // Blackjack tuyo: As y figura de entrada (2 × 1/13 × 4/13), salvo que la casa también tenga.
    expect(odds.natural + 0).toBeLessThan((2 * 4) / 169);
    expect(odds.natural).toBeGreaterThan(0.045);
    const tip = getVip('friendly_dealer')!;
    const maxTip = tip.perLevel * tip.maxLevel;
    const doubled = odds.winDouble + odds.pushDouble + odds.loseDouble;
    expect(blackjackRtp(maxTip)).toBeCloseTo(paid * (1 + maxTip) - doubled, 12);
  });

  it('cuánto se pasa la casa según lo que muestra, y cuánto te pasas si pides', () => {
    expect(houseBustChance(c(6))).toBeCloseTo(0.4232, 3);
    expect(houseBustChance(c(5))).toBeGreaterThan(houseBustChance(c(7)));
    expect(houseBustChance(A)).toBeCloseTo(0.1665, 3);
    expect(houseBustChance(K)).toBe(houseBustChance(TEN));
    expect(bustChance([TEN, c(2)])).toBeCloseTo(4 / 13, 12);
    expect(bustChance([TEN, c(6)])).toBeCloseTo(8 / 13, 12);
    expect(bustChance([TEN, K])).toBeCloseTo(12 / 13, 12);
    expect(bustChance([A, c(7)])).toBe(0);
    expect(bustChance([c(2), c(3)])).toBe(0);
  });

  it('la jugada que más devuelve coincide con la estrategia básica conocida', () => {
    const cells: [Card[], Card, string][] = [
      [[TEN, c(6)], TEN, 'hit'],
      [[TEN, c(2)], c(4), 'stand'],
      [[TEN, c(2)], c(3), 'hit'],
      [[c(6), c(5)], TEN, 'double'],
      [[c(6), c(5)], A, 'hit'],
      [[c(5), c(4)], c(3), 'double'],
      [[c(5), c(4)], c(2), 'hit'],
      [[A, c(7)], c(2), 'stand'],
      [[A, c(7)], c(3), 'double'],
      [[A, c(7)], c(9), 'hit'],
      [[TEN, c(7)], A, 'stand'],
      [[c(8), c(8)], c(6), 'stand'],
    ];
    for (const [player, up, move] of cells) {
      expect(blackjackAdvice(player, up, true), `${player} vs ${up}`).toBe(move);
    }
    // Sin poder doblar, la mejor de las otras dos.
    expect(blackjackAdvice([c(6), c(5)], TEN, false)).toBe('hit');
    expect(blackjackMoveEvs([TEN, K, A], c(6), true)).toEqual({
      stand: expect.any(Number) as number,
    });
  });

  it('10M de manos con semilla jugando perfecto: devuelven 98,91% ±0,5%', () => {
    const rng = createRng(21);
    const n = 10_000_000;
    let paid = 0;
    let naturals = 0;
    for (let i = 0; i < n; i++) {
      const { player, dealer } = dealBlackjack(rng);
      let doubled = false;
      if (!settledOnDeal(player, dealer)) {
        for (;;) {
          const move = blackjackAdvice(player, dealer[0]!, player.length === 2);
          if (move === 'stand') break;
          player.push(drawCard(rng));
          if (move === 'double') {
            doubled = true;
            break;
          }
          if (handTotal(player).total >= 21) break;
        }
      }
      const outcome = blackjackOutcome(player, dealerPlay(rng, player, dealer));
      if (outcome === 'natural') naturals++;
      paid += blackjackMult(outcome, doubled) - (doubled ? 1 : 0);
    }
    expect(Math.abs(paid / n - blackjackOdds().rtp)).toBeLessThan(RTP_TOLERANCE);
    expect(Math.abs(naturals / n - blackjackOdds().natural)).toBeLessThan(0.001);
  }, 60_000);
});

describe('Blackjack: jugar', () => {
  /** Arma una mano a medias, como si la hubiera repartido la mesa. */
  const rig = (game: GameCore, player: Card[], dealer: Card[], stake = 1000): void => {
    game.state.blackjack = {
      stake: new Decimal(stake),
      free: false,
      doubled: false,
      player,
      dealer,
      done: false,
      payout: new Decimal(0),
    };
  };

  it('cerrada no se juega; repartir cobra, deja la espera y guarda la mano', () => {
    const closed = newGame({ blackjack_table: 0 });
    expect(closed.dealBlackjack(new Decimal(1000))).toBeNull();
    const game = newGame();
    const waitMs = game.betWait(new Decimal(5000));
    const hand = game.dealBlackjack(new Decimal(5000))!;
    expect(hand.player).toHaveLength(2);
    expect(hand.dealer).toHaveLength(2);
    expect(game.state.money.toNumber()).toBe(1e6 - 5000);
    expect(game.tableStatus('blackjack')).toMatchObject({ waitMs, totalMs: waitMs });
    expect(game.dealBlackjack(new Decimal(5000))).toBeNull();
    const money = game.state.money;
    const result = game.claimBlackjack()!;
    expect(result).toMatchObject({ table: 'blackjack', free: false });
    expect(game.state.blackjack).toBeNull();
    expect(game.state.money.eq(money.add(result.payout))).toBe(true);
    expect(game.claimBlackjack()).toBeNull();
  });

  it('no pasa del tope ni de tu dinero, ni reparte con la mesa esperando', () => {
    const game = newGame();
    const cap = game.betCap();
    expect(game.dealBlackjack(cap.add(1))).toBeNull();
    expect(game.dealBlackjack(new Decimal(0.5))).toBeNull();
    game.state.money = new Decimal(500);
    expect(game.dealBlackjack(new Decimal(501))).toBeNull();
    expect(game.dealBlackjack(new Decimal(500))).not.toBeNull();
    game.claimBlackjack();
    game.state.money = new Decimal(1e6);
    expect(game.dealBlackjack(new Decimal(100))).toBeNull();
    game.readyTables();
    game.tick(16);
    expect(game.dealBlackjack(new Decimal(100))).not.toBeNull();
  });

  it('pedir hasta pasarse termina la mano sin que juegue la casa', () => {
    const game = newGame({}, 3);
    rig(game, [TEN, c(6)], [c(6), TEN]);
    let hand = game.hitBlackjack()!;
    while (!hand.done) hand = game.hitBlackjack()!;
    if (isBust(hand.player)) {
      expect(hand.dealer).toEqual([c(6), TEN]);
      expect(hand.payout.toNumber()).toBe(0);
    } else {
      expect(handTotal(hand.player).total).toBe(21);
    }
    expect(game.hitBlackjack()).toBeNull();
    expect(game.standBlackjack()).toBeNull();
  });

  it('plantarse hace jugar a la casa y deja lo que paga', () => {
    const game = newGame();
    rig(game, [TEN, c(9)], [c(6), TEN]);
    const hand = game.standBlackjack()!;
    expect(hand.done).toBe(true);
    expect(hand.dealer.length).toBeGreaterThanOrEqual(3);
    const mult = blackjackMult(blackjackOutcome(hand.player, hand.dealer), false);
    expect(hand.payout.toNumber()).toBe(1000 * mult);
  });

  it('doblar cobra lo mismo otra vez, alarga la espera y paga sobre las dos', () => {
    const game = newGame();
    game.dealBlackjack(new Decimal(5000));
    game.claimBlackjack();
    game.readyTables();
    game.tick(16);
    rig(game, [c(6), c(5)], [c(6), TEN], 5000);
    game.state.tables.blackjack = { cooldownMs: 30_000, totalMs: 30_000 };
    const extra = game.betWait(new Decimal(10_000)) - game.betWait(new Decimal(5000));
    const money = game.state.money;
    expect(game.canDoubleBlackjack()).toBe(true);
    const hand = game.doubleBlackjack()!;
    expect(hand).toMatchObject({ doubled: true, done: true });
    expect(hand.player).toHaveLength(3);
    expect(game.state.money.eq(money.sub(5000))).toBe(true);
    expect(game.tableStatus('blackjack')).toMatchObject({
      waitMs: 30_000 + extra,
      totalMs: 30_000 + extra,
    });
    const mult = blackjackMult(blackjackOutcome(hand.player, hand.dealer), true);
    expect(hand.payout.toNumber()).toBe(5000 * mult);
    expect(game.claimBlackjack()?.stake.toNumber()).toBe(10_000);
  });

  it('solo se dobla con dos cartas y si alcanza el dinero', () => {
    const game = newGame();
    rig(game, [c(2), c(3), c(4)], [c(6), TEN]);
    expect(game.canDoubleBlackjack()).toBe(false);
    expect(game.doubleBlackjack()).toBeNull();
    rig(game, [c(6), c(5)], [c(6), TEN], 5000);
    game.state.money = new Decimal(4999);
    expect(game.doubleBlackjack()).toBeNull();
    game.state.money = new Decimal(5000);
    expect(game.doubleBlackjack()).not.toBeNull();
    expect(game.state.money.toNumber()).toBe(0);
  });

  it('la jugada gratis la pone la casa, también al doblar, y no espera a la mesa', () => {
    const game = newGame();
    game.state.tables.blackjack = { cooldownMs: 60_000, totalMs: 60_000 };
    expect(game.dealBlackjack('free')).toBeNull();
    for (let i = 0; i < 40; i++) {
      game.state.freePlays = { blackjack: 1 };
      const hand = game.dealBlackjack('free')!;
      expect(hand).toMatchObject({ free: true });
      expect(hand.stake.toNumber()).toBe(RATE * FREE_PLAY_MINUTES);
      expect(game.tableStatus('blackjack').freePlays).toBe(0);
      if (!hand.done && hand.player.length === 2) {
        game.state.money = new Decimal(0);
        expect(game.doubleBlackjack()).toMatchObject({ doubled: true, free: true });
        expect(game.state.money.toNumber()).toBe(0);
        const result = game.claimBlackjack()!;
        expect(result).toMatchObject({ free: true });
        expect(result.stake.toNumber()).toBe(2 * RATE * FREE_PLAY_MINUTES);
        return;
      }
      game.claimBlackjack();
    }
    throw new Error('nunca quedó una mano para doblar');
  });

  it('cobrar a mitad de mano te planta; un Blackjack natural da su logro', () => {
    const game = newGame();
    rig(game, [TEN, c(9)], [c(6), TEN]);
    const result = game.claimBlackjack()!;
    expect(result.table).toBe('blackjack');
    expect(game.state.stats.blackjackNaturals).toBe(0);
    game.state.blackjack = {
      stake: new Decimal(1000),
      free: false,
      doubled: false,
      player: [A, K],
      dealer: [c(9), c(8)],
      done: true,
      payout: new Decimal(2500),
    };
    const money = game.state.money;
    game.claimBlackjack();
    expect(game.state.money.eq(money.add(2500))).toBe(true);
    expect(game.state.stats.blackjackNaturals).toBe(1);
    expect(game.state.achievements).toContain('blackjack_natural');
  });

  it('con un Blackjack de entrada la mano ya termina', () => {
    for (let seed = 1; seed < 400; seed++) {
      const game = newGame({}, seed);
      const hand = game.dealBlackjack(new Decimal(1000))!;
      if (settledOnDeal(hand.player, hand.dealer)) {
        expect(hand.done).toBe(true);
        expect(game.hitBlackjack()).toBeNull();
        return;
      }
    }
    throw new Error('nunca salió un Blackjack');
  });
});
