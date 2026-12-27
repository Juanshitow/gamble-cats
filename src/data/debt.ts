/**
 * La deuda con el Barón (docs/GDD.md §12b): cinco pagarés, cada uno mucho más grande que el anterior.
 * Los montos salen de `npm run sim`: el último se paga a las 2–3 horas de juego.
 */
import type { DecimalSource } from 'break_eternity.js';

export interface NoteDef {
  /** Lo que hay que pagar en total. */
  amount: DecimalSource;
  /** Fichas de premio al romper su candado. El último no da: trae el final. */
  chips: number;
}

export const NOTES: readonly NoteDef[] = [
  { amount: 1e7, chips: 20 },
  { amount: 2e8, chips: 50 },
  { amount: 1e10, chips: 120 },
  { amount: 5e12, chips: 250 },
  { amount: 3e13, chips: 0 },
];

/** Los botones para abonar: qué parte de tu dinero (nunca más de lo que falta). */
export const PAY_SHARES = [0.1, 0.5, 1] as const;
