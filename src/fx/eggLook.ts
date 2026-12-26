/**
 * Qué dibujos usa un huevo: el normal o el gordo (el que pone Mamá cada 10). Lo comparten el
 * escenario y la revelación en el centro, para que sea el mismo huevo en los dos lados.
 */
import { EGG_AURA_MARGIN } from '../../art/assetKeys';
import { EGG_SIZE, FAT_EGG_SIZE } from '../../art/backgrounds/casinoLayout';
import type { RarityId } from '../data/rarities';

export interface EggLook {
  /** Sprite del huevo, su grieta, su aura y su sombra. */
  sprite: string;
  crack: string;
  aura: string;
  shadow: string;
  size: { w: number; h: number };
  /** Origen vertical del aura: deja el huevo en el mismo lugar dentro de ella. */
  auraOriginY: number;
}

export function eggLook(rarity: RarityId, fat: boolean): EggLook {
  const size = fat ? FAT_EGG_SIZE : EGG_SIZE;
  const id = fat ? 'egg_fat' : 'egg';
  return {
    sprite: `${id}_${rarity}`,
    crack: `${id}_crack`,
    aura: `${id}_aura`,
    shadow: `${id}_shadow`,
    size,
    auraOriginY: (size.h + EGG_AURA_MARGIN) / (size.h + 2 * EGG_AURA_MARGIN),
  };
}
