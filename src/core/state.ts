/**
 * El estado completo de una partida: todo lo que se guarda. Es un objeto plano (más Decimal para el
 * dinero) que solo modifican las acciones de core/game.ts.
 */
import Decimal from 'break_eternity.js';
import type { RarityId } from '../data/rarities';
import type { VariantId } from '../data/variants';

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
}

/** Entrada del Catdex: existe si el gato se descubrió alguna vez (sobrevive al renacer). */
export interface CatdexEntry {
  seenGolden: boolean;
  seenHolo: boolean;
}

export interface Stats {
  momClicks: number;
  eggsDropped: number;
  eggsOpened: number;
  /** Dinero ganado en total (para logros y para estimar ingresos). */
  moneyEarned: Decimal;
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
  eggs: Egg[];
  /** Id del próximo huevo (para que cada huevo tenga un id único). */
  nextEggId: number;
  momLevel: number;
  momXp: number;
  /** Inventario de la partida actual: copias de cada gato (se pierde al renacer). */
  cats: Record<string, number>;
  catdex: Record<string, CatdexEntry>;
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
    eggs: [],
    nextEggId: 1,
    momLevel: 0,
    momXp: 0,
    cats: {},
    catdex: {},
    stats: { momClicks: 0, eggsDropped: 0, eggsOpened: 0, moneyEarned: new Decimal(0) },
    settings: { lang, notation: 'short', reduceEffects, volume: { ...DEFAULT_VOLUME } },
  };
}
