/**
 * Sprites de todos los gatos. Un gato nuevo = su archivo en esta carpeta + añadirlo aquí
 * (sprite de 48×48 y su ícono de 24×24 para el Catdex).
 */
import type { SpriteDef } from '../dsl.ts';
import { bigotes, bigotesIcon } from './bigotes.ts';
import { bolita, bolitaIcon } from './bolita.ts';
import { calcetines, calcetinesIcon } from './calcetines.ts';
import { crupier, crupierIcon } from './crupier.ts';
import { dadito, daditoIcon } from './dadito.ts';
import { fichita, fichitaIcon } from './fichita.ts';
import { michiPan, michiPanIcon } from './michi_pan.ts';
import { ovillo, ovilloIcon } from './ovillo.ts';
import { reyPoker, reyPokerIcon } from './rey_poker.ts';
import { siestas, siestasIcon } from './siestas.ts';
import { catUnknown } from './unknown.ts';

/** En el orden del Catdex (por rareza). */
export const CAT_SPRITES: readonly SpriteDef[] = [
  // Comunes
  michiPan,
  bolita,
  siestas,
  calcetines,
  // Poco comunes
  fichita,
  dadito,
  bigotes,
  ovillo,
  // Especiales
  crupier,
  // Legendarios
  reyPoker,
];

/** Silueta "?" para los gatos que todavía no tienen dibujo. */
export const CAT_PLACEHOLDER = catUnknown;

export const CAT_ICON_SPRITES: readonly SpriteDef[] = [
  michiPanIcon,
  bolitaIcon,
  siestasIcon,
  calcetinesIcon,
  fichitaIcon,
  daditoIcon,
  bigotesIcon,
  ovilloIcon,
  crupierIcon,
  reyPokerIcon,
];
