/**
 * Sprites de todos los gatos. Un gato nuevo = su archivo en esta carpeta + añadirlo aquí
 * (sprite de 48×48 y su ícono de 24×24 para el Catdex).
 */
import type { SpriteDef } from '../dsl.ts';
import { asDeGatos, asDeGatosIcon } from './as_de_gatos.ts';
import { baron, baronIcon } from './baron.ts';
import { bigBang, bigBangIcon } from './big_bang.ts';
import { basurin, basurinIcon } from './basurin.ts';
import { bigotes, bigotesIcon } from './bigotes.ts';
import { bolita, bolitaIcon } from './bolita.ts';
import { calcetines, calcetinesIcon } from './calcetines.ts';
import { crupier, crupierIcon } from './crupier.ts';
import { dadito, daditoIcon } from './dadito.ts';
import { djMiau, djMiauIcon } from './dj_miau.ts';
import { fenix, fenixIcon } from './fenix.ts';
import { fichita, fichitaIcon } from './fichita.ts';
import { gatasma, gatasmaIcon } from './gatasma.ts';
import { gaticornio, gaticornioIcon } from './gaticornio.ts';
import { gatoNoel, gatoNoelIcon } from './gato_noel.ts';
import { herradura, herraduraIcon } from './herradura.ts';
import { infinito, infinitoIcon } from './infinito.ts';
import { jackpot, jackpotIcon } from './jackpot.ts';
import { luna, lunaIcon } from './luna.ts';
import { magnate, magnateIcon } from './magnate.ts';
import { maneki, manekiIcon } from './maneki.ts';
import { michiPan, michiPanIcon } from './michi_pan.ts';
import { ovillo, ovilloIcon } from './ovillo.ts';
import { ramis, ramisIcon } from './ramis.ts';
import { reyPoker, reyPokerIcon } from './rey_poker.ts';
import { ruleta, ruletaIcon } from './ruleta.ts';
import { schrodinger, schrodingerIcon } from './schrodinger.ts';
import { siestas, siestasIcon } from './siestas.ts';
import { tragamonedas, tragamonedasIcon } from './tragamonedas.ts';
import { trebol, trebolIcon } from './trebol.ts';
import { catUnknown } from './unknown.ts';

/** En el orden del Catdex (por rareza). */
export const CAT_SPRITES: readonly SpriteDef[] = [
  // Comunes
  michiPan,
  bolita,
  siestas,
  calcetines,
  basurin,
  // Poco comunes
  fichita,
  dadito,
  bigotes,
  ovillo,
  // Especiales
  crupier,
  trebol,
  maneki,
  herradura,
  gatasma,
  // Épicos
  asDeGatos,
  tragamonedas,
  magnate,
  djMiau,
  // Legendarios
  reyPoker,
  ruleta,
  jackpot,
  gatoNoel,
  // Míticos
  schrodinger,
  fenix,
  luna,
  gaticornio,
  // Cósmicos
  infinito,
  bigBang,
  ramis,
  // Secreto: no sale de los huevos
  baron,
];

/** Silueta "?" para los gatos que todavía no tienen dibujo. */
export const CAT_PLACEHOLDER = catUnknown;

export const CAT_ICON_SPRITES: readonly SpriteDef[] = [
  michiPanIcon,
  bolitaIcon,
  siestasIcon,
  calcetinesIcon,
  basurinIcon,
  fichitaIcon,
  daditoIcon,
  bigotesIcon,
  ovilloIcon,
  crupierIcon,
  trebolIcon,
  manekiIcon,
  herraduraIcon,
  gatasmaIcon,
  asDeGatosIcon,
  tragamonedasIcon,
  magnateIcon,
  djMiauIcon,
  reyPokerIcon,
  ruletaIcon,
  jackpotIcon,
  gatoNoelIcon,
  schrodingerIcon,
  fenixIcon,
  lunaIcon,
  gaticornioIcon,
  infinitoIcon,
  bigBangIcon,
  ramisIcon,
  baronIcon,
];
