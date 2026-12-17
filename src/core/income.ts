/**
 * Medidor de ingresos: anota el dinero que dan los gatos y estima cuánto se gana por minuto, para
 * el Botín de la Ficha Dorada y de la Rueda (docs/GDD.md §6). No se guarda: al recargar empieza de
 * cero (y el Botín cae a su mínimo hasta que haya algo medido).
 */
import Decimal from 'break_eternity.js';
import { INCOME_MIN_SPAN_MS, INCOME_WINDOW_MS } from '../data/events.ts';

export interface IncomeMeter {
  /** Anota dinero ganado en el instante `now` (ms del reloj del juego). */
  add(now: number, amount: Decimal): void;
  /** Dinero estimado en `minutes` minutos al ritmo de la ventana reciente. */
  estimate(now: number, minutes: number): Decimal;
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
      entries.push({ t: now, amount });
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
    reset() {
      entries = [];
      startedAt = null;
    },
  };
}
