/**
 * Acceso global al sonido. PreloadScene lo crea al terminar de cargar (`initAudio`), y recién ahí bajan los efectos;
 * las escenas piden `sfx()` para reproducir. El SoundManager de Phaser es del juego entero, no de una escena:
 * los sonidos siguen sonando aunque una escena se reinicie.
 */
import { createRng, randomSeed } from '../core/rng';
import { getSession } from '../session';
import { GENERATED_DIR, musicFile, SFX_IDS, SFX_PACK, sfxFile } from '../../art/assetKeys';
import { provideMusic, reportLoadedAudio } from '../debug/snapHooks';
import { Soundtrack, type MusicOutput } from './music';
import type { SfxId } from '../../art/assetKeys';
import { SfxPlayer, type PlayOptions, type VoiceLike } from './sfx';
import { loadSounds } from './sfxPack';

let player: SfxPlayer | null = null;
let soundtrack: Soundtrack | null = null;
let output: AudioContext | undefined;

/** Phaser solo tiene estos dos si el navegador soporta Web Audio. */
type Sound = { add(key: string): VoiceLike } & Partial<MusicOutput>;

/** Dónde guarda Phaser los sonidos listos para usar. */
interface SoundCache {
  add(key: string, sound: AudioBuffer): unknown;
}

const loaded = new Set<SfxId>();

const download = (file: string): Promise<ArrayBuffer> =>
  fetch(GENERATED_DIR + file).then((res) => res.arrayBuffer());

/** Los efectos bajan por detrás: nadie los espera, y el que todavía no llegó no suena. */
function loadSfx(context: AudioContext, cache: SoundCache): void {
  const source = {
    pack: () => download(SFX_PACK),
    single: (id: string) => download(sfxFile(id as SfxId)),
    decode: (data: ArrayBuffer) => context.decodeAudioData(data),
  };
  void loadSounds(SFX_IDS, source, (id, buffer) => {
    cache.add(id, buffer);
    loaded.add(id);
    reportLoadedAudio(id);
  });
}

export function initAudio(sound: Sound, cache: SoundCache): void {
  player ??= new SfxPlayer(
    { add: (id) => (loaded.has(id) ? sound.add(id) : null) },
    () => getSession().core.state.settings.volume,
    createRng(randomSeed()),
    () => performance.now(),
  );
  const { context, destination } = sound;
  output = context;
  if (context) loadSfx(context, cache);
  soundtrack ??= new Soundtrack(context && destination ? { context, destination } : null, (id) =>
    download(musicFile(id)),
  );
  provideMusic({ playing: () => music().playing, arriving: () => music().arriving });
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
