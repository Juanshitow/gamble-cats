/**
 * Formato de números para mostrar (docs/GDD.md §10: notación corta o científica).
 *
 * - Menos de 1000: el número tal cual (con hasta 2 decimales si los tiene): `7`, `1,35`, `13,5`.
 * - Notación corta: 3 cifras + sufijo: `1,23K`, `45,6M`, `789B`, … `Dc` (10^33), y después
 *   `aa`, `ab`, … `zz` (hasta 10^2061). Más allá, científica.
 * - Notación científica: `1,23e45`.
 * Siempre se redondea hacia abajo: nunca se muestra más dinero del que tienes.
 * El separador decimal depende del idioma: coma en español, punto en inglés.
 */
import Decimal, { type DecimalSource } from 'break_eternity.js';
import type { Lang, Notation } from './state.ts';

export interface FormatOptions {
  lang: Lang;
  notation?: Notation;
}

const NAMED_SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const LETTER_SUFFIXES = LETTERS.length * LETTERS.length;
/** Exponente máximo que todavía tiene sufijo (zz = 10^2061). */
const MAX_SHORT_GROUP = NAMED_SUFFIXES.length + LETTER_SUFFIXES - 1;

/** Margen para que 0.9999999 (error de coma flotante) no se redondee hacia abajo a 0.99. */
const EPSILON = 1e-9;

export function suffixForGroup(group: number): string {
  if (group < NAMED_SUFFIXES.length) return NAMED_SUFFIXES[group] as string;
  const k = group - NAMED_SUFFIXES.length;
  return `${LETTERS[Math.floor(k / LETTERS.length)]}${LETTERS[k % LETTERS.length]}`;
}

function decimalSep(lang: Lang): string {
  return lang === 'es' ? ',' : '.';
}

/** Trunca `n` a `decimals` decimales (hacia abajo) y lo escribe con el separador del idioma. */
function fixedDown(n: number, decimals: number, lang: Lang, trimZeros: boolean): string {
  const f = 10 ** decimals;
  let s = (Math.floor(n * f + EPSILON) / f).toFixed(decimals);
  if (trimZeros && s.includes('.')) s = s.replace(/\.?0+$/, '');
  return s.replace('.', decimalSep(lang));
}

/** Como `fixedDown`, pero redondeando al más cercano (para probabilidades: ni inflar ni achicar). */
function fixedNearest(n: number, decimals: number, lang: Lang): string {
  const f = 10 ** decimals;
  let s = (Math.round(n * f + EPSILON) / f).toFixed(decimals);
  if (s.includes('.')) s = s.replace(/\.?0+$/, '');
  return s.replace('.', decimalSep(lang));
}

/** Cuántos decimales para mostrar 3 cifras significativas de un número en [1, 1000). */
function decimalsFor3Digits(m: number): number {
  if (m < 10) return 2;
  if (m < 100) return 1;
  return 0;
}

export function formatNumber(value: DecimalSource, opts: FormatOptions): string {
  const d = new Decimal(value);
  if (d.isNan()) return '?';
  if (d.sign < 0) return `-${formatNumber(d.neg(), opts)}`;
  if (!d.isFinite()) return '∞';

  if (d.lt(1000)) {
    const n = d.toNumber();
    if (Number.isInteger(n)) return String(n);
    return fixedDown(n, decimalsFor3Digits(Math.max(n, 1)), opts.lang, true);
  }

  const exp = d.log10().floor().toNumber();
  // Números absurdamente grandes (10^10^15 o más): el exponente también va en científica.
  if (!Number.isFinite(exp) || exp >= 1e15) {
    return `e${formatNumber(d.log10(), { ...opts, notation: 'scientific' })}`;
  }

  const group = Math.floor(exp / 3);
  if (opts.notation !== 'scientific' && group <= MAX_SHORT_GROUP) {
    const m = d.div(Decimal.pow(10, group * 3)).toNumber();
    return fixedDown(m, decimalsFor3Digits(m), opts.lang, false) + suffixForGroup(group);
  }

  const m = d.div(Decimal.pow(10, exp)).toNumber();
  return `${fixedDown(m, 2, opts.lang, false)}e${exp}`;
}

export function formatMoney(value: DecimalSource, opts: FormatOptions): string {
  const d = new Decimal(value);
  if (d.sign < 0) return `-$${formatNumber(d.neg(), opts)}`;
  return `$${formatNumber(d, opts)}`;
}

/** Tiempo que falta, en minutos y segundos (redondeado hacia arriba): `4:07`. */
export function formatClock(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Un rato largo partido en horas, minutos y segundos enteros (el texto lo arma quien lo muestra). */
export function splitDuration(ms: number): { h: number; m: number; s: number } {
  const total = Math.floor(Math.max(0, ms) / 1000);
  return { h: Math.floor(total / 3600), m: Math.floor(total / 60) % 60, s: total % 60 };
}

/** Un contador entero, con todas sus cifras: "24.318" en español, "24,318" en inglés. */
export function formatCount(count: number, lang: Lang): string {
  return String(Math.floor(count)).replace(/\B(?=(\d{3})+$)/g, lang === 'es' ? '.' : ',');
}

/**
 * Porcentaje para tablas de probabilidad: `60%`, `0,9%`, `0,01%`. `decimals`: los que llevan los de
 * 10% o más (los Dados necesitan uno: 48,5% no es 50%).
 */
export function formatPercent(fraction: number, lang: Lang, decimals = 0): string {
  const p = fraction * 100;
  if (p === 0) return '0%';
  if (p >= 10) return `${fixedNearest(p, decimals, lang)}%`;
  // Dos cifras significativas, redondeadas: las probabilidades chicas necesitan más decimales para
  // no mostrarse como 0% (1/64 = 1,5625% → "1,6%"; 1/1024 → "0,098%").
  const digits = Math.min(6, Math.max(1, -Math.floor(Math.log10(p)) + 1));
  return `${fixedNearest(p, digits, lang)}%`;
}
