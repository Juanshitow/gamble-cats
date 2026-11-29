import { AUTO, Game, Scale } from 'phaser';
import { PALETTE } from '../art/palette';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { TestScene } from './scenes/TestScene';
import './style.css';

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
  // Orden de escenas: solo la primera arranca sola; Boot decide a cuál pasar.
  scene: [BootScene, PreloadScene, TestScene],
};

new Game(config);
