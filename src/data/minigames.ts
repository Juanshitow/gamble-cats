/**
 * Las mesas del casino (docs/GDD.md §8): qué mesas hay, cuánto se puede apostar, cuánto hay que
 * esperar entre jugadas y los pagos de cada juego. Se apuesta solo dinero del juego.
 *
 * Añadir una mesa = su id aquí, sus reglas puras en src/core/minigames/ (con test de RTP), su nodo
 * en data/vip.ts, su dibujo (`station_<id>`) en art/sprites/stations.ts y su ventana en
 * src/minigames/. Su lugar en la Sala VIP ya está (LOUNGE_STATIONS): hasta entonces, tapado.
 */

export type TableId = 'scratch' | 'slots' | 'dice';

export interface TableDef {
  id: TableId;
  /** Nodo del Árbol Cósmico que la desbloquea. */
  vip: string;
}

export const TABLES: readonly TableDef[] = [
  { id: 'scratch', vip: 'scratch_table' },
  { id: 'slots', vip: 'slots_table' },
  { id: 'dice', vip: 'dice_table' },
];

export function getTable(id: TableId): TableDef {
  const def = TABLES.find((table) => table.id === id);
  if (!def) throw new Error(`No existe la mesa "${id}"`);
  return def;
}

export function isTableId(id: unknown): id is TableId {
  return TABLES.some((t) => t.id === id);
}

/**
 * Los lugares de la Sala VIP, de izquierda a derecha. Los que todavía no están en TABLES se ven
 * tapados con una tela y candado.
 */
export const LOUNGE_STATIONS = ['scratch', 'roulette', 'blackjack', 'dice', 'slots'] as const;
export type StationId = (typeof LOUNGE_STATIONS)[number];

// ---- Apuestas ----------------------------------------------------------------------------------
/** Los botones de apuesta: fracción de lo máximo que puedes apostar (tu dinero, hasta el tope). */
export const BET_FRACTIONS = [0.1, 0.25, 0.5, 1] as const;
/** El tope de una apuesta: estos minutos de ingresos estimados (× Bolsillos Profundos)… */
export const BET_CAP_MINUTES = 10;
/** …pero nunca menos que esto (al empezar una partida todavía no hay ingresos que medir). */
export const BET_CAP_MIN = 100;

/**
 * Espera de la mesa después de jugar (decidido 2026-12-18): proporcional a lo apostado, para que las
 * apuestas chicas se jueguen seguidas y las grandes no sean una granja de dinero.
 */
export const WAIT_MS_PER_BET_MINUTE = 30_000;
export const WAIT_MIN_MS = 10_000;

/** La jugada gratis del Crupier: la casa pone una apuesta de estos minutos de ingresos. */
export const FREE_PLAY_MINUTES = 10;

// ---- Retorno -----------------------------------------------------------------------------------
/** Lo que devuelven las mesas a la larga, sin la propina de Crupier Amigo. */
export const BASE_RTP = 0.97;
/** Margen aceptado en los tests de RTP (docs/ROADMAP.md, Hito 8). */
export const RTP_TOLERANCE = 0.005;

// ---- Rasca y Gana ------------------------------------------------------------------------------
/** Los símbolos del casino, del más común al más raro (los usan el Rasca y Gana y los rodillos). */
export const CASINO_SYMBOLS = ['fish', 'yarn', 'paw', 'bell', 'seven', 'mom'] as const;
export type CasinoSymbol = (typeof CASINO_SYMBOLS)[number];

export function isCasinoSymbol(id: unknown): id is CasinoSymbol {
  return CASINO_SYMBOLS.includes(id as CasinoSymbol);
}

export interface ScratchPrize {
  symbol: CasinoSymbol;
  /** Cuánto paga encontrar 3: la apuesta × esto. */
  mult: number;
  /** Probabilidad de que la tarjeta traiga este premio (0–1). */
  chance: number;
}

/** 3 iguales en la tarjeta de 3×3. Suma de mult × chance = 97% (BASE_RTP). */
export const SCRATCH_PRIZES: readonly ScratchPrize[] = [
  { symbol: 'fish', mult: 1, chance: 0.19 },
  { symbol: 'yarn', mult: 2, chance: 0.11 },
  { symbol: 'paw', mult: 3, chance: 0.05 },
  { symbol: 'bell', mult: 7, chance: 0.02 },
  { symbol: 'seven', mult: 20, chance: 0.006 },
  { symbol: 'mom', mult: 50, chance: 0.003 },
];

export const SCRATCH_CELLS = 9;
/** Cuántos iguales hacen falta para ganar. */
export const SCRATCH_MATCH = 3;

// ---- Tragamonedas --------------------------------------------------------------------------------
/** El comodín: vale por cualquier símbolo (tres juntos son su propio premio, el mayor). */
export const SLOTS_WILD: CasinoSymbol = 'mom';

export interface SlotsPrize {
  /** Para los textos (`slots.win.<id>`). */
  id: string;
  symbol: CasinoSymbol;
  /** Cuántos hacen falta en la línea del medio (los comodines cuentan). */
  count: 2 | 3;
  /** Cuánto paga: la apuesta × esto. */
  mult: number;
  /** Cuenta como jackpot: la fiesta grande y el logro "¡Jackpot!". */
  jackpot?: boolean;
}

/** De menor a mayor. Las probabilidades no se escriben: salen de contar SLOTS_REELS. */
export const SLOTS_PRIZES: readonly SlotsPrize[] = [
  { id: 'fish2', symbol: 'fish', count: 2, mult: 1 },
  { id: 'fish', symbol: 'fish', count: 3, mult: 2 },
  { id: 'yarn', symbol: 'yarn', count: 3, mult: 3 },
  { id: 'paw', symbol: 'paw', count: 3, mult: 5 },
  { id: 'bell', symbol: 'bell', count: 3, mult: 12 },
  { id: 'seven', symbol: 'seven', count: 3, mult: 50, jackpot: true },
  { id: 'mom', symbol: 'mom', count: 3, mult: 100, jackpot: true },
];

const reel = (strip: string): readonly CasinoSymbol[] =>
  strip.trim().split(/\s+/) as CasinoSymbol[];

/**
 * Las tiras de los tres rodillos, en el orden en que pasan. Cada parada tiene la misma
 * probabilidad, así que lo que se ve girar es exactamente lo que se juega: con estas 20×20×20
 * combinaciones el retorno da 97% justo (BASE_RTP). Cambiar un símbolo cambia el retorno: lo
 * vigila el test.
 */
export const SLOTS_REELS: readonly (readonly CasinoSymbol[])[] = [
  reel(`fish yarn paw fish mom yarn fish bell fish yarn
        seven fish paw yarn fish mom paw fish bell yarn`),
  reel(`fish paw yarn bell fish yarn mom paw fish bell
        fish paw seven yarn fish mom bell fish paw yarn`),
  reel(`yarn fish paw yarn bell mom yarn paw seven yarn
        fish bell paw yarn mom bell yarn seven paw fish`),
];

// ---- Dados (Doble o Nada) ------------------------------------------------------------------------
/** Ganar la primera tirada paga la apuesta × esto; cada doble ganado lo multiplica por dos. */
export const DICE_WIN_MULT = 2;
/** Cuántas veces se puede arriesgar todo por el doble. Al ganar el último se cobra solo (×64). */
export const DICE_MAX_DOUBLES = 5;
/**
 * En la primera tirada, empatar en esta suma lo gana la casa (los demás empates se repiten): es la
 * única ventaja de la mesa. En los dobles se repiten todos los empates, así que son 50/50.
 */
export const DICE_HOUSE_TIE = 7;
