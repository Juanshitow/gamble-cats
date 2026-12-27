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
   * fichas al contador y abre el Árbol Cósmico; Mamá festeja.
   */
  rebirthRevealed: 'fx:rebirthRevealed',
  /** Click en la puerta de la Sala VIP: UIScene corre las cortinas y la muestra. */
  openLounge: 'fx:openLounge',
  /** La puerta terminó de abrirse por primera vez: UIScene avisa del regalo. */
  loungeOpened: 'fx:loungeOpened',
  /** Click en la salida: UIScene muestra la ventana de la deuda. */
  openDebt: 'fx:openDebt',
  /** Cayó un candado de la salida (`{ note, x, y }`): de ahí vuelan las fichas del premio. */
  lockBroken: 'fx:lockBroken',
} as const;
