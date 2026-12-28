/**
 * Los comandos de la barra de desarrollo (`devBar.ts`): solo existen con `npm run dev`. Esta parte no
 * toca el DOM ni Phaser, así se puede probar con Vitest.
 *
 * Los textos van en español directo, sin `t()`: la barra no es parte del juego (GDD §15).
 */
import Decimal from 'break_eternity.js';
import type { GameState } from '../core/state';
import { NOTES } from '../data/debt';
import { TABLES } from '../data/minigames';
import { LESSON_IDS, NOTE_LESSONS } from '../data/tutorial';

/** Cómo cambiar una cantidad: ponerla (`1e9`), sumarle (`+1M`, `-500`) o multiplicarla (`x10`). */
export interface AmountChange {
  kind: 'set' | 'add' | 'mul';
  value: Decimal;
}

/** Sufijos que entiende la barra, como los que muestra el juego (1K, 1M, 1B, 1T, 1Qa, 1Qi). */
const SUFFIXES: Readonly<Record<string, number>> = { k: 3, m: 6, b: 9, t: 12, qa: 15, qi: 18 };

/** Un número escrito a mano: `1000`, `1e9`, `2,5K`, `1.5M`, `3qa`. `null` si no se entiende. */
export function parseNumber(text: string): Decimal | null {
  const match = /^(\d+(?:[.,]\d+)?(?:e[+-]?\d+)?)([a-z]{0,2})$/i.exec(text.trim());
  if (!match) return null;
  const [, digits = '', suffix = ''] = match;
  const exp = suffix === '' ? 0 : SUFFIXES[suffix.toLowerCase()];
  if (exp === undefined) return null;
  const value = new Decimal(digits.replace(',', '.'));
  return exp === 0 ? value : value.mul(Decimal.pow(10, exp));
}

export function parseChange(text: string): AmountChange | null {
  const t = text.trim();
  const sign = t[0];
  if (sign === '+' || sign === '-') {
    const value = parseNumber(t.slice(1));
    return value ? { kind: 'add', value: sign === '-' ? value.neg() : value } : null;
  }
  if (sign === 'x' || sign === 'X' || sign === '*' || sign === '×') {
    const value = parseNumber(t.slice(1));
    return value ? { kind: 'mul', value } : null;
  }
  const value = parseNumber(t);
  return value ? { kind: 'set', value } : null;
}

/** Aplica el cambio; nunca deja la cantidad por debajo de 0. */
export function applyChange(current: Decimal, change: AmountChange): Decimal {
  const next =
    change.kind === 'set'
      ? change.value
      : change.kind === 'add'
        ? current.add(change.value)
        : current.mul(change.value);
  return Decimal.max(0, next);
}

/** `"dinero  +1M"` → `{ name: 'dinero', arg: '+1M' }`. */
export function splitLine(line: string): { name: string; arg: string } {
  const [name = '', ...rest] = line.trim().split(/\s+/);
  return { name: name.toLowerCase(), arg: rest.join(' ') };
}

/** Los nombres que empiezan con lo escrito (sin importar mayúsculas), en orden alfabético. */
export function complete(prefix: string, names: readonly string[]): string[] {
  const p = prefix.trim().toLowerCase();
  return names.filter((n) => n.toLowerCase().startsWith(p)).sort((a, b) => a.localeCompare(b));
}

/** Lo que la barra puede hacer con la partida (lo arma `session.ts`). */
export interface DevApi {
  readonly state: GameState;
  /** Cambia el dinero y avisa al HUD (sin reiniciar las escenas). */
  setMoney(value: Decimal): void;
  /** Cambia la partida y la vuelve a cargar (las escenas se reinician), y guarda. */
  edit(change: (state: GameState) => void): void;
  /** Deja todas las mesas listas para jugar (sin espera). */
  readyTables(): void;
  save(): void;
  /** Partida nueva desde cero. */
  reset(): void;
  /** Guarda y recarga la página. */
  reload(): void;
  /** Las acciones de depuración registradas (`registerDebugAction`). */
  actions(): Readonly<Record<string, (arg?: number) => void>>;
  money(value: Decimal): string;
  /** Pide confirmación antes de algo que no se deshace. */
  confirm(question: string): boolean;
}

export interface DevCommand {
  name: string;
  /** Cómo se escribe, para la ayuda: `dinero +1M`. */
  usage: string;
  help: string;
  /** Hace lo suyo y devuelve qué pasó (o por qué no). */
  run(arg: string): string;
}

export function createDevCommands(api: DevApi): DevCommand[] {
  const commands: DevCommand[] = [
    {
      name: 'dinero',
      usage: 'dinero 1e9 · +1M · -500 · x10',
      help: 'pone, suma o multiplica el dinero',
      run: (arg) => {
        const change = parseChange(arg);
        if (!change) return 'Escribe una cantidad: dinero 1e9, dinero +1M o dinero x10';
        const money = applyChange(api.state.money, change);
        api.setMoney(money);
        return `Dinero: ${api.money(money)}`;
      },
    },
    {
      name: 'fichas',
      usage: 'fichas 500 · +100 · x2',
      help: 'pone, suma o multiplica las fichas del Árbol Cósmico',
      run: (arg) => {
        const change = parseChange(arg);
        if (!change) return 'Escribe una cantidad: fichas 500 o fichas +100';
        const chips = Math.floor(applyChange(new Decimal(api.state.chips), change).toNumber());
        if (!Number.isFinite(chips)) return 'Demasiadas fichas';
        api.edit((s) => {
          s.chips = chips;
        });
        return `Fichas: ${chips}`;
      },
    },
    {
      name: 'nivel',
      usage: 'nivel 30',
      help: 'pone a Mamá en ese nivel',
      run: (arg) => {
        const level = Number(arg);
        if (!Number.isInteger(level) || level < 1) return 'Escribe un nivel: nivel 30';
        api.edit((s) => {
          s.momLevel = level - 1;
          s.momXp = 0;
        });
        return `Mamá: nivel ${level}`;
      },
    },
    {
      name: 'mesas',
      usage: 'mesas',
      help: 'compra todas las mesas del casino en el Árbol Cósmico',
      run: () => {
        api.edit((s) => {
          for (const table of TABLES) s.vip[table.vip] = Math.max(1, s.vip[table.vip] ?? 0);
        });
        return `Mesas compradas: ${TABLES.length}`;
      },
    },
    {
      name: 'listas',
      usage: 'listas',
      help: 'las mesas no hacen esperar',
      run: () => {
        api.readyTables();
        return 'Mesas listas para jugar';
      },
    },
    {
      name: 'gratis',
      usage: 'gratis',
      help: 'una jugada gratis del Crupier en cada mesa',
      run: () => {
        for (const table of TABLES) api.state.freePlays[table.id] = 1;
        return 'Una jugada gratis en cada mesa';
      },
    },
    {
      name: 'deuda',
      usage: 'deuda 3',
      help: 'deja pagados esa cantidad de pagarés (0–5), con sus escenas ya vistas',
      run: (arg) => {
        const notes = Number(arg);
        if (arg === '' || !Number.isInteger(notes) || notes < 0 || notes > NOTES.length)
          return `Escribe cuántos pagarés: deuda 0 a deuda ${NOTES.length}`;
        const unseen: readonly string[] = [...NOTE_LESSONS.slice(notes), 'free'];
        api.edit((s) => {
          s.debt = { notes, paid: new Decimal(0) };
          s.endingSeen = false;
          s.lessons = LESSON_IDS.filter((id) => !unseen.includes(id));
        });
        return `Pagarés pagados: ${notes}`;
      },
    },
    {
      name: 'final',
      usage: 'final',
      help: 'muestra el final ("final 3", desde la tercera página)',
      run: (arg) => {
        api.actions().ending?.(Number(arg) || undefined);
        return 'El final';
      },
    },
    {
      name: 'menu',
      usage: 'menu',
      help: 'vuelve al menú (para abrir el juego directo en el casino: http://localhost:8080/?nointro)',
      run: () => {
        api.actions().menu?.();
        return 'El menú';
      },
    },
    {
      name: 'tutorial',
      usage: 'tutorial',
      help: 'el Crupier vuelve a explicar lo que esta partida todavía no hizo',
      run: () => {
        api.edit((s) => {
          s.lessons = [];
        });
        return 'El Crupier vuelve. Para ver el del inicio, usa "reiniciar"';
      },
    },
    {
      name: 'guardar',
      usage: 'guardar',
      help: 'guarda la partida ya',
      run: () => {
        api.save();
        return 'Guardado';
      },
    },
    {
      name: 'recargar',
      usage: 'recargar',
      help: 'guarda y recarga la página',
      run: () => {
        api.reload();
        return 'Recargando…';
      },
    },
    {
      name: 'reiniciar',
      usage: 'reiniciar',
      help: 'partida nueva desde cero (pide confirmación)',
      run: () => {
        if (!api.confirm('¿Borrar la partida y empezar de cero?')) return 'No se reinició';
        api.reset();
        return 'Partida nueva';
      },
    },
  ];
  commands.push({
    name: 'ayuda',
    usage: 'ayuda',
    help: 'muestra los comandos',
    run: () => {
      const list = commands.map((c) => c.name).join(', ');
      return `Comandos: ${list}. También el nombre de cualquier acción (${Object.keys(api.actions()).length}).`;
    },
  });
  return commands;
}

/** Ejecuta una línea: un comando, o el nombre de una acción de depuración. */
export function runLine(line: string, commands: readonly DevCommand[], api: DevApi): string {
  const { name, arg } = splitLine(line);
  if (!name) return '';
  const command = commands.find((c) => c.name === name);
  if (command) return command.run(arg);
  const actions = api.actions();
  const action = Object.keys(actions).find((key) => key.toLowerCase() === name);
  if (action) {
    const n = Number(arg);
    actions[action]?.(arg && Number.isFinite(n) ? n : undefined);
    return `Hecho: ${action}`;
  }
  return `No conozco "${name}". Escribe ayuda.`;
}
