/**
 * Avisos entre escenas solo de presentación (no son eventos del core): por ejemplo, UIScene avisa
 * cuándo festejar la subida de nivel, para que Mamá salte justo cuando cierras la tarjeta.
 * Viajan por `game.events`, que comparten todas las escenas.
 */
export const FX_EVENTS = {
  momLevelUp: 'fx:momLevelUp',
} as const;
