import { AUTO, Game, Scale } from 'phaser';
import { PALETTE } from '../art/palette';
import { BootScene } from './scenes/BootScene';
import { CasinoScene } from './scenes/CasinoScene';
import { EndingScene } from './scenes/EndingScene';
import { GuideScene } from './scenes/GuideScene';
import { IntroScene } from './scenes/IntroScene';
import { MenuScene } from './scenes/MenuScene';
import { PreloadScene } from './scenes/PreloadScene';
import { RebirthScene } from './scenes/RebirthScene';
import { UIScene } from './scenes/UIScene';
import { VipScene } from './scenes/VipScene';
import { initSession } from './session';

/** Resolución base del juego: todo se dibuja en 640×360 y luego se escala al tamaño de la ventana. */
export const GAME_WIDTH = 640;
export const GAME_HEIGHT = 360;

const config: Phaser.Types.Core.GameConfig = {
  type: AUTO, // WebGL si está disponible (lo normal hoy), si no Canvas.
  parent: 'game-container',
  backgroundColor: PALETTE.night_1,
  // pixelArt: escalado "vecino más cercano" (píxeles nítidos). En Phaser 4 roundPixels viene
  // apagado por defecto; lo activamos explícito para que los sprites caigan en píxeles enteros.
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Scale.FIT, // cabe en la ventana manteniendo la proporción 16:9 (con franjas si sobra)
    autoCenter: Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  banner: false,
  disableContextMenu: true,
  // Orden de escenas: solo la primera arranca sola; Boot decide a cuál pasar. Las que van más
  // tarde en la lista se dibujan encima: UIScene (el HUD) queda sobre CasinoScene.
  scene: [
    BootScene,
    PreloadScene,
    CasinoScene,
    UIScene,
    VipScene,
    RebirthScene,
    GuideScene,
    MenuScene,
    IntroScene,
    EndingScene,
  ],
};

// La partida se carga antes de arrancar Phaser: las escenas la encuentran lista con getSession().
initSession();
new Game(config);
