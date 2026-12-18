/**
 * Avisos entre escenas solo de presentación (no son eventos del core): por ejemplo, UIScene avisa
 * cuándo festejar la subida de nivel, para que Mamá salte justo cuando cierras la tarjeta.
 * Viajan por `game.events`, que comparten todas las escenas.
 */
export const FX_EVENTS = {
  /** UIScene anunció que Mamá subió de nivel: `{ level }` (el del core; el que se ve es level + 1). */
  momLevelUp: 'fx:momLevelUp',
  /** CasinoScene abrió un huevo: `{ eggId, x, y }` (de ahí sube al centro en las rarezas altas). */
  eggOpened: 'fx:eggOpened',
  /** UIScene empezó la secuencia de ese huevo (`{ eggId }`): su copia ya sube, el original se va. */
  eggLifted: 'fx:eggLifted',
  /**
   * RebirthScene retiró el oro: la partida nueva ya se ve (`{ chips }`). UIScene hace volar las
   * fichas al contador y abre la Tienda VIP; Mamá festeja.
   */
  rebirthRevealed: 'fx:rebirthRevealed',
  /** Click en el puesto de una mesa del casino (`{ table }`): UIScene abre su ventana. */
  openTable: 'fx:openTable',
} as const;
