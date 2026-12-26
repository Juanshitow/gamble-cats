/**
 * Eventos aleatorios de la partida (docs/GDD.md §6): Ficha Dorada, Visita del Crupier y la Rueda de
 * la Fortuna. Todos los números de balance de los eventos viven aquí.
 *
 * Los premios de la Ficha y las casillas de la Rueda usan el mismo tipo `Reward`: añadir un premio
 * de un tipo que ya existe es solo un objeto aquí + su texto `reward.<id>` en i18n.
 */
import type { BuffStat } from './abilities.ts';
import type { TableId } from './minigames.ts';
import type { RarityId } from './rarities.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Lo que da un premio. */
export type Reward =
  /** Multiplica algo durante un rato. Si ya hay uno de la misma `source`, se reinicia su duración. */
  | { kind: 'buff'; source: string; stat: BuffStat; mult: number; durationMs: number }
  /** Dinero = lo ganado en `minutes` minutos al ritmo de los últimos minutos (mínimo `min`). */
  | { kind: 'loot'; minutes: number; min: number }
  /** Caen huevos ya mismo, aunque la canasta esté llena; con `minRarity`, como mínimo de esa rareza. */
  | { kind: 'eggs'; count: number; minRarity?: RarityId }
  /** Un giro gratis en la Rueda de la Fortuna. */
  | { kind: 'freeSpin' };

export interface WeightedReward {
  /** Id del premio (texto `reward.<id>` en i18n). */
  id: string;
  /** Ícono de 16×16 del premio (art/sprites/events.ts). */
  icon: string;
  /** Peso en la tirada (en %: los de cada tabla suman 100). */
  weight: number;
  reward: Reward;
}

// ---- Premios compartidos -----------------------------------------------------------------------
// Tamaños del 2026-12-24: con un Botín de 15 min, ×7 y ×77, los eventos daban el 73% del dinero de la
// primera partida y clickear, el 16%. Siguen siendo una fiesta, pero avanza el que juega.
export const FRENZY: Reward = {
  kind: 'buff',
  source: 'frenzy',
  stat: 'money',
  mult: 5,
  durationMs: 20 * SECOND,
};
export const CLICK_FRENZY: Reward = {
  kind: 'buff',
  source: 'click_frenzy',
  stat: 'clickPower',
  mult: 20,
  durationMs: 10 * SECOND,
};

/**
 * La espera de la Ficha Dorada y del Crupier solo corre mientras se juega: si pasa esto sin clickear a
 * Mamá, abrir un huevo ni comprar, se detiene. Quedarse mirando no trae premios.
 */
export const ACTIVE_PLAY_MS = 5 * SECOND;

// ---- Ficha Dorada (GDD §6) ---------------------------------------------------------------------
export const GOLDEN_CHIP = {
  /** Espera entre fichas, al azar en este rango (el Imán de Fichas la acorta). */
  minIntervalMs: 60 * SECOND,
  maxIntervalMs: 180 * SECOND,
  /** Lo que dura en pantalla antes de irse. */
  lifetimeMs: 10 * SECOND,
} as const;

export const CHIP_PRIZES: readonly WeightedReward[] = [
  { id: 'frenzy', icon: 'reward_frenzy', weight: 35, reward: FRENZY },
  {
    id: 'loot',
    icon: 'reward_loot_big',
    weight: 30,
    reward: { kind: 'loot', minutes: 3, min: 50 },
  },
  { id: 'click_frenzy', icon: 'reward_click_frenzy', weight: 20, reward: CLICK_FRENZY },
  { id: 'egg_shower', icon: 'reward_eggs_many', weight: 10, reward: { kind: 'eggs', count: 5 } },
  { id: 'free_spin', icon: 'reward_free_spin', weight: 5, reward: { kind: 'freeSpin' } },
];

// ---- Visita del Crupier (GDD §6) ---------------------------------------------------------------
export const DEALER = {
  minIntervalMs: 5 * MINUTE,
  maxIntervalMs: 8 * MINUTE,
  /** Lo que tarda en cruzar el escenario: mientras tanto se lo puede clickear. */
  visitMs: 12 * SECOND,
} as const;

/** Lo que regala el Crupier: un giro de la Rueda o, si tienes mesas, una jugada en una de ellas. */
export type DealerOffer = 'wheel' | TableId;
/** Con mesas, qué parte de sus visitas sigue trayendo un giro (sin mesas, todas). */
export const DEALER_WHEEL_SHARE = 0.5;

// ---- Rueda de la Fortuna (GDD §6) --------------------------------------------------------------
/**
 * Las 8 casillas, en el orden en que están en la rueda (sentido horario desde arriba). Cada casilla
 * ocupa en la rueda lo mismo que su probabilidad: lo que se ve es lo que hay (decidido 2026-12-16).
 */
export const WHEEL_SLICES: readonly WeightedReward[] = [
  {
    id: 'loot_small',
    icon: 'reward_loot',
    weight: 22,
    reward: { kind: 'loot', minutes: 1, min: 50 },
  },
  { id: 'eggs_3', icon: 'reward_eggs', weight: 18, reward: { kind: 'eggs', count: 3 } },
  { id: 'frenzy', icon: 'reward_frenzy', weight: 14, reward: FRENZY },
  {
    id: 'epic_egg',
    icon: 'reward_epic_egg',
    weight: 10,
    reward: { kind: 'eggs', count: 1, minRarity: 'epic' },
  },
  {
    id: 'loot_big',
    icon: 'reward_loot_big',
    weight: 12,
    reward: { kind: 'loot', minutes: 3, min: 50 },
  },
  { id: 'click_frenzy', icon: 'reward_click_frenzy', weight: 10, reward: CLICK_FRENZY },
  { id: 'eggs_10', icon: 'reward_eggs_many', weight: 10, reward: { kind: 'eggs', count: 10 } },
  {
    id: 'legendary_egg',
    icon: 'reward_legendary_egg',
    weight: 4,
    reward: { kind: 'eggs', count: 1, minRarity: 'legendary' },
  },
];

// ---- Ingresos estimados (para el Botín) --------------------------------------------------------
/**
 * El Botín mira lo ganado en esta ventana de juego (5 min) y lo lleva a los minutos del premio.
 * Al empezar la partida se usa lo que se jugó, pero nunca menos de `INCOME_MIN_SPAN_MS`, para que
 * un primer gato con suerte no dé un Botín gigante.
 */
export const INCOME_WINDOW_MS = 5 * MINUTE;
export const INCOME_MIN_SPAN_MS = 1 * MINUTE;
