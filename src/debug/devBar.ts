/**
 * Barra de desarrollo: comandos y botones para probar el juego sin la consola del navegador. Se abre
 * y se cierra con la tecla º (la de la izquierda del 1) o con la pestañita DEV de abajo.
 *
 * Solo existe con `npm run dev`: `session.ts` la carga dentro de `if (import.meta.env.DEV)`, y en el
 * build de producción Vite borra ese código, así que el juego publicado no la trae. Tampoco aparece en
 * las capturas de `npm run snap` (Playwright), salvo que la página se abra con `?devbar`.
 *
 * Es HTML encima del juego (no pixel art): es una herramienta, no parte del juego.
 */
import { PALETTE } from '../../art/palette';
import { complete, createDevCommands, runLine, type DevApi } from './devCommands';

const STORE_KEY = 'gamble-cats/devbar';
const MAX_HISTORY = 30;
const MAX_LOG = 4;

/** Los botones: cada uno escribe una línea de comando (los mismos que la barra entiende). */
const GROUPS: readonly { title: string; buttons: readonly [label: string, line: string][] }[] = [
  {
    title: 'Dinero',
    buttons: [
      ['+1M', 'dinero +1M'],
      ['+1T', 'dinero +1T'],
      ['×10', 'dinero x10'],
      ['×1000', 'dinero x1000'],
      ['$0', 'dinero 0'],
    ],
  },
  {
    title: 'Fichas',
    buttons: [
      ['+100', 'fichas +100'],
      ['+1000', 'fichas +1000'],
      ['+5000', 'fichas +5000'],
      ['0', 'fichas 0'],
    ],
  },
  {
    title: 'Partida',
    buttons: [
      ['Guardar', 'guardar'],
      ['Recargar', 'recargar'],
      ['Reiniciar', 'reiniciar'],
      ['Mamá nv. 30', 'nivel 30'],
      ['Casi sube de nivel', 'almostLevelUp'],
      ['Barra llena', 'fillBasket'],
    ],
  },
  {
    title: 'Deuda',
    buttons: [
      ['Pagar un pagaré', 'payNote'],
      ['Dinero para uno', 'fundNote'],
      ['Desde cero', 'deuda 0'],
      ['Falta el último', 'deuda 4'],
    ],
  },
  {
    title: 'Casino',
    buttons: [
      ['Todas las mesas', 'mesas'],
      ['Mesas sin espera', 'listas'],
      ['Jugada gratis', 'gratis'],
    ],
  },
  {
    title: 'Eventos',
    buttons: [
      ['Ficha Dorada', 'spawnChip'],
      ['Crupier', 'summonDealer'],
      ['Giro gratis', 'freeSpin'],
      ['Frenesí', 'eventBuffs'],
      ['Huevo gordo', 'fatEgg'],
      ['Habilidades listas', 'readyAbilities'],
      ['Listo para renacer', 'readyRebirth'],
    ],
  },
];

interface Stored {
  open: boolean;
  history: string[];
}

function load(): Stored {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Stored>) : {};
    return {
      open: parsed.open === true,
      history: Array.isArray(parsed.history)
        ? parsed.history.filter((h) => typeof h === 'string')
        : [],
    };
  } catch {
    return { open: false, history: [] };
  }
}

function store(data: Stored): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch {
    // Sin localStorage la barra funciona igual; solo no recuerda nada.
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style: Partial<CSSStyleDeclaration> = {},
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  if (text) node.textContent = text;
  return node;
}

const BUTTON_STYLE: Partial<CSSStyleDeclaration> = {
  background: PALETTE.night_2,
  color: PALETTE.cream,
  border: `1px solid ${PALETTE.night_3}`,
  borderRadius: '3px',
  padding: '2px 7px',
  font: 'inherit',
  cursor: 'pointer',
};

export function mountDevBar(api: DevApi): void {
  // Playwright (las capturas de `npm run snap`) la ve solo si la pide con ?devbar.
  const wanted = new URLSearchParams(window.location.search).has('devbar');
  if (navigator.webdriver && !wanted) return;

  const commands = createDevCommands(api);
  const saved = load();
  let history = saved.history;
  let cursor = history.length;

  const root = el('div', {
    position: 'fixed',
    top: '6px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'min(760px, 96vw)',
    maxHeight: '70vh',
    overflowY: 'auto',
    boxSizing: 'border-box',
    padding: '8px 10px',
    background: 'rgba(29, 21, 48, 0.94)',
    border: `2px solid ${PALETTE.gold_2}`,
    borderRadius: '6px',
    color: PALETTE.cream,
    font: '12px/1.5 ui-monospace, Consolas, monospace',
    zIndex: '1000',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.5)',
  });
  root.dataset.devbar = 'panel';

  const header = el('div', {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '6px',
  });
  header.append(
    el('strong', { color: PALETTE.gold_3 }, 'Barra de desarrollo'),
    el(
      'span',
      { color: PALETTE.grey_2, flex: '1' },
      'º abre y cierra · Tab completa · ↑↓ historial',
    ),
  );
  const close = el('button', BUTTON_STYLE, '×');
  close.title = 'Cerrar (º)';
  header.append(close);

  const input = el('input', {
    width: '100%',
    boxSizing: 'border-box',
    background: PALETTE.night_1,
    color: PALETTE.cream,
    border: `1px solid ${PALETTE.gold_1}`,
    borderRadius: '3px',
    padding: '4px 6px',
    font: 'inherit',
    outline: 'none',
  });
  input.placeholder = 'dinero +1M · fichas 500 · nivel 30 · mesas · ayuda…';
  input.spellcheck = false;
  input.autocomplete = 'off';
  input.dataset.devbar = 'input';

  const hint = el('div', { color: PALETTE.grey_2, minHeight: '18px' });
  const log = el('div', { margin: '4px 0 6px', color: PALETTE.gold_4 });
  log.dataset.devbar = 'log';

  const buttons = el('div', { display: 'grid', gap: '4px' });
  // reset y save ya están como Reiniciar (que pide confirmación) y Guardar.
  const used = new Set<string>(['reset', 'save']);
  const row = (title: string, items: readonly [string, string][]): void => {
    const line = el('div', { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px' });
    line.append(el('span', { color: PALETTE.grey_2, width: '62px' }, title));
    for (const [label, command] of items) {
      used.add(command.toLowerCase());
      const b = el('button', BUTTON_STYLE, label);
      b.title = command;
      b.addEventListener('click', () => run(command));
      line.append(b);
    }
    buttons.append(line);
  };
  for (const group of GROUPS) row(group.title, group.buttons);

  // Las demás acciones (demos de cada mesa, partidas preparadas…), con su nombre tal cual. Se leen al
  // abrir: así aparecen solas las que agregue cada mesa nueva.
  const demos = el('div', { display: 'flex', flexWrap: 'wrap', gap: '4px' });
  const fillDemos = (): void => {
    demos.replaceChildren(el('span', { color: PALETTE.grey_2, width: '62px' }, 'Acciones'));
    const names = Object.keys(api.actions())
      .filter((name) => !used.has(name.toLowerCase()))
      .sort((a, b) => a.localeCompare(b));
    for (const name of names) {
      const b = el('button', { ...BUTTON_STYLE, color: PALETTE.pastel_mint }, name);
      b.addEventListener('click', () => run(name));
      demos.append(b);
    }
  };
  buttons.append(demos);

  root.append(header, input, hint, log, buttons);

  const tab = el(
    'button',
    {
      ...BUTTON_STYLE,
      position: 'fixed',
      left: '6px',
      bottom: '6px',
      zIndex: '1000',
      opacity: '0.55',
      padding: '1px 6px',
      fontSize: '11px',
    },
    'DEV º',
  );
  tab.title = 'Barra de desarrollo (º)';
  tab.dataset.devbar = 'tab';

  const say = (text: string): void => {
    if (!text) return;
    const lines = [text, ...[...log.children].map((c) => c.textContent ?? '')].slice(0, MAX_LOG);
    log.replaceChildren(...lines.map((l, i) => el('div', { opacity: i === 0 ? '1' : '0.55' }, l)));
  };

  function run(line: string): void {
    const text = line.trim();
    if (!text) return;
    history = [...history.filter((h) => h !== text), text].slice(-MAX_HISTORY);
    cursor = history.length;
    store({ open: isOpen(), history });
    try {
      say(runLine(text, commands, api));
    } catch (err) {
      say(`Error: ${err instanceof Error ? err.message : String(err)}`);
      console.warn(err);
    }
  }

  const names = (): string[] => [...commands.map((c) => c.name), ...Object.keys(api.actions())];

  const showHint = (): void => {
    const word = input.value.trim();
    if (!word || word.includes(' ')) {
      const command = commands.find((c) => c.name === word.split(/\s+/)[0]?.toLowerCase());
      hint.textContent = command ? `${command.usage} — ${command.help}` : '';
      return;
    }
    const found = complete(word, names());
    hint.textContent = found.length ? found.slice(0, 12).join('  ') : 'Nada empieza así';
  };

  input.addEventListener('input', showHint);
  input.addEventListener('keydown', (e) => {
    // Las teclas escritas acá no le llegan al juego (Esc no cierra la mesa, etc.).
    e.stopPropagation();
    if (e.code === 'Backquote') return;
    if (e.key === 'Enter') {
      run(input.value);
      input.value = '';
      showHint();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const found = complete(input.value, names());
      const first = found[0];
      if (found.length === 1 && first) input.value = `${first} `;
      showHint();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      cursor = Math.max(0, Math.min(history.length, cursor + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[cursor] ?? '';
      showHint();
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  });
  input.addEventListener('keyup', (e) => e.stopPropagation());

  function isOpen(): boolean {
    return root.isConnected;
  }

  function setOpen(open: boolean): void {
    if (open === isOpen()) return;
    if (open) {
      fillDemos();
      document.body.append(root);
      tab.remove();
      input.focus();
    } else {
      root.remove();
      document.body.append(tab);
      input.blur();
    }
    store({ open, history });
  }

  close.addEventListener('click', () => setOpen(false));
  tab.addEventListener('click', () => setOpen(true));
  // La tecla º abre y cierra, también con el cursor en el campo (y no escribe la º).
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.code !== 'Backquote' || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(!isOpen());
    },
    true,
  );

  const start = (): void => {
    document.body.append(tab);
    if (saved.open) setOpen(true);
  };
  if (document.body) start();
  else window.addEventListener('DOMContentLoaded', start, { once: true });
}
