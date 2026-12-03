/**
 * Rarezas (docs/GDD.md §3). El orden importa: el índice es el "nivel" de la rareza y lo usa la
 * fórmula de suerte (las rarezas altas suben más rápido).
 */
import type { PaletteName } from '../../art/palette';

export const RARITY_IDS = [
  'common',
  'uncommon',
  'special',
  'epic',
  'legendary',
  'mythic',
  'cosmic',
] as const;

export type RarityId = (typeof RARITY_IDS)[number];

export interface RarityDef {
  id: RarityId;
  /** Peso base en la tirada (sin suerte). */
  weight: number;
  /** Dinero base del gato antes de multiplicadores. */
  baseValue: number;
  /** Color de la etiqueta y del aura (de la paleta). El Cósmico además cicla en arcoíris. */
  color: PaletteName;
  rainbow: boolean;
  /** Toques necesarios para abrir el huevo. */
  taps: number;
  /** Segundos que la tarjeta de revelación se queda abierta si no la cierras. */
  revealSeconds: number;
  /** Bloqueada hasta comprar algo (el Cósmico necesita el Telescopio de la Tienda VIP). */
  locked: boolean;
}

export const RARITIES: readonly RarityDef[] = [
  {
    id: 'common',
    weight: 6000,
    baseValue: 1,
    color: 'rare_common',
    rainbow: false,
    taps: 1,
    revealSeconds: 2,
    locked: false,
  },
  {
    id: 'uncommon',
    weight: 2500,
    baseValue: 6,
    color: 'rare_uncommon',
    rainbow: false,
    taps: 1,
    revealSeconds: 2,
    locked: false,
  },
  {
    id: 'special',
    weight: 1000,
    baseValue: 40,
    color: 'rare_special',
    rainbow: false,
    taps: 1,
    revealSeconds: 2.5,
    locked: false,
  },
  {
    id: 'epic',
    weight: 400,
    baseValue: 300,
    color: 'rare_epic',
    rainbow: false,
    taps: 2,
    revealSeconds: 3,
    locked: false,
  },
  {
    id: 'legendary',
    weight: 90,
    baseValue: 2500,
    color: 'rare_legendary',
    rainbow: false,
    taps: 2,
    revealSeconds: 4,
    locked: false,
  },
  {
    id: 'mythic',
    weight: 9,
    baseValue: 40000,
    color: 'rare_mythic',
    rainbow: false,
    taps: 3,
    revealSeconds: 4,
    locked: false,
  },
  {
    id: 'cosmic',
    weight: 1,
    baseValue: 1000000,
    color: 'white',
    rainbow: true,
    taps: 3,
    revealSeconds: 4,
    locked: true,
  },
];

const BY_ID = new Map(RARITIES.map((r) => [r.id, r]));

export function getRarity(id: RarityId): RarityDef {
  return BY_ID.get(id) as RarityDef;
}

export function rarityIndex(id: RarityId): number {
  return RARITY_IDS.indexOf(id);
}

export function isRarityId(value: unknown): value is RarityId {
  return typeof value === 'string' && BY_ID.has(value as RarityId);
}
