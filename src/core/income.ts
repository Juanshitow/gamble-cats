/**
 * Medidor de ingresos: anota el dinero que dan los gatos y estima cuánto se gana por minuto, para
 * el Botín de la Ficha Dorada y de la Rueda (docs/GDD.md §6) y para el tope de las apuestas (§8). Lo
 * medido no se guarda, solo el último ritmo (`state.incomePerMin`): al recargar se arranca de ahí.
 * Quien anota descuenta los buffs: un Botín después de un Frenesí no se multiplica dos veces.
 */
import Decimal from 'break_eternity.js';
import { INCOME_MIN_SPAN_MS, INCOME_WINDOW_MS } from '../data/events.ts';

/** Las propinas llegan varias por segundo: lo ganado en el mismo segundo se anota junto. */
const BUCKET_MS = 1000;

export interface IncomeMeter {
  /** Anota dinero ganado en el instante `now` (ms del reloj del juego). */
  add(now: number, amount: Decimal): void;
  /** Dinero estimado en `minutes` minutos al ritmo de la ventana reciente. */
  estimate(now: number, minutes: number): Decimal;
  /** Empieza como si la ventana anterior hubiera ido a `perMinute` (al cargar una partida). */
  seed(now: number, perMinute: Decimal): void;
  reset(): void;
}

export function createIncomeMeter(
  windowMs = INCOME_WINDOW_MS,
  minSpanMs = INCOME_MIN_SPAN_MS,
): IncomeMeter {
  let entries: { t: number; amount: Decimal }[] = [];
  let startedAt: number | null = null;

  const prune = (now: number): void => {
    let drop = 0;
    while (drop < entries.length && (entries[drop] as { t: number }).t <= now - windowMs) drop++;
    if (drop > 0) entries = entries.slice(drop);
  };

  return {
    add(now, amount) {
      startedAt ??= now;
      const last = entries[entries.length - 1];
      if (last && Math.floor(last.t / BUCKET_MS) === Math.floor(now / BUCKET_MS)) {
        last.amount = last.amount.add(amount);
      } else entries.push({ t: now, amount });
      prune(now);
    },
    estimate(now, minutes) {
      prune(now);
      if (startedAt === null) return new Decimal(0);
      // Lo jugado desde que se empezó a medir, sin pasar de la ventana ni bajar del mínimo.
      const span = Math.max(minSpanMs, Math.min(windowMs, now - startedAt));
      const sum = entries.reduce((acc, e) => acc.add(e.amount), new Decimal(0));
      return sum.mul((minutes * 60_000) / span);
    },
    seed(now, perMinute) {
      entries = [];
      startedAt = null;
      if (perMinute.lte(0)) return;
      // Repartido por minutos: lo viejo se va yendo de la ventana mientras entra lo nuevo.
      startedAt = now - windowMs;
      const minutes = Math.max(1, Math.round(windowMs / 60_000));
      const step = windowMs / minutes;
      const amount = perMinute.mul(step / 60_000);
      for (let i = 0; i < minutes; i++) entries.push({ t: startedAt + (i + 0.5) * step, amount });
    },
    reset() {
      entries = [];
      startedAt = null;
    },
  };
}
