/**
 * La sesión une el core con el navegador: carga la partida guardada, crea el GameCore, mantiene el
 * idioma de i18n sincronizado y guarda solo (cada 15 s, al cambiar de pestaña y al cerrar).
 * Las escenas la piden con `getSession()`.
 */
import Decimal, { type DecimalSource } from 'break_eternity.js';
import { FAT_EGG_EVERY, XP_PER_EGG, momXpToNext } from './core/economy';
import { formatMoney, formatNumber } from './core/format';
import { createGame, type GameCore } from './core/game';
import { randomSeed, createRng } from './core/rng';
import {
  readSave,
  writeSave,
  erasedState,
  exportSave,
  importSave,
  restoredState,
  type LoadProblem,
  type SavedGame,
  type SaveStorage,
} from './core/save';
import {
  createInitialState,
  detectLang,
  type Lang,
  type Notation,
  type Volume,
} from './core/state';
import { CATS } from './data/cats';
import { WHEEL_SLICES } from './data/events';
import { LESSON_IDS } from './data/tutorial';
import { debugActions, provideBuffMs, registerDebugAction } from './debug/snapHooks';
import { diceMult, diceWon, type DiceThrow } from './core/minigames/dice';
import { roulettePayout } from './core/minigames/roulette';
import { blackjackMult, blackjackOutcome } from './core/minigames/blackjack';
import { tablePayout } from './core/minigames/table';
import type { RouletteBet } from './data/minigames';
import { slotsLine, slotsPrize } from './core/minigames/slots';
import {
  abilitiesVisitState,
  debtDemoState,
  endingDemoState,
  debtVisitState,
  rebirthVisitState,
  casinoDemoState,
  diceDemoState,
  rouletteDemoState,
  rouletteReadyState,
  blackjackDemoState,
  blackjackReadyState,
  shopDemoState,
  showcaseState,
  slotsDemoState,
} from './debug/showcase';
import { refreshTexts, setLang } from './i18n';

/** Cada cuánto se guarda solo (regla de arquitectura #7). */
export const AUTOSAVE_MS = 15_000;

export interface Session {
  readonly core: GameCore;
  /** Problema al cargar (para avisar una vez al jugador). */
  readonly loadProblem: LoadProblem;
  /** Guarda ya. `false` si el navegador no dejó guardar. */
  save(): boolean;
  /** Renace (core) y guarda en el acto. Devuelve las fichas ganadas o `null` si no se podía. */
  rebirth(): number | null;
  /** Avisa cuando falla un guardado automático (una vez, hasta que vuelva a funcionar). */
  onSaveFailed(fn: () => void): void;
  changeLang(lang: Lang): void;
  setReduceEffects(on: boolean): void;
  /** Números cortos (1,23M) o científicos (1,23e6). */
  setNotation(notation: Notation): void;
  /** Cambia un volumen (0–1) y guarda. */
  setVolume(kind: keyof Volume, value: number): void;
  /** La partida de ahora como texto, para guardar una copia. */
  exportCode(): string;
  /** Lee el texto de una copia sin cargarla. Lanza SaveError si no sirve. */
  readCode(code: string): SavedGame;
  /** Reemplaza la partida por una copia leída con `readCode`, y guarda. */
  loadCopy(copy: SavedGame): void;
  /** Borra la partida: empieza una nueva con los mismos ajustes, y guarda. */
  erase(): void;
  money(value: DecimalSource): string;
  number(value: DecimalSource): string;
}

/** `localStorage` puede no existir o fallar (modo privado, cookies bloqueadas): entonces, memoria. */
function browserStorage(): SaveStorage {
  try {
    const probe = '__gc_probe__';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
  }
}

/** ¿El sistema pide "reducir movimiento"? Es el valor inicial de "Reducir efectos". */
function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Solo en desarrollo: con `?nointro` en la dirección se abre directo en el casino, sin menú ni intro (para las capturas). */
export function startsInCasino(): boolean {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).has('nointro');
}

function createSession(storage: SaveStorage): Session {
  const newState = (lang: Lang) => ({
    ...createInitialState(lang, prefersReducedMotion()),
    introSeen: startsInCasino(),
  });
  const loaded = readSave(storage, () => newState(detectLang(navigator.languages)));
  loaded.state.introSeen ||= startsInCasino();
  const core = createGame(loaded.state, createRng(randomSeed()), {
    eventRng: createRng(randomSeed()),
  });
  setLang(core.state.settings.lang);

  let failed = false;
  const failListeners: (() => void)[] = [];

  const save = (): boolean => {
    try {
      writeSave(storage, core.state, Date.now());
      failed = false;
      return true;
    } catch (err) {
      console.warn('No se pudo guardar la partida', err);
      if (!failed) for (const fn of failListeners) fn();
      failed = true;
      return false;
    }
  };

  const replace = (state: typeof core.state): void => {
    core.replaceState(state);
    setLang(state.settings.lang);
    save();
  };

  const fmt = () => ({ lang: core.state.settings.lang, notation: core.state.settings.notation });

  // Guardar solo: cada 15 s, al ocultar la pestaña y al cerrar (pagehide sirve también en móvil).
  window.setInterval(save, AUTOSAVE_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save();
  });
  window.addEventListener('pagehide', save);
  window.addEventListener('beforeunload', save);

  // Herramientas de desarrollo (no existen en el build de producción).
  provideBuffMs(() => core.state.buffs.reduce((sum, b) => sum + b.msLeft, 0));
  registerDebugAction('showcase', () => replace(showcaseState(core.state.settings.lang)));
  registerDebugAction('shopDemo', () => replace(shopDemoState(core.state.settings.lang)));
  registerDebugAction('reset', () => replace(newState(core.state.settings.lang)));
  registerDebugAction('save', () => void save());
  // El tutorial: darlo por visto, o partidas donde al Crupier le toca una de sus visitas.
  registerDebugAction('skipGuide', () => {
    core.state.lessons = [...LESSON_IDS];
    core.finishIntro();
    core.replaceState(core.state);
    save();
  });
  const visit = (state: typeof core.state): void => {
    state.settings = core.state.settings;
    replace(state);
  };
  registerDebugAction('abilitiesVisit', () => visit(abilitiesVisitState(core.state.settings.lang)));
  registerDebugAction('rebirthVisit', () => visit(rebirthVisitState(core.state.settings.lang)));
  registerDebugAction('debtVisit', () => visit(debtVisitState(core.state.settings.lang)));
  // La deuda: por la mitad; con dinero justo para el pagaré en curso; o pagarlo ya (y ver al Barón).
  registerDebugAction('debtDemo', () => visit(debtDemoState(core.state.settings.lang)));
  registerDebugAction('endingDemo', () => visit(endingDemoState(core.state.settings.lang)));
  const fundNote = (): void => {
    const { left } = core.debt();
    const delta = left.sub(core.state.money);
    if (delta.lte(0)) return;
    core.state.money = left;
    core.events.emit('money:changed', { money: left, delta });
  };
  registerDebugAction('fundNote', fundNote);
  registerDebugAction('payNote', () => {
    fundNote();
    core.payDebt(1);
  });
  // El próximo huevo que abras sube de nivel a Mamá (para probar la celebración).
  registerDebugAction('almostLevelUp', () => {
    core.state.momXp = momXpToNext(core.state.momLevel) - XP_PER_EGG;
  });
  // Todas las habilidades compradas, listas para usar (en el próximo frame suena su "¡ding!").
  registerDebugAction('readyAbilities', () => {
    for (const a of Object.values(core.state.abilities)) a.cooldownMs = Math.min(a.cooldownMs, 1);
  });
  // Eventos del Hito 6, sin esperar a que salgan solos.
  registerDebugAction('spawnChip', () => core.spawnChip());
  registerDebugAction('summonDealer', () => core.summonDealer());
  registerDebugAction('dealerTable', () => core.summonDealer('scratch'));
  registerDebugAction('freeSpin', () => core.grantFreeSpin());
  // Frenesí y Click Furioso ya mismo (cobrados como si hubieran salido en la Rueda).
  registerDebugAction('eventBuffs', () => {
    for (const id of ['frenzy', 'click_frenzy']) {
      core.state.freeSpins++;
      core.state.wheelResult = WHEEL_SLICES.findIndex((s) => s.id === id);
      core.claimWheel();
    }
  });
  // El próximo huevo de la barra es el gordo, y la barra queda a un click.
  registerDebugAction('fatEgg', () => {
    core.state.fatProgress = FAT_EGG_EVERY - 1;
    core.state.barProgress = Math.max(core.state.barProgress, core.clicksRequired() - 1);
  });
  // Cada click encuentra la barra casi llena: suelta un huevo (sin miles de clicks por huevo).
  registerDebugAction('fillBasket', () => {
    while (!core.isBarBlocked()) {
      core.state.barProgress = Math.max(core.state.barProgress, core.clicksRequired() - 1);
      core.clickMom();
    }
  });

  // Renacer (Hito 7): un inventario que ya da ~170 fichas, y fichas de sobra para el Árbol Cósmico.
  registerDebugAction('readyRebirth', () => {
    const s = core.state;
    const copies: Record<string, number> = { common: 24, uncommon: 17, special: 13, epic: 10 };
    for (const cat of CATS) {
      const n = copies[cat.rarity] ?? 0;
      if (n <= 0) continue;
      s.cats[cat.id] = (s.cats[cat.id] ?? 0) + n;
      s.catdex[cat.id] ??= { seenGolden: false, seenHolo: false };
    }
    core.replaceState(s);
    save();
  });
  // Lo mismo sin rehacer las escenas: el próximo gato que salga avisa que ya se puede renacer.
  registerDebugAction('almostRebirth', () => {
    for (const cat of CATS) {
      if (cat.rarity === 'special' || cat.rarity === 'epic')
        core.state.cats[cat.id] = (core.state.cats[cat.id] ?? 0) + 24;
    }
  });
  // Casino (Hito 8): partida con la mesa comprada y lista, una jugada gratis del Crupier, la mesa
  // esperando, y una tarjeta con premio a medio jugar (la ventana la retoma al abrirse).
  registerDebugAction('casinoDemo', () => replace(casinoDemoState(core.state.settings.lang)));
  registerDebugAction('freePlay', () => {
    core.state.freePlays.scratch = 1;
  });
  registerDebugAction('tableWaiting', () => {
    core.state.tables.scratch = { cooldownMs: 83_000, totalMs: 150_000 };
  });
  // Tragamonedas: con las dos mesas compradas. Las tiradas quedan a medias y la ventana las retoma:
  // tres 7 (con una Mamá), dos campanas que no llegan a tres, y nada.
  registerDebugAction('slotsDemo', () => replace(slotsDemoState(core.state.settings.lang)));
  registerDebugAction('slotsFree', () => {
    core.state.freePlays.slots = 1;
  });
  const riggedSpin = (stops: number[]): void => {
    const { bet } = core.quoteBet(0.5);
    const mult = slotsPrize(slotsLine(stops))?.mult ?? 0;
    core.state.slots = { stake: bet, free: false, stops, payout: bet.mul(mult) };
  };
  registerDebugAction('slotsJackpot', () => riggedSpin([10, 6, 8]));
  registerDebugAction('slotsTension', () => riggedSpin([7, 3, 5]));
  registerDebugAction('slotsLose', () => riggedSpin([2, 3, 6]));
  // Dados: la mesa comprada, la jugada gratis y partidas a medias que la ventana retoma: ganada y
  // sin cobrar (recién ganada, y con 4 dobles), el quinto doble ganado, 7 a 7, y un empate antes de
  // perder el segundo doble.
  registerDebugAction('diceDemo', () => replace(diceDemoState(core.state.settings.lang)));
  registerDebugAction('diceFree', () => {
    core.state.freePlays.dice = 1;
  });
  const riggedDice = (doubles: number, throws: DiceThrow[]): void => {
    const { bet } = core.quoteBet(0.5);
    const mult = diceWon(throws, doubles) ? diceMult(doubles) : 0;
    core.state.dice = { stake: bet, free: false, doubles, throws, payout: bet.mul(mult) };
  };
  registerDebugAction('diceWin', () => riggedDice(0, [{ house: [3, 5], you: [4, 6] }]));
  registerDebugAction('diceHot', () => riggedDice(4, [{ house: [2, 3], you: [4, 2] }]));
  registerDebugAction('diceJackpot', () => riggedDice(5, [{ house: [5, 4], you: [4, 6] }]));
  registerDebugAction('diceLose', () => riggedDice(0, [{ house: [3, 4], you: [2, 5] }]));
  registerDebugAction('diceTie', () =>
    riggedDice(2, [
      { house: [3, 4], you: [1, 6] },
      { house: [6, 5], you: [1, 3] },
    ]),
  );
  // Ruleta: con dos mesas (el cero verde a la venta) o con la Ruleta comprada, la jugada gratis, y
  // tiradas a medias que la ventana retoma, con fichas repartidas: un pleno al 17 (con el rojo y su
  // docena), rojo y una columna que salen con el 32, rojo y la primera docena que pierden con el 15,
  // y una docena, el negro y el 26 que se lleva el 0.
  registerDebugAction('rouletteReady', () => replace(rouletteReadyState(core.state.settings.lang)));
  registerDebugAction('rouletteDemo', () => replace(rouletteDemoState(core.state.settings.lang)));
  registerDebugAction('rouletteFree', () => {
    core.state.freePlays.roulette = 1;
  });
  /** Una tirada a medias: `shares` dice qué parte de media apuesta máxima va a cada casilla. */
  const riggedRoulette = (shares: [RouletteBet, number][], number: number): void => {
    const { bet: half } = core.quoteBet(0.5);
    const wagers = shares.map(([bet, share]) => ({ bet, stake: half.mul(share).floor() }));
    const payout = roulettePayout(wagers, number);
    core.state.roulette = { wagers, gift: null, number, payout };
  };
  const red: RouletteBet = { kind: 'red' };
  registerDebugAction('rouletteNumber', () =>
    riggedRoulette(
      [
        [{ kind: 'number', number: 17 }, 0.1],
        [red, 0.5],
        [{ kind: 'dozen', dozen: 2 }, 0.4],
      ],
      17,
    ),
  );
  registerDebugAction('rouletteWin', () =>
    riggedRoulette(
      [
        [red, 0.6],
        [{ kind: 'column', column: 2 }, 0.4],
      ],
      32,
    ),
  );
  registerDebugAction('rouletteLose', () =>
    riggedRoulette(
      [
        [red, 0.5],
        [{ kind: 'dozen', dozen: 1 }, 0.5],
      ],
      15,
    ),
  );
  registerDebugAction('rouletteZero', () =>
    riggedRoulette(
      [
        [{ kind: 'dozen', dozen: 2 }, 0.5],
        [{ kind: 'black' }, 0.4],
        [{ kind: 'number', number: 26 }, 0.1],
      ],
      0,
    ),
  );
  // Blackjack: el Árbol con la mesa a la venta o ya comprada, la jugada gratis, y manos a medias
  // que la ventana retoma (las cartas: palo × 13 + figura − 1; picas, corazones, diamantes, tréboles).
  registerDebugAction('blackjackReady', () =>
    replace(blackjackReadyState(core.state.settings.lang)),
  );
  registerDebugAction('blackjackDemo', () => replace(blackjackDemoState(core.state.settings.lang)));
  registerDebugAction('blackjackFree', () => {
    core.state.freePlays.blackjack = 1;
  });
  const card = (rank: number, suit: number): number => suit * 13 + rank - 1;
  /** Una mano con la mitad de la apuesta máxima; `done`: ya terminó (falta verla y cobrar). */
  const riggedHand = (player: number[], dealer: number[], done: boolean, doubled = false): void => {
    const { bet } = core.quoteBet(0.5);
    const mult = blackjackMult(blackjackOutcome(player, dealer), doubled);
    const tip = core.vipModifiers().tableTip;
    core.state.blackjack = {
      stake: bet,
      free: false,
      doubled,
      player,
      dealer,
      done,
      payout: done ? tablePayout(bet, mult, tip) : new Decimal(0),
    };
  };
  // As y K contra un 9: Blackjack natural (paga 3 a 2).
  registerDebugAction('blackjackNatural', () =>
    riggedHand([card(1, 0), card(13, 1)], [card(9, 2), card(7, 3)], true),
  );
  // 12 contra un 6 a la vista: lo que más devuelve es plantarse (la casa se pasa el 42%).
  registerDebugAction('blackjackDecide', () =>
    riggedHand([card(7, 1), card(5, 3)], [card(6, 2), card(10, 0)], false),
  );
  // 11 contra un 7: lo que más devuelve es doblar.
  registerDebugAction('blackjackDouble', () =>
    riggedHand([card(6, 0), card(5, 1)], [card(7, 3), card(9, 2)], false),
  );
  // Pediste con 16 y te pasaste.
  registerDebugAction('blackjackBust', () =>
    riggedHand([card(10, 0), card(6, 1), card(9, 3)], [card(10, 2), card(7, 0)], true),
  );
  // Te plantaste con 18; la casa da vuelta un 10, tiene 16, pide (con suspenso) y se pasa.
  registerDebugAction('blackjackHouseBust', () =>
    riggedHand([card(10, 0), card(8, 1)], [card(6, 3), card(10, 2), card(9, 0)], true),
  );
  // 19 a 19: empate.
  registerDebugAction('blackjackPush', () =>
    riggedHand([card(13, 0), card(9, 1)], [card(9, 3), card(12, 2)], true),
  );
  // La casa muestra un As, espía y tiene Blackjack.
  registerDebugAction('blackjackHouseNatural', () =>
    riggedHand([card(10, 1), card(9, 0)], [card(1, 3), card(13, 2)], true),
  );
  registerDebugAction('luckyCard', () => {
    const { bet } = core.quoteBet(0.5);
    core.state.scratch = {
      stake: bet,
      free: false,
      cells: ['seven', 'fish', 'seven', 'mom', 'yarn', 'paw', 'bell', 'seven', 'fish'],
      payout: bet.mul(20),
    };
  });
  registerDebugAction('richChips', () => {
    core.state.chips += 5000;
    core.replaceState(core.state);
    save();
  });

  // La barra de desarrollo (tecla º). Dentro de este if: el build de producción no la trae.
  if (import.meta.env.DEV) {
    void import('./debug/devBar').then(({ mountDevBar }) =>
      mountDevBar({
        get state() {
          return core.state;
        },
        setMoney: (value) => {
          const delta = value.sub(core.state.money);
          core.state.money = value;
          core.events.emit('money:changed', { money: value, delta });
          save();
        },
        edit: (change) => {
          change(core.state);
          core.replaceState(core.state);
          save();
        },
        readyTables: () => core.readyTables(),
        save: () => void save(),
        reset: () => replace(newState(core.state.settings.lang)),
        reload: () => {
          save();
          window.location.reload();
        },
        actions: debugActions,
        money: (value) => formatMoney(value, fmt()),
        confirm: (question) => window.confirm(question),
      }),
    );
  }

  return {
    core,
    loadProblem: loaded.problem,
    save,
    rebirth() {
      const chips = core.rebirth();
      if (chips !== null) save();
      return chips;
    },
    onSaveFailed: (fn) => void failListeners.push(fn),
    changeLang(lang) {
      if (core.state.settings.lang === lang) return;
      core.state.settings.lang = lang;
      setLang(lang);
      save();
    },
    setReduceEffects(on) {
      core.state.settings.reduceEffects = on;
      save();
    },
    setNotation(notation) {
      if (core.state.settings.notation === notation) return;
      core.state.settings.notation = notation;
      refreshTexts();
      save();
    },
    setVolume(kind, value) {
      core.state.settings.volume[kind] = Math.min(1, Math.max(0, value));
      save();
    },
    exportCode: () => exportSave(core.state, Date.now()),
    readCode: (code) => importSave(code),
    loadCopy: (copy) => replace(restoredState(copy.state, core.state)),
    erase: () => replace(erasedState(core.state)),
    money: (value) => formatMoney(value, fmt()),
    number: (value) => formatNumber(value, fmt()),
  };
}

let current: Session | null = null;

/** Crea la sesión (una vez, en main.ts, antes de arrancar Phaser). */
export function initSession(): Session {
  current ??= createSession(browserStorage());
  return current;
}

export function getSession(): Session {
  if (!current) throw new Error('La sesión no se inició (initSession en main.ts)');
  return current;
}
