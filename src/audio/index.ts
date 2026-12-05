/**
 * Acceso global al sonido. PreloadScene lo crea al terminar de cargar (`initAudio`); las escenas
 * piden `sfx()` para reproducir. El SoundManager de Phaser es del juego entero, no de una escena:
 * los sonidos siguen sonando aunque una escena se reinicie.
 */
import { createRng, randomSeed } from '../core/rng';
import { getSession } from '../session';
import { SfxPlayer, type SoundManagerLike } from './sfx';

let player: SfxPlayer | null = null;

export function initAudio(sound: SoundManagerLike): void {
  player ??= new SfxPlayer(
    sound,
    () => getSession().core.state.settings.volume,
    createRng(randomSeed()),
    () => performance.now(),
  );
}

export function sfx(): SfxPlayer {
  if (!player) throw new Error('El sonido no se inició (initAudio en PreloadScene)');
  return player;
}
