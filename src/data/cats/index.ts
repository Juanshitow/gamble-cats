/**
 * Índice de todos los gatos. Un gato nuevo = su archivo en esta carpeta + añadirlo a la lista
 * (en el orden del Catdex: por rareza y luego como aparecen en docs/GDD.md §4).
 */
import type { RarityId } from '../rarities.ts';
import type { CatDef } from './defineCat.ts';

import michiPan from './michi_pan.ts';
import bolita from './bolita.ts';
import siestas from './siestas.ts';
import calcetines from './calcetines.ts';
import basurin from './basurin.ts';
import fichita from './fichita.ts';
import dadito from './dadito.ts';
import bigotes from './bigotes.ts';
import ovillo from './ovillo.ts';
import crupier from './crupier.ts';
import trebol from './trebol.ts';
import maneki from './maneki.ts';
import herradura from './herradura.ts';
import gatasma from './gatasma.ts';
import asDeGatos from './as_de_gatos.ts';
import tragamonedas from './tragamonedas.ts';
import magnate from './magnate.ts';
import djMiau from './dj_miau.ts';
import reyPoker from './rey_poker.ts';
import ruleta from './ruleta.ts';
import jackpot from './jackpot.ts';
import gatoNoel from './gato_noel.ts';
import schrodinger from './schrodinger.ts';
import fenix from './fenix.ts';
import luna from './luna.ts';
import gaticornio from './gaticornio.ts';
import infinito from './infinito.ts';
import bigBang from './big_bang.ts';
import ramis from './ramis.ts';

export type { CatDef } from './defineCat.ts';

export const CATS: readonly CatDef[] = [
  michiPan,
  bolita,
  siestas,
  calcetines,
  basurin,
  fichita,
  dadito,
  bigotes,
  ovillo,
  crupier,
  trebol,
  maneki,
  herradura,
  gatasma,
  asDeGatos,
  tragamonedas,
  magnate,
  djMiau,
  reyPoker,
  ruleta,
  jackpot,
  gatoNoel,
  schrodinger,
  fenix,
  luna,
  gaticornio,
  infinito,
  bigBang,
  ramis,
];

const BY_ID = new Map(CATS.map((c) => [c.id, c]));

export function getCat(id: string): CatDef | undefined {
  return BY_ID.get(id);
}

export function catsOfRarity(rarity: RarityId): CatDef[] {
  return CATS.filter((c) => c.rarity === rarity);
}
