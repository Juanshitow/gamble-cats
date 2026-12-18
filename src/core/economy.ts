/**
 * Fórmulas de la economía (docs/GDD.md §2). Todos los números de balance viven aquí como
 * constantes con nombre (o en src/data/). Funciones puras: mismo input, mismo resultado.
 */
import Decimal, { type DecimalSource } from 'break_eternity.js';
import { getRarity, type RarityId } from '../data/rarities.ts';
import { variantMoneyMult, type VariantId } from '../data/variants.ts';

// ---- Clicks y barra (GDD §2.1) ---------------------------------------------------------------
export const BASE_CLICK_POWER = 1;
export const BASE_CLICKS_REQUIRED = 10;
/**
 * Cada nivel de Mamá, la barra pide 60% más clicks (las mejoras de click la compensan). Era 1.3:
 * subió a 1.4 con la revelación rápida (2026-12-15), cuando la barra pasó a ser lo que marca el
 * ritmo, y a 1.6 con los eventos del Hito 6 (2026-12-18), que dan dinero y huevos extra.
 */
export const MOM_LEVEL_CLICK_GROWTH = 1.6;
export const MIN_CLICKS_REQUIRED = 1;

// ---- Críticos y combo (GDD §2.1) -------------------------------------------------------------
/** Probabilidad base de crítico (sube con "Zarpazo Crítico"). */
export const BASE_CRIT_CHANCE = 0;
/** Un crítico suma esto por el progreso normal del click. */
export const CRIT_MULT = 10;
/** Los clicks automáticos hacen crítico con esta fracción de la probabilidad (decidido 2026-12-15). */
export const AUTO_CLICK_CRIT_FACTOR = 0.5;
/** Un click a menos de esto del anterior sube el combo. */
export const COMBO_WINDOW_MS = 600;
/** Si pasa esto sin clickear, el combo se pierde. */
export const COMBO_TIMEOUT_MS = 1500;
/** Cada punto de combo (hasta el máximo) suma esto al multiplicador de progreso. */
export const COMBO_STEP = 0.02;
/** Combo máximo base: 0 hasta comprar "Racha Gatuna". */
export const BASE_COMBO_MAX = 0;
/**
 * Patita Barredora: como mucho abre las 3 rarezas de un toque (Común, Poco común, Especial). Del
 * Épico en adelante siempre se abren con click (decidido 2026-12-15).
 */
export const SWEEP_MAX_RARITIES = 3;

// ---- Tiempo ----------------------------------------------------------------------------------
/**
 * Lo máximo que avanza el reloj del juego en un paso. Si la pestaña estuvo oculta, el primer frame
 * llega con un salto enorme: así no se calcula nada de lo que pasó afuera (regla de arquitectura #8).
 */
export const MAX_TICK_MS = 250;

// ---- Huevos (GDD §2.2) -----------------------------------------------------------------------
export const BASE_EGGS_PER_BAR = 1;
/**
 * Máximo de huevos esperando en el piso. Muy alto a propósito (decidido 2026-12-05): casi nunca
 * se alcanza; es solo un tope para que el piso y el rendimiento no se desborden.
 */
export const BASE_BASKET_CAPACITY = 100;

// ---- Nivel de Mamá (GDD §2.5) ----------------------------------------------------------------
export const XP_PER_EGG = 1;
export const MOM_XP_BASE = 5;
export const MOM_XP_GROWTH = 1.3;
/** Cada nivel de Mamá multiplica el dinero por esto (acumulado). Era 1.3 hasta la revelación rápida. */
export const MOM_MONEY_GROWTH = 1.2;

// ---- Dinero por gato (GDD §2.4) --------------------------------------------------------------
/** Bono de Álbum: +1% de dinero por cada especie descubierta alguna vez. */
export const ALBUM_BONUS_PER_SPECIES = 0.01;

/** `barMult`: lo que multiplican las mejoras (Barra Exprés: ×0.93 por nivel). */
export function clicksRequired(momLevel: number, barMult = 1): number {
  const raw = BASE_CLICKS_REQUIRED * MOM_LEVEL_CLICK_GROWTH ** momLevel * barMult;
  // El redondeo evita que un error de coma flotante (10.000000001) pida un click de más.
  return Math.max(MIN_CLICKS_REQUIRED, Math.ceil(Number(raw.toFixed(9))));
}

/** XP necesaria para pasar del nivel `level` al siguiente. */
export function momXpToNext(level: number): number {
  return Math.ceil(Number((MOM_XP_BASE * MOM_XP_GROWTH ** level).toFixed(9)));
}

export function momMoneyMult(level: number): Decimal {
  return Decimal.pow(MOM_MONEY_GROWTH, level);
}

/** Multiplicador de progreso del combo: 1 + min(combo, máximo) × 0.02. */
export function comboMult(combo: number, comboMax: number): number {
  return 1 + Math.min(combo, comboMax) * COMBO_STEP;
}

export function albumMult(discoveredSpecies: number): number {
  return 1 + ALBUM_BONUS_PER_SPECIES * discoveredSpecies;
}

export interface CatMoneyInput {
  rarity: RarityId;
  variant: VariantId;
  momLevel: number;
  /** Especies descubiertas alguna vez (bono de Álbum). */
  discoveredSpecies: number;
  /** Multiplicadores que llegan en hitos posteriores (mejoras, VIP, eventos). */
  extraMult?: DecimalSource;
}

/** dinero = valorBase × multVariante × multMamá × multÁlbum × (mejoras, VIP, eventos). */
export function catMoney(input: CatMoneyInput): Decimal {
  return new Decimal(getRarity(input.rarity).baseValue)
    .mul(variantMoneyMult(input.variant))
    .mul(momMoneyMult(input.momLevel))
    .mul(albumMult(input.discoveredSpecies))
    .mul(input.extraMult ?? 1);
}
