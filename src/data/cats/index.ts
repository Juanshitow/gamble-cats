/**
 * Índice de todos los gatos. Un gato nuevo = su archivo en esta carpeta + añadirlo a la lista
 * (en el orden del Catdex: por rareza y luego como aparecen en docs/GDD.md §4).
 */
import type { RarityId } from '../rarities';
import type { CatDef } from './defineCat';

import michiPan from './michi_pan';
import bolita from './bolita';
import siestas from './siestas';
import calcetines from './calcetines';
import fichita from './fichita';
import dadito from './dadito';
import bigotes from './bigotes';
import ovillo from './ovillo';
import crupier from './crupier';
import trebol from './trebol';
import maneki from './maneki';
import herradura from './herradura';
import asDeGatos from './as_de_gatos';
import tragamonedas from './tragamonedas';
import magnate from './magnate';
import djMiau from './dj_miau';
import reyPoker from './rey_poker';
import ruleta from './ruleta';
import jackpot from './jackpot';
import schrodinger from './schrodinger';
import fenix from './fenix';
import luna from './luna';
import infinito from './infinito';
import bigBang from './big_bang';

export type { CatDef } from './defineCat';

export const CATS: readonly CatDef[] = [
  michiPan,
  bolita,
  siestas,
  calcetines,
  fichita,
  dadito,
  bigotes,
  ovillo,
  crupier,
  trebol,
  maneki,
  herradura,
  asDeGatos,
  tragamonedas,
  magnate,
  djMiau,
  reyPoker,
  ruleta,
  jackpot,
  schrodinger,
  fenix,
  luna,
  infinito,
  bigBang,
];

const BY_ID = new Map(CATS.map((c) => [c.id, c]));

export function getCat(id: string): CatDef | undefined {
  return BY_ID.get(id);
}

export function catsOfRarity(rarity: RarityId): CatDef[] {
  return CATS.filter((c) => c.rarity === rarity);
}
