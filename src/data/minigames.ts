/**
 * Las mesas del casino (docs/GDD.md §8): qué mesas hay, cuánto se puede apostar, cuánto hay que
 * esperar entre jugadas y los pagos de cada juego. Se apuesta solo dinero del juego.
 *
 * Añadir una mesa = su id aquí, sus reglas puras en src/core/minigames/ (con test de RTP), su nodo
 * en data/vip.ts, su dibujo (`station_<id>`) en art/sprites/stations.ts y su ventana en
 * src/minigames/. Su lugar en la Sala VIP ya está (LOUNGE_STATIONS): hasta entonces, tapado.
 */

export type TableId = 'scratch' | 'slots' | 'dice' | 'roulette' | 'blackjack';

export interface TableDef {
  id: TableId;
  /** Nodo del Árbol Cósmico que la desbloquea. */
  vip: string;
}

export const TABLES: readonly TableDef[] = [
  { id: 'scratch', vip: 'scratch_table' },
  { id: 'slots', vip: 'slots_table' },
  { id: 'dice', vip: 'dice_table' },
  { id: 'roulette', vip: 'roulette_table' },
  { id: 'blackjack', vip: 'blackjack_table' },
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

// ---- Ruleta (europea) ----------------------------------------------------------------------------
/**
 * Las 37 casillas de la rueda europea en el orden en que pasan, empezando por el 0 verde. Es el
 * orden de las ruletas de verdad: lo que se ve girar es lo que se juega.
 */
export const ROULETTE_WHEEL: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
/** Los números rojos (los demás, salvo el 0, son negros). */
export const ROULETTE_RED: readonly number[] = [
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
];

/**
 * A qué se puede apostar: un color, par o impar, una docena, una columna o un número (0–36). La
 * columna 1 es la del 1, 4, 7…; la 3, la del 3, 6, 9… (la fila de arriba del tapete).
 */
export type RouletteBet =
  | { kind: 'red' | 'black' | 'even' | 'odd' }
  | { kind: 'dozen'; dozen: 1 | 2 | 3 }
  | { kind: 'column'; column: 1 | 2 | 3 }
  | { kind: 'number'; number: number };
export type RouletteBetKind = RouletteBet['kind'];

/**
 * Cuánto paga acertar: la apuesta × esto (lo que en la ruleta se dice 1 a 1, 2 a 1 y 35 a 1). Con el
 * 0 pierden todas menos la del 0, así que cada apuesta devuelve 36/37 (97,30%) a la larga.
 */
export const ROULETTE_PAYS: Readonly<Record<RouletteBetKind, number>> = {
  red: 2,
  black: 2,
  even: 2,
  odd: 2,
  dozen: 3,
  column: 3,
  number: 36,
};

// ---- Fichas (Ruleta y Blackjack) -----------------------------------------------------------------
/**
 * Las fichas de las mesas: valores redondos de la serie 1, 2, 5, 10, 20, 50… según lo que puedes
 * apostar (tu dinero, hasta el tope). La más grande es la mayor de la serie que entra `topShare`
 * veces; cada una de las otras está `steps` lugares más abajo en la serie (1M, 200K, 50K, 10K).
 */
export const TABLE_CHIPS = { count: 4, topShare: 4, steps: 2 } as const;
/** La serie de valores redondos: cada década tiene estos tres. */
export const TABLE_CHIP_SERIES: readonly number[] = [1, 2, 5];

// ---- Blackjack -----------------------------------------------------------------------------------
/**
 * Pagos del Blackjack: la apuesta × esto (doblando, sobre lo que pusiste al principio va el doble).
 * El Blackjack natural (As y figura en las dos primeras) paga 3 a 2; ganar, 1 a 1; el empate te
 * devuelve lo puesto. Con BLACKJACK_RULES el retorno jugando perfecto es 98,91% (decidido en el plan
 * del Hito 8: mejor que el 97% de las otras mesas, y se acepta así).
 */
export const BLACKJACK_PAYS = { natural: 2.5, win: 2, push: 1 } as const;
/**
 * Las reglas de la mesa. Cada carta sale al azar de una baraja de 52, como un zapato que se baraja
 * después de cada carta (mazo infinito): así el retorno se calcula exacto.
 * - La casa pide hasta `dealerStands` y se planta ahí, también en el blando (As que vale 11).
 * - Con un As o un 10 a la vista, la casa mira su carta tapada: si tiene Blackjack, la mano termina
 *   ahí y no pierdes lo que habrías doblado.
 * - Doblar solo con las dos primeras cartas: pones lo mismo otra vez y recibes una carta más.
 * - Sin dividir, sin seguro y sin rendirse.
 */
export const BLACKJACK_RULES = { target: 21, dealerStands: 17 } as const;
