/**
 * Avisos entre escenas solo de presentación (no son eventos del core): por ejemplo, UIScene avisa
 * cuándo festejar la subida de nivel, para que Mamá salte justo cuando cierras la tarjeta.
 * Viajan por `game.events`, que comparten todas las escenas.
 */
export const FX_EVENTS = {
  momLevelUp: 'fx:momLevelUp',
  /** CasinoScene abrió un huevo: `{ eggId, x, y }` (de ahí sube al centro en las rarezas altas). */
  eggOpened: 'fx:eggOpened',
  /** UIScene empezó la secuencia de ese huevo (`{ eggId }`): su copia ya sube, el original se va. */
  eggLifted: 'fx:eggLifted',
} as const;
