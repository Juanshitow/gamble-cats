/**
 * La deuda con el Barón (docs/GDD.md §12b). Se paga de a partes, nunca crece y no se pierde al
 * renacer. Funciones puras: core/game.ts las usa y emite los eventos.
 */
import Decimal from 'break_eternity.js';
import { NOTES } from '../data/debt.ts';
import type { Debt, GameState } from './state.ts';

export interface DebtStatus {
  /** Pagarés ya pagados (0–5): son los candados rotos. */
  notes: number;
  total: number;
  /** Los pagó todos. */
  clear: boolean;
  /** El pagaré en curso: su monto, lo abonado y lo que falta (0 si no queda ninguno). */
  amount: Decimal;
  paid: Decimal;
  left: Decimal;
  /** Lo abonado del pagaré en curso, de 0 a 1. */
  progress: number;
  /** Fichas que da terminarlo. */
  chips: number;
}

export function debtStatus({ debt }: Pick<GameState, 'debt'>): DebtStatus {
  const total = NOTES.length;
  const note = NOTES[debt.notes];
  if (!note) {
    const zero = new Decimal(0);
    return {
      notes: total,
      total,
      clear: true,
      amount: zero,
      paid: zero,
      left: zero,
      progress: 1,
      chips: 0,
    };
  }
  const amount = new Decimal(note.amount);
  return {
    notes: debt.notes,
    total,
    clear: false,
    amount,
    paid: debt.paid,
    left: amount.sub(debt.paid),
    progress: Math.min(1, debt.paid.div(amount).toNumber()),
    chips: note.chips,
  };
}

/** Lo que se abona con una parte del dinero: nunca más de lo que falta de este pagaré. */
export function quotePayment(state: Pick<GameState, 'debt' | 'money'>, share: number): Decimal {
  const { left } = debtStatus(state);
  if (share >= 1) return state.money.min(left);
  return state.money.mul(share).floor().min(left);
}

/** Lo que se abonaría con todo el dinero, pagaré tras pagaré. */
export function quoteSettle(state: Pick<GameState, 'debt' | 'money'>): Decimal {
  return applyPayment(state.debt, state.money).spent;
}

export interface Payment {
  debt: Debt;
  /** Lo que se usó (puede sobrar, si no quedaba tanto por pagar). */
  spent: Decimal;
  /** Los pagarés que terminó, en orden (1–5), con sus fichas. */
  completed: { note: number; chips: number }[];
}

/** Abona `money`. Si termina un pagaré, lo que sobra sigue con el próximo. */
export function applyPayment(debt: Debt, money: Decimal): Payment {
  let { notes, paid } = debt;
  let rest = money.max(0);
  const completed: Payment['completed'] = [];
  for (let def = NOTES[notes]; def && rest.gt(0); def = NOTES[notes]) {
    const left = new Decimal(def.amount).sub(paid);
    if (rest.lt(left)) {
      paid = paid.add(rest);
      rest = new Decimal(0);
      break;
    }
    rest = rest.sub(left);
    notes++;
    paid = new Decimal(0);
    completed.push({ note: notes, chips: def.chips });
  }
  return { debt: { ...debt, notes, paid }, spent: money.max(0).sub(rest), completed };
}
