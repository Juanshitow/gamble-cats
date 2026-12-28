/**
 * Acceso global al sonido. PreloadScene lo crea al terminar de cargar (`initAudio`); las escenas
 * piden `sfx()` para reproducir. El SoundManager de Phaser es del juego entero, no de una escena:
 * los sonidos siguen sonando aunque una escena se reinicie.
 */
import { createRng, randomSeed } from '../core/rng';
import { getSession } from '../session';
import { GENERATED_DIR, musicFile } from '../../art/assetKeys';
import { provideMusic } from '../debug/snapHooks';
import { Soundtrack, type MusicOutput } from './music';
import type { SfxId } from '../../art/assetKeys';
import { SfxPlayer, type PlayOptions, type SoundManagerLike } from './sfx';

let player: SfxPlayer | null = null;
let soundtrack: Soundtrack | null = null;
let output: AudioContext | undefined;

/** Phaser solo tiene estos dos si el navegador soporta Web Audio. */
type Sound = SoundManagerLike & Partial<MusicOutput>;

export function initAudio(sound: Sound): void {
  player ??= new SfxPlayer(
    sound,
    () => getSession().core.state.settings.volume,
    createRng(randomSeed()),
    () => performance.now(),
  );
  const { context, destination } = sound;
  output = context;
  soundtrack ??= new Soundtrack(context && destination ? { context, destination } : null, (id) =>
    fetch(GENERATED_DIR + musicFile(id)).then((file) => file.arrayBuffer()),
  );
  provideMusic(() => music().playing);
}

/** La música: PreloadScene le avisa en cada cuadro cómo va la partida, y ella decide sola. */
export function music(): Soundtrack {
  if (!soundtrack) throw new Error('El sonido no se inició (initAudio en PreloadScene)');
  return soundtrack;
}

export function sfx(): SfxPlayer {
  if (!player) throw new Error('El sonido no se inició (initAudio en PreloadScene)');
  return player;
}

/**
 * Un sonido de fondo (la lluvia, los pájaros). Antes del primer click el navegador no deja sonar nada, pero lo pedido queda
 * esperando y saldría todo junto: esos no se piden.
 */
export function ambience(id: SfxId, opts: PlayOptions): void {
  if (output && output.state !== 'running') return;
  sfx().play(id, opts);
}
