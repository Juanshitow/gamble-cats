/**
 * Sprites de todos los gatos. Un gato nuevo = su archivo en esta carpeta + añadirlo aquí
 * (sprite de 48×48 y su ícono de 24×24 para el Catdex).
 */
import type { SpriteDef } from '../dsl.ts';
import { crupier, crupierIcon } from './crupier.ts';
import { michiPan, michiPanIcon } from './michi_pan.ts';
import { reyPoker, reyPokerIcon } from './rey_poker.ts';

export const CAT_SPRITES: readonly SpriteDef[] = [michiPan, crupier, reyPoker];

export const CAT_ICON_SPRITES: readonly SpriteDef[] = [michiPanIcon, crupierIcon, reyPokerIcon];
