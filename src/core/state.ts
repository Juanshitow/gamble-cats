/**
 * El estado completo de una partida: todo lo que se guarda. Es un objeto plano (más Decimal para el
 * dinero) que solo modifican las acciones de core/game.ts.
 */
import Decimal from 'break_eternity.js';
import type { BuffStat } from '../data/abilities.ts';
import type { CasinoSymbol, RouletteBet, TableId } from '../data/minigames.ts';
import type { RarityId } from '../data/rarities.ts';
import type { LessonId } from '../data/tutorial.ts';
import type { VariantId } from '../data/variants.ts';
import type { DiceThrow } from './minigames/dice.ts';

export type Lang = 'es' | 'en';
export const LANGS: readonly Lang[] = ['es', 'en'];

export type Notation = 'short' | 'scientific';

/** Un huevo esperando en el piso. Lo que trae adentro se decide al caer (y se guarda). */
export interface Egg {
  id: number;
  rarity: RarityId;
  variant: VariantId;
  catId: string;
  /** Toques que faltan para abrirlo. */
  tapsLeft: number;
  /**
   * Lo que multiplicaban los buffs de dinero (Frenesí, Hora Feliz) cuando cayó: se le queda pegado,
   * se abra cuando se abra. Así conviene clickear durante el buff y no guardar huevos (1 = sin buff).
   */
  moneyMult: number;
  /** Huevo gordo: sale cada FAT_EGG_EVERY huevos de la barra y paga ×FAT_EGG_MULT. */
  fat: boolean;
}

/** Entrada del Catdex: existe si el gato se descubrió alguna vez (sobrevive al renacer). */
export interface CatdexEntry {
  seenGolden: boolean;
  seenHolo: boolean;
}

/** Un efecto temporal activo (Hora Feliz, Frenesí, Click Furioso). */
export interface Buff {
  /** De dónde viene (id de la habilidad o del evento). */
  source: string;
  stat: BuffStat;
  mult: number;
  /** Lo que le queda. El tiempo solo corre con el juego abierto (no hay progreso offline). */
  msLeft: number;
  durationMs: number;
}

/** Una habilidad comprada. */
export interface AbilityState {
  /** Espera que le queda para volver a usarse (0 = lista). */
  cooldownMs: number;
}

/** Una mesa del casino que está esperando después de una jugada. */
export interface TableState {
  /** Lo que le queda de espera (0 = lista). */
  cooldownMs: number;
  /** La espera entera (para dibujar cuánto falta). */
  totalMs: number;
}

/** Una tarjeta de Rasca y Gana ya pagada y sin cobrar: lo que trae se decide al comprarla. */
export interface ScratchCard {
  /** Lo apostado (o lo que puso la casa, si es gratis). */
  stake: Decimal;
  free: boolean;
  cells: CasinoSymbol[];
  /** Lo que paga, con la propina ya sumada (0 si no hay 3 iguales). */
  payout: Decimal;
}

/** Una tirada de la Tragamonedas ya pagada y sin cobrar: dónde frena cada rodillo ya está decidido. */
export interface SlotsSpin {
  /** Lo apostado (o lo que puso la casa, si es gratis). */
  stake: Decimal;
  free: boolean;
  /** La parada de cada rodillo: índice en su tira (SLOTS_REELS). */
  stops: number[];
  /** Lo que paga, con la propina ya sumada (0 si no salió nada). */
  payout: Decimal;
}

/**
 * Una partida de Dados sin terminar: la tirada en curso ya está decidida. Si la ganaste, queda
 * esperando a que cobres o arriesgues.
 */
export interface DiceGame {
  /** Lo apostado (o lo que puso la casa, si es gratis). */
  stake: Decimal;
  free: boolean;
  /** Cuántas veces arriesgaste ya (0 = la primera tirada). */
  doubles: number;
  /** Las tiradas de esta ronda: los empates que se repitieron y la que decide, al final. */
  throws: DiceThrow[];
  /** Lo que pagaría cobrar ahora, con la propina ya sumada (0 si la ronda la ganó la casa). */
  payout: Decimal;
}

/** Una pila de fichas de la Ruleta: a qué y cuánto. */
export interface RouletteWager {
  bet: RouletteBet;
  stake: Decimal;
}

/** Una tirada de la Ruleta ya pagada y sin cobrar: el número ya salió al apostar. */
export interface RouletteSpin {
  /** Las fichas que pagaste, una pila por casilla (puede no haber, si solo jugó la de la casa). */
  wagers: RouletteWager[];
  /** La ficha dorada de la casa (la jugada gratis del Crupier), si se jugó: dónde y cuánto vale. */
  gift: RouletteWager | null;
  /** El número donde cae la bola (0–36). */
  number: number;
  /** Lo que pagan todas las pilas juntas, con la propina ya sumada (0 si no acertó ninguna). */
  payout: Decimal;
}

/**
 * Una mano de Blackjack sin cobrar. Cada carta se decide al repartir o al jugar y se guarda: recargar
 * no deshace nada (las cartas son números de 0 a 51, ver core/minigames/blackjack.ts).
 */
export interface BlackjackHand {
  /** Lo puesto al repartir (o lo que puso la casa, si es gratis). Doblar pone lo mismo otra vez. */
  stake: Decimal;
  free: boolean;
  doubled: boolean;
  player: number[];
  /** Las de la casa: la primera a la vista y la segunda tapada hasta que termina la mano. */
  dealer: number[];
  /** La mano terminó: la casa ya jugó (o alguien tuvo Blackjack, o te pasaste). */
  done: boolean;
  /** Lo que paga, con la propina ya sumada (0 mientras sigue, o si ganó la casa). */
  payout: Decimal;
}

/** Lo que va pagado de la deuda con el Barón (core/debt.ts). No se pierde al renacer. */
export interface Debt {
  /** Pagarés terminados (0–5). */
  notes: number;
  /** Lo abonado del pagaré en curso. */
  paid: Decimal;
}

export interface Stats {
  momClicks: number;
  /** Clicks a Mamá que fueron crítico (manuales y automáticos). */
  crits: number;
  /** Combo más alto alcanzado. */
  maxCombo: number;
  eggsDropped: number;
  eggsOpened: number;
  /** Dinero ganado en total (para logros y para estimar ingresos). */
  moneyEarned: Decimal;
  /** Veces que se renació. */
  rebirths: number;
  /** Fichas ganadas en todos los renaceres y por pagar pagarés (gastadas o no). */
  chipsEarned: number;
  /** Jackpots en la Tragamonedas. */
  jackpots: number;
  /** La mejor racha de dobles cobrada en los Dados (0–5). */
  diceDoubles: number;
  /** Veces que se acertó un número exacto en la Ruleta. */
  rouletteNumbers: number;
  /** Blackjacks naturales (As y figura de entrada), aunque la casa también tuviera. */
  blackjackNaturals: number;
  /** Tiempo con el juego abierto y a la vista, en ms (también con una tarjeta en pantalla). */
  playedMs: number;
}

/** Volúmenes de 0 a 1. Un efecto suena a `master × sfx`; la música, a `master × music`. */
export interface Volume {
  master: number;
  sfx: number;
  music: number;
}

export const DEFAULT_VOLUME: Readonly<Volume> = { master: 0.8, sfx: 1, music: 0.6 };

export interface Settings {
  lang: Lang;
  notation: Notation;
  /** Sin destellos ni temblores y con menos partículas (fotosensibilidad, mareo). */
  reduceEffects: boolean;
  volume: Volume;
}

export interface GameState {
  money: Decimal;
  /** Progreso de la barra, en "clicks" (cada click suma el poder de click). */
  barProgress: number;
  /** Huevos de la barra desde el último gordo (al llegar a FAT_EGG_EVERY sale otro). */
  fatProgress: number;
  eggs: Egg[];
  /** Id del próximo huevo (para que cada huevo tenga un id único). */
  nextEggId: number;
  momLevel: number;
  momXp: number;
  /** Inventario de la partida actual: copias de cada gato (se pierde al renacer). */
  cats: Record<string, number>;
  catdex: Record<string, CatdexEntry>;
  /** Nivel de cada mejora comprada (las que no están, nivel 0). */
  upgrades: Record<string, number>;
  /** Habilidades compradas (las que no están, sin comprar). */
  abilities: Record<string, AbilityState>;
  buffs: Buff[];
  /** "Todo al Rojo": el próximo huevo que caiga es como mínimo de esta rareza. */
  nextEggMinRarity: RarityId | null;
  /** Logros conseguidos (ids, en el orden en que salieron). Sobreviven al renacer. */
  achievements: string[];
  /** Lecciones del Crupier que ya se vieron o se saltaron. Sobreviven al renacer. */
  lessons: LessonId[];
  /** Ya vio la intro (o la saltó): solo sale sola en una partida nueva. */
  introSeen: boolean;
  /** Ya vio el final (o lo saltó): el Barón está en el Catdex y se puede volver a ver. Sobrevive al renacer. */
  endingSeen: boolean;
  debt: Debt;
  /** Giros gratis de la Rueda de la Fortuna sin usar. */
  freeSpins: number;
  /**
   * Casilla que ya salió en el giro en curso (índice en WHEEL_SLICES), todavía sin cobrar. Se
   * guarda para que recargar a mitad del giro no lo pierda ni deje tirar otra vez.
   */
  wheelResult: number | null;
  /**
   * Lo último que se midió de ingresos por minuto: al recargar, el medidor arranca de ahí (si no, el
   * tope de las apuestas y el Botín caerían a su mínimo cada vez).
   */
  incomePerMin: Decimal;
  /** Espera de cada mesa del casino en la que ya se jugó. */
  tables: Partial<Record<TableId, TableState>>;
  /** Jugadas gratis del Crupier sin usar, por mesa. Sobreviven al renacer (como los giros). */
  freePlays: Partial<Record<TableId, number>>;
  /** Tarjeta de Rasca y Gana sin cobrar: se guarda para que recargar no la pierda ni la cambie. */
  scratch: ScratchCard | null;
  /** Tirada de la Tragamonedas sin cobrar (igual que la tarjeta). */
  slots: SlotsSpin | null;
  /** Partida de Dados sin terminar: recargar no la pierde ni deja tirar otra vez. */
  dice: DiceGame | null;
  /** Tirada de la Ruleta sin cobrar (igual que la de la Tragamonedas). */
  roulette: RouletteSpin | null;
  /** Mano de Blackjack sin cobrar (igual que la partida de Dados). */
  blackjack: BlackjackHand | null;
  /** Fichas sin gastar (la moneda del renacer). Sobreviven al renacer. */
  chips: number;
  /** Nivel de cada mejora VIP comprada (las que no están, nivel 0). Sobreviven al renacer. */
  vip: Record<string, number>;
  stats: Stats;
  settings: Settings;
}

/** Idioma inicial: el primero de los del navegador que tengamos; si ninguno, inglés. */
export function detectLang(languages: readonly string[]): Lang {
  for (const l of languages) {
    const code = l.toLowerCase().slice(0, 2);
    if (code === 'es') return 'es';
    if (code === 'en') return 'en';
  }
  return 'en';
}

/**
 * Partida nueva. `reduceEffects` empieza como diga el sistema ("reducir movimiento"): lo decide
 * quien llama, porque el core no conoce el navegador.
 */
export function createInitialState(lang: Lang = 'es', reduceEffects = false): GameState {
  return {
    money: new Decimal(0),
    barProgress: 0,
    fatProgress: 0,
    eggs: [],
    nextEggId: 1,
    momLevel: 0,
    momXp: 0,
    cats: {},
    catdex: {},
    upgrades: {},
    abilities: {},
    buffs: [],
    nextEggMinRarity: null,
    achievements: [],
    lessons: [],
    introSeen: false,
    endingSeen: false,
    debt: { notes: 0, paid: new Decimal(0) },
    freeSpins: 0,
    wheelResult: null,
    incomePerMin: new Decimal(0),
    tables: {},
    freePlays: {},
    scratch: null,
    slots: null,
    dice: null,
    roulette: null,
    blackjack: null,
    chips: 0,
    vip: {},
    stats: {
      momClicks: 0,
      crits: 0,
      maxCombo: 0,
      eggsDropped: 0,
      eggsOpened: 0,
      moneyEarned: new Decimal(0),
      rebirths: 0,
      chipsEarned: 0,
      jackpots: 0,
      diceDoubles: 0,
      rouletteNumbers: 0,
      blackjackNaturals: 0,
      playedMs: 0,
    },
    settings: { lang, notation: 'short', reduceEffects, volume: { ...DEFAULT_VOLUME } },
  };
}
