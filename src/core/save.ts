/**
 * Guardado (regla de arquitectura #7: el guardado nunca debe perderse).
 *
 * - Formato: JSON con `game`, `version`, `savedAt` y el estado (el dinero `Decimal` va como texto).
 * - `version` + migraciones: un guardado viejo se convierte paso a paso a la versión actual.
 * - Al guardar, el guardado anterior (si es válido) pasa a ser el respaldo.
 * - Al cargar, si el principal está corrupto se usa el respaldo y se avisa; el texto corrupto se
 *   conserva aparte para poder recuperarlo a mano.
 * - Exportar/importar: el mismo JSON en base64, para copiar y pegar como texto.
 */
import Decimal from 'break_eternity.js';
import { getAbility } from '../data/abilities.ts';
import { getAchievement } from '../data/achievements.ts';
import { catsOfRarity, getCat } from '../data/cats/index.ts';
import { getRarity, isRarityId } from '../data/rarities.ts';
import { WHEEL_SLICES } from '../data/events.ts';
import {
  DICE_MAX_DOUBLES,
  SCRATCH_CELLS,
  SLOTS_REELS,
  BLACKJACK_RULES,
  TABLES,
  isCasinoSymbol,
  isTableId,
  type RouletteBet,
  type TableId,
} from '../data/minigames.ts';
import { NOTES } from '../data/debt.ts';
import { isLessonId, type LessonId } from '../data/tutorial.ts';
import { getUpgrade } from '../data/upgrades.ts';
import { isVariantId } from '../data/variants.ts';
import { getVip } from '../data/vip.ts';
import { FAT_EGG_EVERY } from './economy.ts';
import { handTotal, isCard } from './minigames/blackjack.ts';
import { DIE_FACES, throwOutcome, type DicePair } from './minigames/dice.ts';
import { copyRouletteBet, isRouletteBet, ROULETTE_MAX } from './minigames/roulette.ts';
import {
  DEFAULT_VOLUME,
  LANGS,
  createInitialState,
  type AbilityState,
  type BlackjackHand,
  type Buff,
  type CatdexEntry,
  type Debt,
  type DiceGame,
  type Egg,
  type GameState,
  type Lang,
  type Notation,
  type RouletteSpin,
  type RouletteWager,
  type ScratchCard,
  type SlotsSpin,
  type TableState,
  type Volume,
} from './state.ts';

export const SAVE_VERSION = 19;
/** Lo que costaba el Rasca y Gana antes de ser un regalo (v14 lo devuelve). */
const OLD_SCRATCH_PRICE = 60;
export const SAVE_GAME_ID = 'gamble-cats';

export const SAVE_KEY = 'gamble-cats/save';
export const BACKUP_KEY = 'gamble-cats/save-backup';
/** Último guardado que no se pudo leer (no se borra nunca solo: se puede recuperar a mano). */
export const CORRUPT_KEY = 'gamble-cats/save-corrupt';

type Json = Record<string, unknown>;

/** Convierte el estado de la versión `n` (la clave) a la versión `n + 1`. */
export type Migration = (state: Json) => Json;

/** Si una partida de antes ya se empezó a jugar, y si ya renació. */
function progressOf(s: Json): { started: boolean; reborn: boolean } {
  const stats = isObject(s.stats) ? s.stats : {};
  const count = (key: string): number => (typeof stats[key] === 'number' ? stats[key] : 0);
  const reborn = count('rebirths') > 0;
  return { reborn, started: reborn || count('momClicks') > 0 || count('eggsDropped') > 0 };
}

/** Lo que una partida de antes del tutorial ya sabe hacer (migración a v16). */
function lessonsAlreadyKnown(s: Json): LessonId[] {
  const has = (group: unknown): boolean => isObject(group) && Object.keys(group).length > 0;
  const { started, reborn } = progressOf(s);
  const known: LessonId[] = [];
  if (started) known.push('mom', 'egg', 'upgrade');
  if (reborn || has(s.abilities)) known.push('abilities');
  // Quien ya renació pasó por el Árbol Cósmico y recibió el Rasca y Gana.
  if (reborn) known.push('rebirth', 'tree', 'lounge');
  return known;
}

/**
 * Migraciones registradas. Cuando cambie la forma del estado: subir SAVE_VERSION y añadir aquí
 * `[versiónVieja]: (s) => ({ ...s, campoNuevo: valorPorDefecto })`, con su test.
 */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  // v2 (Hito 3): ajustes de "Reducir efectos" y volumen.
  1: (s) => ({
    ...s,
    settings: {
      ...(isObject(s.settings) ? s.settings : {}),
      reduceEffects: false,
      volume: { ...DEFAULT_VOLUME },
    },
  }),
  // v3 (Hito 5): mejoras, habilidades, buffs, "Todo al Rojo" y estadísticas de crítico y combo.
  2: (s) => ({
    ...s,
    upgrades: {},
    abilities: {},
    buffs: [],
    nextEggMinRarity: null,
    stats: { ...(isObject(s.stats) ? s.stats : {}), crits: 0, maxCombo: 0 },
  }),
  // v4 (Hito 6): logros y giros gratis de la Rueda.
  3: (s) => ({ ...s, achievements: [], freeSpins: 0, wheelResult: null }),
  // v5 (Hito 7): fichas, Árbol Cósmico y estadísticas de renacer.
  4: (s) => ({
    ...s,
    chips: 0,
    vip: {},
    stats: { ...(isObject(s.stats) ? s.stats : {}), rebirths: 0, chipsEarned: 0 },
  }),
  // v6 (Hito 8): mesas del casino (esperas, jugadas gratis, tarjeta en curso) e ingreso medido.
  5: (s) => ({ ...s, incomePerMin: '0', tables: {}, freePlays: {}, scratch: null }),
  // v7 (Hito 8): Tragamonedas (tirada en curso y jackpots).
  6: (s) => ({
    ...s,
    slots: null,
    stats: { ...(isObject(s.stats) ? s.stats : {}), jackpots: 0 },
  }),
  // v8 (Hito 8): Dados (partida sin terminar y la mejor racha de dobles).
  7: (s) => ({
    ...s,
    dice: null,
    stats: { ...(isObject(s.stats) ? s.stats : {}), diceDoubles: 0 },
  }),
  // v9 (Hito 8): Ruleta (tirada sin cobrar y los números acertados).
  8: (s) => ({
    ...s,
    roulette: null,
    stats: { ...(isObject(s.stats) ? s.stats : {}), rouletteNumbers: 0 },
  }),
  // v10 (Hito 8): la Ruleta acepta varias fichas. Una tirada sin cobrar de antes pasa a ser una pila
  // sola (la pagada) o la ficha de la casa (si era la jugada gratis).
  9: (s) => {
    const spin = s.roulette;
    if (!isObject(spin)) return { ...s, roulette: null };
    const wager = { bet: spin.bet, stake: spin.stake };
    const { number, payout } = spin;
    const free = spin.free === true;
    return {
      ...s,
      roulette: { wagers: free ? [] : [wager], gift: free ? wager : null, number, payout },
    };
  },
  // v11 (Hito 8): Blackjack (mano sin cobrar y los naturales).
  10: (s) => ({
    ...s,
    blackjack: null,
    stats: { ...(isObject(s.stats) ? s.stats : {}), blackjackNaturals: 0 },
  }),
  // v12 (ritmo): cada huevo guarda el multiplicador de los buffs que había cuando cayó.
  11: (s) => ({
    ...s,
    eggs: Array.isArray(s.eggs)
      ? s.eggs.map((e: unknown) => (isObject(e) ? { ...e, moneyMult: 1 } : e))
      : s.eggs,
  }),
  // v13 (Huevo gordo): cuántos huevos de la barra van desde el último; los del piso son normales.
  12: (s) => ({
    ...s,
    fatProgress: 0,
    eggs: Array.isArray(s.eggs)
      ? s.eggs.map((e: unknown) => (isObject(e) ? { ...e, fat: false } : e))
      : s.eggs,
  }),
  // v14 (Sala VIP con el primer renacer): quien ya renació recibe el Rasca y Gana y su jugada gratis;
  // si lo había comprado, vuelven sus fichas.
  13: (s) => {
    const rebirths = isObject(s.stats) ? s.stats.rebirths : 0;
    if (typeof rebirths !== 'number' || rebirths < 1) return s;
    const vip = isObject(s.vip) ? s.vip : {};
    const freePlays = isObject(s.freePlays) ? s.freePlays : {};
    const plays = typeof freePlays.scratch === 'number' ? freePlays.scratch : 0;
    const paid = typeof vip.scratch_table === 'number' && vip.scratch_table > 0;
    return {
      ...s,
      vip: { ...vip, scratch_table: 1 },
      freePlays: { ...freePlays, scratch: plays + 1 },
      chips: paid && typeof s.chips === 'number' ? s.chips + OLD_SCRATCH_PRICE : s.chips,
    };
  },
  // v15 (Hito 9): tiempo jugado. Lo de antes no se midió: empieza en 0.
  14: (s) => ({ ...s, stats: { ...(isObject(s.stats) ? s.stats : {}), playedMs: 0 } }),
  // v16 (Hito 9): el tutorial del Crupier. Una partida ya empezada no ve el del inicio, ni las
  // visitas de lo que ya descubrió.
  15: (s) => ({ ...s, lessons: lessonsAlreadyKnown(s) }),
  // v17 (Hito 9): la deuda con el Barón. Las partidas de antes la empiezan entera.
  16: (s) => ({ ...s, debt: { notes: 0, paid: '0' } }),
  // v18 (Hito 9): la intro. A una partida ya empezada no se la interrumpe: la puede ver desde Ajustes.
  17: (s) => ({ ...s, introSeen: progressOf(s).started }),
  // v19 (Hito 9): el final. Nadie lo vio todavía, tampoco quien ya pagó toda la deuda.
  18: (s) => ({ ...s, endingSeen: false }),
};

export type SaveErrorCode =
  'notJson' | 'notOurs' | 'futureVersion' | 'noMigration' | 'invalid' | 'badCode';

export class SaveError extends Error {
  readonly code: SaveErrorCode;
  constructor(code: SaveErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'SaveError';
  }
}

// ---- Serializar ------------------------------------------------------------------------------

function stateToJson(state: GameState): Json {
  return {
    ...state,
    money: state.money.toString(),
    eggs: state.eggs.map((e) => ({ ...e })),
    buffs: state.buffs.map((b) => ({ ...b })),
    incomePerMin: state.incomePerMin.toString(),
    debt: { notes: state.debt.notes, paid: state.debt.paid.toString() },
    scratch: state.scratch && {
      ...state.scratch,
      stake: state.scratch.stake.toString(),
      payout: state.scratch.payout.toString(),
    },
    slots: state.slots && {
      ...state.slots,
      stake: state.slots.stake.toString(),
      payout: state.slots.payout.toString(),
    },
    dice: state.dice && {
      ...state.dice,
      stake: state.dice.stake.toString(),
      payout: state.dice.payout.toString(),
    },
    roulette: state.roulette && {
      wagers: state.roulette.wagers.map(wagerJson),
      gift: state.roulette.gift && wagerJson(state.roulette.gift),
      number: state.roulette.number,
      payout: state.roulette.payout.toString(),
    },
    blackjack: state.blackjack && {
      ...state.blackjack,
      player: [...state.blackjack.player],
      dealer: [...state.blackjack.dealer],
      stake: state.blackjack.stake.toString(),
      payout: state.blackjack.payout.toString(),
    },
    stats: { ...state.stats, moneyEarned: state.stats.moneyEarned.toString() },
  };
}

export function serializeState(state: GameState, now: number): string {
  return JSON.stringify({
    game: SAVE_GAME_ID,
    version: SAVE_VERSION,
    savedAt: now,
    state: stateToJson(state),
  });
}

// ---- Migrar ----------------------------------------------------------------------------------

export function migrate(
  state: Json,
  fromVersion: number,
  toVersion: number = SAVE_VERSION,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
): Json {
  let s = state;
  for (let v = fromVersion; v < toVersion; v++) {
    const step = migrations[v];
    if (!step) throw new SaveError('noMigration', `Falta la migración ${v} → ${v + 1}`);
    s = step(s);
  }
  return s;
}

// ---- Validar ---------------------------------------------------------------------------------

function fail(path: string, why: string): never {
  throw new SaveError('invalid', `Guardado inválido en "${path}": ${why}`);
}

function isObject(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function obj(v: unknown, path: string): Json {
  if (!isObject(v)) fail(path, 'no es un objeto');
  return v;
}

function int(v: unknown, path: string, min = 0): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min)
    fail(path, `entero ≥ ${min} esperado`);
  return v;
}

function num(v: unknown, path: string, min = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min)
    fail(path, `número ≥ ${min} esperado`);
  return v;
}

function bool(v: unknown, path: string): boolean {
  if (typeof v !== 'boolean') fail(path, 'booleano esperado');
  return v;
}

/**
 * Formas en que break_eternity escribe un número: `123`, `1.5e300`, `ee20`, `(e^5)1.2`.
 * Se valida antes de convertir porque `new Decimal('hola')` no falla: devuelve 0.
 */
const DECIMAL_TEXT = /^-?(\(e\^\d+\))?e*\d+(\.\d+)?(e[+-]?\d+(\.\d+)?)?$/;

function money(v: unknown, path: string): Decimal {
  const valid = typeof v === 'number' || (typeof v === 'string' && DECIMAL_TEXT.test(v));
  if (!valid) fail(path, `cantidad inválida (${String(v)})`);
  const d = new Decimal(v);
  if (d.isNan() || !d.isFinite() || d.sign < 0) fail(path, `cantidad inválida (${String(v)})`);
  return d;
}

/**
 * Los ajustes se leen con tolerancia: un volumen raro vuelve a su valor por defecto en vez de
 * invalidar toda la partida (perder el progreso por un ajuste sería absurdo).
 */
function parseVolume(v: unknown): Volume {
  const raw = isObject(v) ? v : {};
  const level = (x: unknown, fallback: number): number =>
    typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : fallback;
  return {
    master: level(raw.master, DEFAULT_VOLUME.master),
    sfx: level(raw.sfx, DEFAULT_VOLUME.sfx),
    music: level(raw.music, DEFAULT_VOLUME.music),
  };
}

function parseEgg(v: unknown, path: string): Egg | null {
  const e = obj(v, path);
  // Una rareza o variante desconocida invalida solo ese huevo, no toda la partida.
  if (!isRarityId(e.rarity) || !isVariantId(e.variant)) return null;
  const taps = getRarity(e.rarity).taps;
  let catId = typeof e.catId === 'string' ? e.catId : '';
  // Si el gato ya no existe (se quitó del juego), el huevo trae otro de la misma rareza.
  if (getCat(catId)?.rarity !== e.rarity) catId = catsOfRarity(e.rarity)[0]?.id ?? '';
  if (!catId) return null;
  const mult = e.moneyMult;
  return {
    id: int(e.id, `${path}.id`, 1),
    rarity: e.rarity,
    variant: e.variant,
    catId,
    tapsLeft: Math.min(taps, int(e.tapsLeft, `${path}.tapsLeft`, 1)),
    // Uno raro no invalida nada: el huevo vale lo normal.
    moneyMult: typeof mult === 'number' && Number.isFinite(mult) && mult >= 1 ? mult : 1,
    fat: e.fat === true,
  };
}

/** Niveles de mejoras: las que ya no existen se ignoran; un nivel de más se recorta al máximo. */
function parseUpgrades(v: unknown): Record<string, number> {
  const levels: Record<string, number> = {};
  for (const [id, level] of Object.entries(obj(v, 'state.upgrades'))) {
    const def = getUpgrade(id);
    const n = int(level, `state.upgrades.${id}`);
    if (def && n > 0) levels[id] = Math.min(n, def.maxLevel);
  }
  return levels;
}

function parseAbilities(v: unknown): Record<string, AbilityState> {
  const abilities: Record<string, AbilityState> = {};
  for (const [id, entry] of Object.entries(obj(v, 'state.abilities'))) {
    const def = getAbility(id);
    if (!def) continue;
    const cooldown = num(
      obj(entry, `state.abilities.${id}`).cooldownMs,
      `state.abilities.${id}.cooldownMs`,
    );
    abilities[id] = { cooldownMs: Math.min(cooldown, def.cooldownMs) };
  }
  return abilities;
}

/** Buffs activos, con tolerancia: uno raro se descarta (perder 30 s de Hora Feliz no es grave). */
function parseBuffs(v: unknown): Buff[] {
  if (!Array.isArray(v)) fail('state.buffs', 'lista esperada');
  const buffs: Buff[] = [];
  for (const b of v) {
    if (!isObject(b)) continue;
    const { source, stat, mult, msLeft, durationMs } = b;
    const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
    if (typeof source !== 'string' || (stat !== 'money' && stat !== 'clickPower')) continue;
    if (!finite(mult) || mult <= 0 || !finite(msLeft) || !finite(durationMs)) continue;
    if (msLeft <= 0 || durationMs <= 0) continue;
    buffs.push({ source, stat, mult, msLeft: Math.min(msLeft, durationMs), durationMs });
  }
  return buffs;
}

/** Logros: los que ya no existen y los repetidos se ignoran (nunca invalidan la partida). */
function parseAchievements(v: unknown): string[] {
  if (!Array.isArray(v)) fail('state.achievements', 'lista esperada');
  const ids = v.filter((id): id is string => typeof id === 'string' && !!getAchievement(id));
  return [...new Set(ids)];
}

/** Lecciones: las que ya no existen y las repetidas se ignoran, como los logros. */
function parseLessons(v: unknown): LessonId[] {
  if (!Array.isArray(v)) fail('state.lessons', 'lista esperada');
  return [...new Set(v.filter(isLessonId))];
}

/** Lo pagado de la deuda. Si los montos cambiaron, un abono de más se recorta a lo que falta. */
function parseDebt(v: unknown): Debt {
  const debt = obj(v, 'state.debt');
  const paid = money(debt.paid, 'state.debt.paid');
  const notes = Math.min(int(debt.notes, 'state.debt.notes'), NOTES.length);
  const amount = NOTES[notes]?.amount;
  if (amount === undefined) return { notes, paid: new Decimal(0) };
  // Nunca lo da por terminado al cargar: ese momento trae su premio y su escena.
  return { notes, paid: paid.min(new Decimal(amount).sub(1)) };
}

/** Niveles VIP: las mejoras que ya no existen se ignoran; un nivel de más se recorta al máximo. */
function parseVip(v: unknown): Record<string, number> {
  const levels: Record<string, number> = {};
  for (const [id, level] of Object.entries(obj(v, 'state.vip'))) {
    const def = getVip(id);
    const n = int(level, `state.vip.${id}`);
    if (def && n > 0) levels[id] = Math.min(n, def.maxLevel);
  }
  return levels;
}

/** Casilla de la Rueda sin cobrar: una que no existe se descarta (se vuelve a tirar). */
function parseWheelResult(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < WHEEL_SLICES.length
    ? v
    : null;
}

/** Esperas de las mesas, con tolerancia: una rara se descarta (la mesa queda lista). */
function parseTables(v: unknown): Partial<Record<TableId, TableState>> {
  const tables: Partial<Record<TableId, TableState>> = {};
  if (!isObject(v)) return tables;
  for (const { id } of TABLES) {
    const entry = v[id];
    if (!isObject(entry)) continue;
    const { cooldownMs, totalMs } = entry;
    const valid = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
    if (!valid(cooldownMs) || !valid(totalMs) || cooldownMs < 0 || totalMs <= 0) continue;
    tables[id] = { cooldownMs: Math.min(cooldownMs, totalMs), totalMs };
  }
  return tables;
}

function parseFreePlays(v: unknown): Partial<Record<TableId, number>> {
  const plays: Partial<Record<TableId, number>> = {};
  for (const [id, count] of Object.entries(obj(v, 'state.freePlays'))) {
    const n = int(count, `state.freePlays.${id}`);
    if (isTableId(id) && n > 0) plays[id] = n;
  }
  return plays;
}

/** Tarjeta de Rasca y Gana sin cobrar: una con símbolos que ya no existen se descarta. */
function parseScratch(v: unknown): ScratchCard | null {
  if (v === null || v === undefined) return null;
  const card = obj(v, 'state.scratch');
  const cells = Array.isArray(card.cells) ? card.cells.filter(isCasinoSymbol) : [];
  if (cells.length !== SCRATCH_CELLS) return null;
  return {
    stake: money(card.stake, 'state.scratch.stake'),
    free: card.free === true,
    cells,
    payout: money(card.payout, 'state.scratch.payout'),
  };
}

/** Tirada de la Tragamonedas sin cobrar: una con paradas que no existen se descarta. */
function parseSlots(v: unknown): SlotsSpin | null {
  if (v === null || v === undefined) return null;
  const spin = obj(v, 'state.slots');
  const stops = Array.isArray(spin.stops) ? (spin.stops as unknown[]) : [];
  const valid = SLOTS_REELS.every((strip, i) => {
    const stop = stops[i];
    return Number.isInteger(stop) && (stop as number) >= 0 && (stop as number) < strip.length;
  });
  if (!valid || stops.length !== SLOTS_REELS.length) return null;
  return {
    stake: money(spin.stake, 'state.slots.stake'),
    free: spin.free === true,
    stops: stops as number[],
    payout: money(spin.payout, 'state.slots.payout'),
  };
}

/** Un par de dados de verdad: dos enteros de 1 a 6. */
function parseDicePair(v: unknown): DicePair | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const ok = v.every(
    (n) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= DIE_FACES,
  );
  return ok ? [v[0] as number, v[1] as number] : null;
}

/** Partida de Dados sin terminar: una con tiradas imposibles se descarta. */
function parseDice(v: unknown): DiceGame | null {
  if (v === null || v === undefined) return null;
  const game = obj(v, 'state.dice');
  const doubles = int(game.doubles, 'state.dice.doubles');
  const throws = (Array.isArray(game.throws) ? (game.throws as unknown[]) : []).map((t) => {
    const house = isObject(t) ? parseDicePair(t.house) : null;
    const you = isObject(t) ? parseDicePair(t.you) : null;
    return house && you ? { house, you } : null;
  });
  const valid = throws.filter((t) => t !== null);
  // Como las arma rollDice: empates y, al final, la que decide.
  const played = valid.map((t) => throwOutcome(t, doubles) !== 'tie');
  const complete = valid.length === throws.length && played.indexOf(true) === throws.length - 1;
  if (doubles > DICE_MAX_DOUBLES || throws.length === 0 || !complete) return null;
  return {
    stake: money(game.stake, 'state.dice.stake'),
    free: game.free === true,
    doubles,
    throws: valid,
    payout: money(game.payout, 'state.dice.payout'),
  };
}

/** Las cartas guardadas, o `null` si alguna no existe. */
function parseCards(v: unknown): number[] | null {
  if (!Array.isArray(v) || !v.every(isCard)) return null;
  return [...(v as number[])];
}

/**
 * Mano de Blackjack sin cobrar: una imposible se descarta (es un guardado tocado a mano: ninguno del
 * juego queda así). Doblando hay exactamente una carta más; si sigue, no te pasaste ni llegaste a 21.
 */
function parseBlackjack(v: unknown): BlackjackHand | null {
  if (v === null || v === undefined) return null;
  const hand = obj(v, 'state.blackjack');
  const player = parseCards(hand.player);
  const dealer = parseCards(hand.dealer);
  if (!player || !dealer || player.length < 2 || dealer.length < 2) return null;
  const doubled = hand.doubled === true;
  const done = hand.done === true;
  if (doubled && player.length !== 3) return null;
  if (
    !done &&
    (doubled || dealer.length !== 2 || handTotal(player).total >= BLACKJACK_RULES.target)
  ) {
    return null;
  }
  return {
    stake: money(hand.stake, 'state.blackjack.stake'),
    free: hand.free === true,
    doubled,
    player,
    dealer,
    done,
    payout: money(hand.payout, 'state.blackjack.payout'),
  };
}

function wagerJson(w: RouletteWager): { bet: RouletteBet; stake: string } {
  return { bet: copyRouletteBet(w.bet), stake: w.stake.toString() };
}

/** Una pila de fichas guardada (`null` si apunta a una apuesta que no existe). */
function parseWager(v: unknown, path: string): RouletteWager | null {
  const w = obj(v, path);
  if (!isRouletteBet(w.bet)) return null;
  return { bet: copyRouletteBet(w.bet), stake: money(w.stake, `${path}.stake`) };
}

/**
 * Tirada de la Ruleta sin cobrar: una con un número o una apuesta que no existen se descarta (es un
 * guardado tocado a mano: ninguno del juego queda así).
 */
function parseRoulette(v: unknown): RouletteSpin | null {
  if (v === null || v === undefined) return null;
  const spin = obj(v, 'state.roulette');
  const n = spin.number;
  if (!Number.isInteger(n) || (n as number) < 0 || (n as number) > ROULETTE_MAX) return null;
  if (!Array.isArray(spin.wagers)) return null;
  const wagers = spin.wagers.map((w, i) => parseWager(w, `state.roulette.wagers[${i}]`));
  const gift =
    spin.gift === null || spin.gift === undefined
      ? null
      : parseWager(spin.gift, 'state.roulette.gift');
  if (wagers.some((w) => w === null) || (spin.gift && !gift)) return null;
  const paid = wagers.filter((w): w is RouletteWager => w !== null);
  if (paid.length === 0 && !gift) return null;
  return {
    wagers: paid,
    gift,
    number: n as number,
    payout: money(spin.payout, 'state.roulette.payout'),
  };
}

/** Valida un estado leído de JSON (ya migrado a la versión actual) y lo convierte en GameState. */
export function parseState(raw: unknown): GameState {
  const s = obj(raw, 'state');

  const eggsRaw = s.eggs;
  if (!Array.isArray(eggsRaw)) fail('state.eggs', 'lista esperada');
  const eggs = eggsRaw
    .map((e, i) => parseEgg(e, `state.eggs[${i}]`))
    .filter((e): e is Egg => e !== null);
  const maxEggId = eggs.reduce((m, e) => Math.max(m, e.id), 0);

  const cats: Record<string, number> = {};
  for (const [id, count] of Object.entries(obj(s.cats, 'state.cats'))) {
    const n = int(count, `state.cats.${id}`);
    if (getCat(id) && n > 0) cats[id] = n;
  }

  const catdex: Record<string, CatdexEntry> = {};
  for (const [id, entry] of Object.entries(obj(s.catdex, 'state.catdex'))) {
    const e = obj(entry, `state.catdex.${id}`);
    if (!getCat(id)) continue;
    catdex[id] = {
      seenGolden: bool(e.seenGolden, `state.catdex.${id}.seenGolden`),
      seenHolo: bool(e.seenHolo, `state.catdex.${id}.seenHolo`),
    };
  }

  const stats = obj(s.stats, 'state.stats');
  const settings = obj(s.settings, 'state.settings');
  const lang: Lang = LANGS.includes(settings.lang as Lang) ? (settings.lang as Lang) : 'es';
  const notation: Notation = settings.notation === 'scientific' ? 'scientific' : 'short';

  return {
    money: money(s.money, 'state.money'),
    barProgress: num(s.barProgress, 'state.barProgress'),
    fatProgress: Math.min(FAT_EGG_EVERY - 1, int(s.fatProgress, 'state.fatProgress')),
    eggs,
    nextEggId: Math.max(int(s.nextEggId, 'state.nextEggId', 1), maxEggId + 1),
    momLevel: int(s.momLevel, 'state.momLevel'),
    momXp: num(s.momXp, 'state.momXp'),
    cats,
    catdex,
    upgrades: parseUpgrades(s.upgrades),
    abilities: parseAbilities(s.abilities),
    buffs: parseBuffs(s.buffs),
    nextEggMinRarity: isRarityId(s.nextEggMinRarity) ? s.nextEggMinRarity : null,
    achievements: parseAchievements(s.achievements),
    lessons: parseLessons(s.lessons),
    introSeen: bool(s.introSeen, 'state.introSeen'),
    endingSeen: bool(s.endingSeen, 'state.endingSeen'),
    debt: parseDebt(s.debt),
    freeSpins: int(s.freeSpins, 'state.freeSpins'),
    wheelResult: parseWheelResult(s.wheelResult),
    incomePerMin: money(s.incomePerMin, 'state.incomePerMin'),
    tables: parseTables(s.tables),
    freePlays: parseFreePlays(s.freePlays),
    scratch: parseScratch(s.scratch),
    slots: parseSlots(s.slots),
    dice: parseDice(s.dice),
    roulette: parseRoulette(s.roulette),
    blackjack: parseBlackjack(s.blackjack),
    chips: int(s.chips, 'state.chips'),
    vip: parseVip(s.vip),
    stats: {
      momClicks: int(stats.momClicks, 'state.stats.momClicks'),
      crits: int(stats.crits, 'state.stats.crits'),
      maxCombo: int(stats.maxCombo, 'state.stats.maxCombo'),
      eggsDropped: int(stats.eggsDropped, 'state.stats.eggsDropped'),
      eggsOpened: int(stats.eggsOpened, 'state.stats.eggsOpened'),
      moneyEarned: money(stats.moneyEarned, 'state.stats.moneyEarned'),
      rebirths: int(stats.rebirths, 'state.stats.rebirths'),
      chipsEarned: int(stats.chipsEarned, 'state.stats.chipsEarned'),
      jackpots: int(stats.jackpots, 'state.stats.jackpots'),
      diceDoubles: int(stats.diceDoubles, 'state.stats.diceDoubles'),
      rouletteNumbers: int(stats.rouletteNumbers, 'state.stats.rouletteNumbers'),
      blackjackNaturals: int(stats.blackjackNaturals, 'state.stats.blackjackNaturals'),
      playedMs: num(stats.playedMs, 'state.stats.playedMs'),
    },
    settings: {
      lang,
      notation,
      reduceEffects: settings.reduceEffects === true,
      volume: parseVolume(settings.volume),
    },
  };
}

/** Una partida leída, con la fecha en que se guardó (`null` si el texto no la trae). */
export interface SavedGame {
  state: GameState;
  savedAt: number | null;
}

export function deserializeState(
  text: string,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  currentVersion: number = SAVE_VERSION,
): GameState {
  return deserializeSave(text, migrations, currentVersion).state;
}

function deserializeSave(
  text: string,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  currentVersion: number = SAVE_VERSION,
): SavedGame {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new SaveError('notJson', 'El guardado no es JSON válido');
  }
  if (!isObject(file) || file.game !== SAVE_GAME_ID) {
    throw new SaveError('notOurs', 'No es un guardado de Gamble Cats');
  }
  const version = file.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new SaveError('invalid', 'El guardado no tiene versión');
  }
  if (version > currentVersion) {
    throw new SaveError('futureVersion', `Guardado de una versión más nueva (${version})`);
  }
  const { savedAt } = file;
  return {
    state: parseState(migrate(obj(file.state, 'state'), version, currentVersion, migrations)),
    // Una fecha imposible no invalida la partida: se lee como si no la trajera.
    savedAt: typeof savedAt === 'number' && !isNaN(new Date(savedAt).getTime()) ? savedAt : null,
  };
}

// ---- Exportar / importar ---------------------------------------------------------------------

function toBase64(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(code: string): string {
  try {
    const binary = atob(code.replace(/\s+/g, ''));
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new SaveError('badCode', 'El código de guardado no es válido');
  }
}

/** Texto para copiar y pegar (base64 del guardado). */
export function exportSave(state: GameState, now: number): string {
  return toBase64(serializeState(state, now));
}

/** Lee un texto exportado. Lanza SaveError si no es un guardado válido. */
export function importSave(code: string): SavedGame {
  return deserializeSave(fromBase64(code.trim()));
}

/**
 * La partida que queda al cargar una copia: la copia tal cual, con sus ajustes. La excepción es
 * "Reducir efectos": si está encendido aquí, sigue encendido (una copia no puede traer destellos).
 */
export function restoredState(copy: GameState, current: GameState): GameState {
  const reduceEffects = copy.settings.reduceEffects || current.settings.reduceEffects;
  return { ...copy, settings: { ...copy.settings, reduceEffects } };
}

/** Borrar la partida: todo de cero, menos los ajustes (son de quien juega, no de la partida). */
export function erasedState(current: GameState): GameState {
  const { settings } = current;
  return {
    ...createInitialState(settings.lang),
    settings: { ...settings, volume: { ...settings.volume } },
  };
}

// ---- Guardar y cargar en el almacenamiento (localStorage) -------------------------------------

/** Lo mínimo de `localStorage` que se usa (en los tests, un Map). */
export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * El almacenamiento del navegador, o la memoria si no deja ni leer (modo privado, cookies bloqueadas): `blocked`.
 * Si está lleno se usa igual: la partida guardada se puede leer, y al guardar se avisa. En itch.io lo comparten
 * todos los juegos web.
 */
export function openStorage(open: () => SaveStorage): { storage: SaveStorage; blocked: boolean } {
  try {
    const storage = open();
    storage.getItem(SAVE_KEY);
    return { storage, blocked: false };
  } catch {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => void mem.set(key, value),
    };
    return { storage, blocked: true };
  }
}

function isReadable(text: string): boolean {
  try {
    deserializeState(text);
    return true;
  } catch {
    return false;
  }
}

/** Guarda algo que ayuda pero no es la partida: si no hay lugar, el juego sigue igual. */
function trySet(storage: SaveStorage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Lleno: la partida importa más que esto.
  }
}

/**
 * Guarda la partida. El guardado anterior pasa a ser el respaldo (solo si se puede leer). Falla si no hay lugar
 * para la partida; si el que no entra es el respaldo, la guarda igual.
 */
export function writeSave(storage: SaveStorage, state: GameState, now: number): void {
  const previous = storage.getItem(SAVE_KEY);
  if (previous !== null && isReadable(previous)) trySet(storage, BACKUP_KEY, previous);
  storage.setItem(SAVE_KEY, serializeState(state, now));
}

export type LoadSource = 'main' | 'backup' | 'new';
/** `mainCorrupt`: se cargó el respaldo. `allCorrupt`: ni el respaldo sirvió; partida nueva. */
export type LoadProblem = 'mainCorrupt' | 'allCorrupt' | null;

export interface LoadResult {
  state: GameState;
  source: LoadSource;
  problem: LoadProblem;
}

export function readSave(storage: SaveStorage, newState: () => GameState): LoadResult {
  const main = storage.getItem(SAVE_KEY);
  const backup = storage.getItem(BACKUP_KEY);
  if (main !== null) {
    try {
      return { state: deserializeState(main), source: 'main', problem: null };
    } catch {
      trySet(storage, CORRUPT_KEY, main);
    }
  }
  const mainCorrupt = main !== null;
  if (backup !== null) {
    try {
      return {
        state: deserializeState(backup),
        source: 'backup',
        problem: mainCorrupt ? 'mainCorrupt' : null,
      };
    } catch {
      if (!mainCorrupt) trySet(storage, CORRUPT_KEY, backup);
      return { state: newState(), source: 'new', problem: 'allCorrupt' };
    }
  }
  return { state: newState(), source: 'new', problem: mainCorrupt ? 'allCorrupt' : null };
}
