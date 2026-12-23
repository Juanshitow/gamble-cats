import { describe, expect, it } from 'vitest';
import { CARD, CARD_BIG } from '../../art/backgrounds/blackjackLayout';
import { cardFlightAt, cardSlot, flipFrameAt, FLIP_FRAMES } from '../../src/fx/cardFlight';

describe('las cartas del Blackjack', () => {
  it('una mano queda centrada y cada carta se corre lo mismo sobre la anterior', () => {
    const center = { x: 258, y: 146 };
    const one = cardSlot(center, 1, 0);
    expect(one.x + CARD.w / 2).toBe(center.x);
    for (const n of [2, 3, 5, 8]) {
      const first = cardSlot(center, n, 0);
      const last = cardSlot(center, n, n - 1);
      expect(last.x - first.x).toBe((n - 1) * CARD.step);
      expect(Math.abs((first.x + last.x + CARD.w) / 2 - center.x)).toBeLessThanOrEqual(0.5);
      expect(first.y).toBe(center.y);
    }
  });

  it('tus cartas, más grandes, se pisan más cuando son muchas y no se salen de su ancho', () => {
    const center = { x: 186, y: 214 };
    const two = [cardSlot(center, 2, 0, CARD_BIG), cardSlot(center, 2, 1, CARD_BIG)] as const;
    expect(two[1].x - two[0].x).toBe(CARD_BIG.step);
    for (let n = 1; n <= 10; n++) {
      const xs = Array.from({ length: n }, (_, i) => cardSlot(center, n, i, CARD_BIG).x);
      const [first = 0, last = 0] = [xs[0], xs[n - 1]];
      expect(last + CARD_BIG.w - first).toBeLessThanOrEqual(CARD_BIG.hand);
      expect(xs.every((x, i) => i === 0 || x > (xs[i - 1] ?? 0))).toBe(true);
    }
  });

  it('vuela del zapato a su lugar en enteros, subiendo un poco en el medio', () => {
    const from = { x: 304, y: 36 };
    const to = { x: 240, y: 146 };
    expect(cardFlightAt(from, to, 0)).toEqual(from);
    expect(cardFlightAt(from, to, 1)).toEqual(to);
    expect(cardFlightAt(from, to, 2)).toEqual(to);
    let lastX = from.x;
    for (let t = 0; t <= 1; t += 0.05) {
      const p = cardFlightAt(from, to, t);
      expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
      expect(p.x).toBeLessThanOrEqual(lastX);
      lastX = p.x;
    }
    // A mitad de camino va por arriba de la recta.
    const mid = cardFlightAt(from, to, 0.5);
    const straight = from.y + (to.y - from.y) * (1 - 0.5 ** 3);
    expect(mid.y).toBeLessThan(straight);
  });

  it('se da vuelta con los cuadros dibujados, en orden, y termina en la carta', () => {
    const seen: (string | null)[] = [];
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const f = flipFrameAt(t);
      if (seen[seen.length - 1] !== f) seen.push(f);
    }
    expect(seen).toEqual([...FLIP_FRAMES, null]);
    const back: (string | null)[] = [];
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const f = flipFrameAt(t, true);
      if (back[back.length - 1] !== f) back.push(f);
    }
    expect(back).toEqual(['f2', 'f1', 'f0', 'back']);
  });
});
