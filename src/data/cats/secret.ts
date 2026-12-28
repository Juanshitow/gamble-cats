/**
 * Los gatos secretos: no salen de ningún huevo, así que no cuentan para los descubiertos ni para las probabilidades. El
 * Catdex los muestra recién cuando los conociste.
 */
import type { CatDef } from './defineCat.ts';

export type SecretCat = Pick<CatDef, 'id' | 'nameKey' | 'descKey'> & { sprite: string };

/** El Barón Zarpas: aparece al ver el final. */
export const BARON: SecretCat = {
  id: 'baron',
  nameKey: 'cats.baron.name',
  descKey: 'cats.baron.desc',
  sprite: 'cat_baron',
};
