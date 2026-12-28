import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import {
  formatClock,
  formatMoney,
  formatNumber,
  formatPercent,
  splitDuration,
  suffixForGroup,
  formatCount,
} from '../../src/core/format';

const es = { lang: 'es' } as const;
const en = { lang: 'en' } as const;
const sci = { lang: 'es', notation: 'scientific' } as const;

describe('formatNumber', () => {
  it('menos de 1000: tal cual, con hasta 2 decimales', () => {
    expect(formatNumber(0, es)).toBe('0');
    expect(formatNumber(7, es)).toBe('7');
    expect(formatNumber(999, es)).toBe('999');
    expect(formatNumber(1.35, es)).toBe('1,35');
    expect(formatNumber(1.35, en)).toBe('1.35');
    expect(formatNumber(13.56, es)).toBe('13,5');
    expect(formatNumber(1.3, es)).toBe('1,3');
    expect(formatNumber(999.9, es)).toBe('999');
    expect(formatNumber(0.5, es)).toBe('0,5');
  });

  it('notación corta: 3 cifras + sufijo, redondeando hacia abajo', () => {
    expect(formatNumber(1000, es)).toBe('1,00K');
    expect(formatNumber(1234, es)).toBe('1,23K');
    expect(formatNumber(1239, en)).toBe('1.23K');
    expect(formatNumber(12_345, es)).toBe('12,3K');
    expect(formatNumber(123_456, es)).toBe('123K');
    expect(formatNumber(999_999, es)).toBe('999K');
    expect(formatNumber(4_500_000, es)).toBe('4,50M');
    expect(formatNumber(7.8e9, es)).toBe('7,80B');
    expect(formatNumber(1e12, es)).toBe('1,00T');
    expect(formatNumber(1e33, es)).toBe('1,00Dc');
  });

  it('después de Dc vienen aa, ab, … zz', () => {
    expect(formatNumber(new Decimal('1e36'), es)).toBe('1,00aa');
    expect(formatNumber(new Decimal('2.5e39'), es)).toBe('2,50ab');
    expect(suffixForGroup(12)).toBe('aa');
    expect(suffixForGroup(12 + 25)).toBe('az');
    expect(suffixForGroup(12 + 26)).toBe('ba');
    expect(suffixForGroup(12 + 675)).toBe('zz');
    // zz = 10^(3 × 687) = 10^2061; uno más arriba ya va en científica.
    expect(formatNumber(new Decimal('1e2061'), es)).toBe('1,00zz');
    expect(formatNumber(new Decimal('1e2064'), es)).toBe('1,00e2064');
  });

  it('potencias exactas de 10 no se redondean a la baja por coma flotante', () => {
    for (let e = 3; e < 300; e++) {
      const s = formatNumber(new Decimal(`1e${e}`), en);
      expect(s.startsWith(['1.00', '10.0', '100'][e % 3] as string), `1e${e} → ${s}`).toBe(true);
    }
  });

  it('notación científica', () => {
    expect(formatNumber(999, sci)).toBe('999');
    expect(formatNumber(1234, sci)).toBe('1,23e3');
    expect(formatNumber(new Decimal('4.56e78'), sci)).toBe('4,56e78');
  });

  it('negativos, infinito y números absurdos', () => {
    expect(formatNumber(-1234, es)).toBe('-1,23K');
    expect(formatNumber(Infinity, es)).toBe('∞');
    expect(formatNumber(new Decimal('ee20'), es)).toBe('e1,00e20');
  });
});

describe('formatMoney y formatPercent', () => {
  it('dinero con $', () => {
    expect(formatMoney(2500, es)).toBe('$2,50K');
    expect(formatMoney(1, en)).toBe('$1');
    expect(formatMoney(-5, en)).toBe('-$5');
  });

  it('porcentajes con decimales suficientes para las rarezas chicas', () => {
    expect(formatPercent(0.6, 'es')).toBe('60%');
    expect(formatPercent(0.04, 'es')).toBe('4%');
    expect(formatPercent(0.009, 'es')).toBe('0,9%');
    expect(formatPercent(0.0009, 'en')).toBe('0.09%');
    expect(formatPercent(0.0001, 'es')).toBe('0,01%');
    expect(formatPercent(0, 'es')).toBe('0%');
    // Redondea al más cercano (no trunca): así la tabla del Catdex no achica las probabilidades.
    expect(formatPercent(1 / 64, 'es')).toBe('1,6%');
    expect(formatPercent(1 / 1024, 'en')).toBe('0.098%');
    expect(formatPercent(0.0625, 'es')).toBe('6,3%');
    expect(formatPercent(0.15, 'es')).toBe('15%');
  });
});

describe('formatClock', () => {
  it('muestra minutos y segundos, redondeando hacia arriba y sin negativos', () => {
    expect(formatClock(247_000)).toBe('4:07');
    expect(formatClock(9_001)).toBe('0:10');
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(-50)).toBe('0:00');
  });
});

describe('splitDuration', () => {
  it('parte en horas, minutos y segundos enteros, sin negativos', () => {
    expect(splitDuration(5_025_500)).toEqual({ h: 1, m: 23, s: 45 });
    expect(splitDuration(59_999)).toEqual({ h: 0, m: 0, s: 59 });
    expect(splitDuration(360_000_000)).toEqual({ h: 100, m: 0, s: 0 });
    expect(splitDuration(-1)).toEqual({ h: 0, m: 0, s: 0 });
  });
});

describe('probabilidades con un decimal (Dados)', () => {
  it('48,5% no se redondea a 50%, y lo exacto va sin ceros de más', () => {
    expect(formatPercent(575 / 1186, 'es', 1)).toBe('48,5%');
    expect(formatPercent(575 / 1186, 'en', 1)).toBe('48.5%');
    expect(formatPercent(0.5, 'es', 1)).toBe('50%');
    expect(formatPercent(575 / 1186, 'es')).toBe('48%');
  });
});

describe('formatCount', () => {
  it('muestra todas las cifras, separadas de a tres según el idioma', () => {
    expect(formatCount(7, 'es')).toBe('7');
    expect(formatCount(1907, 'es')).toBe('1.907');
    expect(formatCount(24318, 'en')).toBe('24,318');
    expect(formatCount(1234567.8, 'es')).toBe('1.234.567');
  });
});
