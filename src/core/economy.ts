/**
 * Fórmulas de la economía (docs/GDD.md §2). Todos los números de balance viven aquí como
 * constantes con nombre (o en src/data/). Funciones puras: mismo input, mismo resultado.
 */
import Decimal, { type DecimalSource } from 'break_eternity.js';
import { getRarity, type RarityId } from '../data/rarities';
import { variantMoneyMult, type VariantId } from '../data/variants';

// ---- Clicks y barra (GDD §2.1) ---------------------------------------------------------------
export const BASE_CLICK_POWER = 1;
export const BASE_CLICKS_REQUIRED = 10;
/** Cada nivel de Mamá, la barra pide 8% más clicks. */
export const MOM_LEVEL_CLICK_GROWTH = 1.08;
/** Cada nivel de "Barra Exprés" multiplica los clicks requeridos por esto. */
export const EXPRESS_BAR_FACTOR = 0.93;
export const MIN_CLICKS_REQUIRED = 1;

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
export const MOM_XP_GROWTH = 1.4;
/** Cada nivel de Mamá multiplica el dinero por esto (acumulado). */
export const MOM_MONEY_GROWTH = 1.35;

// ---- Dinero por gato (GDD §2.4) --------------------------------------------------------------
/** Bono de Álbum: +1% de dinero por cada especie descubierta alguna vez. */
export const ALBUM_BONUS_PER_SPECIES = 0.01;

export function clicksRequired(momLevel: number, expressBarLevel = 0): number {
  const raw =
    BASE_CLICKS_REQUIRED *
    MOM_LEVEL_CLICK_GROWTH ** momLevel *
    EXPRESS_BAR_FACTOR ** expressBarLevel;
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
