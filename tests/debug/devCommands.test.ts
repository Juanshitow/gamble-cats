import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createInitialState, type GameState } from '../../src/core/state';
import { TABLES } from '../../src/data/minigames';
import {
  applyChange,
  complete,
  createDevCommands,
  parseChange,
  parseNumber,
  runLine,
  splitLine,
  type DevApi,
} from '../../src/debug/devCommands';

const num = (text: string): string | undefined => parseNumber(text)?.toString();

describe('barra de desarrollo: leer cantidades', () => {
  it('entiende números, exponentes, sufijos y la coma decimal', () => {
    expect(num('1000')).toBe('1000');
    expect(num('1e9')).toBe('1000000000');
    expect(num('2,5K')).toBe('2500');
    expect(num('1.5m')).toBe('1500000');
    expect(num('3qa')).toBe(new Decimal('3e15').toString());
    expect(num('1e400')).toBe(new Decimal('1e400').toString());
  });

  it('rechaza lo que no es un número', () => {
    for (const bad of ['', 'abc', '1zz', '1..5', '-', 'k']) expect(parseNumber(bad)).toBeNull();
  });

  it('poner, sumar, restar y multiplicar, sin bajar de 0', () => {
    const at = (text: string, from: number): string => {
      const change = parseChange(text);
      if (!change) throw new Error(text);
      return applyChange(new Decimal(from), change).toString();
    };
    expect(at('500', 10)).toBe('500');
    expect(at('+1K', 10)).toBe('1010');
    expect(at('-5', 10)).toBe('5');
    expect(at('-1M', 10)).toBe('0');
    expect(at('x10', 7)).toBe('70');
    expect(at('×3', 7)).toBe('21');
    expect(at('*2', 7)).toBe('14');
    expect(parseChange('+')).toBeNull();
    expect(parseChange('x')).toBeNull();
  });

  it('separa el comando y completa nombres', () => {
    expect(splitLine('  Dinero   +1M ')).toEqual({ name: 'dinero', arg: '+1M' });
    expect(splitLine('')).toEqual({ name: '', arg: '' });
    expect(complete('di', ['diceWin', 'dinero', 'fichas', 'diceDemo'])).toEqual([
      'diceDemo',
      'diceWin',
      'dinero',
    ]);
  });
});

/** Una partida de verdad y un registro de lo que pidió cada comando. */
function fakeApi(): { api: DevApi; state: GameState; calls: string[] } {
  const state = createInitialState('es', false);
  const calls: string[] = [];
  const api: DevApi = {
    state,
    setMoney: (value) => {
      state.money = value;
      calls.push('money');
    },
    edit: (change) => {
      change(state);
      calls.push('edit');
    },
    readyTables: () => calls.push('ready'),
    save: () => calls.push('save'),
    reset: () => calls.push('reset'),
    reload: () => calls.push('reload'),
    actions: () => ({
      showcase: () => calls.push('showcase'),
      intro: (page) => calls.push(`intro ${page ?? 'desde el principio'}`),
    }),
    money: (value) => `$${value.toString()}`,
    confirm: () => false,
  };
  return { api, state, calls };
}

describe('barra de desarrollo: comandos', () => {
  it('dinero y fichas cambian la partida', () => {
    const { api, state } = fakeApi();
    const commands = createDevCommands(api);
    state.money = new Decimal(100);
    expect(runLine('dinero x10', commands, api)).toBe('Dinero: $1000');
    expect(state.money.toString()).toBe('1000');
    runLine('fichas 500', commands, api);
    runLine('fichas +25', commands, api);
    expect(state.chips).toBe(525);
    expect(runLine('dinero mucho', commands, api)).toMatch(/Escribe una cantidad/);
  });

  it('nivel, mesas y jugadas gratis', () => {
    const { api, state } = fakeApi();
    const commands = createDevCommands(api);
    runLine('nivel 30', commands, api);
    expect(state.momLevel).toBe(29);
    expect(runLine('nivel 0', commands, api)).toMatch(/Escribe un nivel/);
    runLine('mesas', commands, api);
    for (const table of TABLES) expect(state.vip[table.vip]).toBe(1);
    runLine('gratis', commands, api);
    for (const table of TABLES) expect(state.freePlays[table.id]).toBe(1);
  });

  it('deuda: deja pagados esos pagarés, con sus escenas ya vistas y las demás no', () => {
    const { api, state } = fakeApi();
    const commands = createDevCommands(api);
    runLine('deuda 3', commands, api);
    expect(state.debt.notes).toBe(3);
    expect(state.lessons).toContain('note3');
    expect(state.lessons).not.toContain('note4');
    for (const bad of ['deuda', 'deuda 6', 'deuda -1', 'deuda 1,5'])
      expect(runLine(bad, commands, api)).toMatch(/Escribe cuántos/);
    expect(state.debt.notes).toBe(3);
  });

  it('reiniciar pide confirmación; las acciones se llaman por su nombre', () => {
    const { api, calls } = fakeApi();
    const commands = createDevCommands(api);
    expect(runLine('reiniciar', commands, api)).toBe('No se reinició');
    expect(calls).not.toContain('reset');
    expect(runLine('SHOWCASE', commands, api)).toBe('Hecho: showcase');
    expect(calls).toContain('showcase');
    for (const line of ['intro', 'intro 5', 'intro cinco']) runLine(line, commands, api);
    expect(calls.slice(-3)).toEqual([
      'intro desde el principio',
      'intro 5',
      'intro desde el principio',
    ]);
    expect(runLine('volar', commands, api)).toMatch(/No conozco/);
    expect(runLine('ayuda', commands, api)).toMatch(/dinero/);
  });
});
