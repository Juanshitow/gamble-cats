import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { MoneyInFlight } from '../../src/fx/moneyInFlight';

/** Como UIScene.payOut: n−1 partes iguales y la última con lo que falta. */
function parts(money: Decimal, n: number): Decimal[] {
  const share = money.div(n);
  const list = Array.from({ length: n - 1 }, () => share);
  const released = list.reduce((sum, p) => sum.add(p), new Decimal(0));
  return [...list, money.sub(released)];
}

describe('el dinero en vuelo', () => {
  it('cuando llega la última moneda no queda ni un resto, sea cual sea el monto', () => {
    const flight = new MoneyInFlight();
    for (const scale of [1, 1.6, 1e6, 3.3e15, 7e40])
      for (let cents = 100; cents <= 3000; cents += 37)
        for (let n = 1; n <= 12; n++) {
          const money = new Decimal(cents / 100).mul(scale);
          flight.add(money);
          for (const part of parts(money, n)) flight.land(part);
          expect(flight.settled, `$${money.toString()} en ${n} monedas`).toBe(true);
        }
  });

  it('con dos pagos a la vez, termina recién cuando llegan los dos', () => {
    const flight = new MoneyInFlight();
    const [big, small] = [new Decimal(1e6), new Decimal(1.1)];
    flight.add(big);
    flight.add(small);
    for (const part of parts(big, 7)) flight.land(part);
    expect(flight.settled).toBe(false);
    expect(flight.amount.toNumber()).toBeCloseTo(1.1, 6);
    for (const part of parts(small, 3)) flight.land(part);
    expect(flight.settled).toBe(true);
    expect(flight.amount.toNumber()).toBe(0);
  });

  it('a mitad de camino sigue debiendo lo que falta', () => {
    const flight = new MoneyInFlight();
    flight.add(new Decimal(9));
    flight.land(new Decimal(3));
    expect(flight.settled).toBe(false);
    expect(flight.amount.toNumber()).toBe(6);
  });
});
