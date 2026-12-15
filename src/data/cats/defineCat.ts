import type { RarityId } from '../rarities.ts';

/** Un gato del juego (docs/GDD.md §4). Añadir un gato = un archivo como este + textos + sprite. */
export interface CatDef {
  id: string;
  rarity: RarityId;
  /** Claves de i18n de su nombre y su descripción (en src/i18n/*.json). */
  nameKey: string;
  descKey: string;
  /**
   * Id del sprite en el atlas (art/sprites/cats/), con animación `idle` y su ícono `<sprite>_icon`.
   * `null` = todavía sin dibujo: se muestra la silueta de "gato por dibujar" teñida de su rareza.
   */
  sprite: string | null;
  tags: readonly string[];
}

export interface CatInput {
  id: string;
  rarity: RarityId;
  sprite?: string;
  tags?: readonly string[];
}

export function defineCat(input: CatInput): CatDef {
  return {
    id: input.id,
    rarity: input.rarity,
    nameKey: `cats.${input.id}.name`,
    descKey: `cats.${input.id}.desc`,
    sprite: input.sprite ?? null,
    tags: input.tags ?? [],
  };
}
