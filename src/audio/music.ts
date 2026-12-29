/**
 * La música (docs/ARTE_Y_SONIDO.md §7.2): qué canción toca en cada momento y cómo se pasa de una a otra. Los cambios caen
 * sobre el pulso de lo que ya está sonando, por eso no usa el reproductor de Phaser, que no deja elegir el instante exacto:
 * le habla directo al sonido del navegador (Web Audio), con el mismo contexto que usa Phaser. Así espera al primer click y se
 * calla al cambiar de ventana, igual que los efectos.
 */
import {
  barSeconds,
  FRENZY_SOURCES,
  loopSeconds,
  MUSIC,
  STORY_MUSIC,
  type MusicCue,
  type MusicId,
} from '../data/music';
import type { StoryPageId } from '../data/story';
import type { Buff, Volume } from '../core/state';

/** Lo que se usa del sonido de Phaser. Sin Web Audio (`null`) no hay música, y el juego sigue igual. */
export interface MusicOutput {
  context: AudioContext;
  destination: AudioNode;
}

/** Con la puerta cerrada solo pasan los graves. */
const DOOR = { closedHz: 420, openHz: 20_000, seconds: 1.4 } as const;
/** Con menos Frenesí que esto por delante, la entrada va por la mitad: no se gasta en presentaciones. */
const SHORT_FRENZY_MS = 15_000;
/** Un respiro para programar lo que sigue: nada puede empezar en el pasado. */
const SOON = 0.05;
/** Cuánto tarda en irse la que sonaba, según el cambio (en segundos). */
const FADE = { cut: 0.06, toChase: 0.12, fromChase: 0.4, cross: 1.1 } as const;
/** Estas dos quedan en memoria; las de la historia se sueltan cuando terminan. */
const KEEP: readonly MusicId[] = ['lounge', 'chase'];

/** La que tiene que sonar en ese paso de la historia: la última que se pidió hasta ahí. */
export function cueAt(
  pages: readonly { readonly id: StoryPageId }[],
  page: number,
  step: number,
): MusicCue | undefined {
  for (let p = page; p >= 0; p--) {
    const id = pages[p]?.id;
    const cues = id && STORY_MUSIC[id];
    for (let s = p === page ? step : 9; cues && s >= 0; s--) if (s in cues) return cues[s];
  }
  return undefined;
}

/** Lo que le queda al Frenesí (o a la Hora Feliz) más largo, en ms: 0 si no hay ninguno. */
export function frenzyLeft(buffs: readonly Buff[]): number {
  return buffs.reduce(
    (max, b) => (FRENZY_SOURCES.includes(b.source) ? Math.max(max, b.msLeft) : max),
    0,
  );
}

/** El próximo pulso (o compás, según `every`) de una canción que empezó en `zero`. */
export function nextMark(zero: number, every: number, now: number): number {
  return zero + Math.ceil((now - zero) / every - 1e-6) * every;
}

/** Una canción sonando. `zero`: cuándo cae su primer compás, en el reloj del sonido. */
interface Voice {
  id: MusicId;
  zero: number;
  buffer: AudioBuffer;
  fadeIn: GainNode;
  fadeOut: GainNode;
  sources: Set<AudioBufferSourceNode>;
  leaving: boolean;
}

export class Soundtrack {
  private readonly bus: GainNode | null = null;
  private readonly door: BiquadFilterNode | null = null;
  private readonly buffers = new Map<MusicId, Promise<AudioBuffer | null>>();
  private voice: Voice | null = null;
  /** En qué compás del salón vuelve a entrar después de un Frenesí. */
  private loungeBar = 0;
  private story: MusicCue | undefined;
  private guest: MusicId | null = null;
  private cue: MusicCue | undefined;
  private frenzyMs = 0;
  private level = -1;

  constructor(
    private readonly output: MusicOutput | null,
    private readonly fetchTrack: (id: MusicId) => Promise<ArrayBuffer>,
  ) {
    if (!output) return;
    const { context, destination } = output;
    this.bus = context.createGain();
    this.door = context.createBiquadFilter();
    this.door.type = 'lowpass';
    this.door.frequency.value = DOOR.openHz;
    this.door.connect(this.bus).connect(destination);
  }

  /** Qué está sonando: `''` si nada (para `npm run snap`). */
  get playing(): string {
    if (!this.voice) return '';
    return this.cue?.muffled ? `${this.voice.id} (de lejos)` : this.voice.id;
  }

  /** ¿Se pidió una canción que todavía no entró? En un computador lento prepararla lleva un momento. */
  get arriving(): boolean {
    return !!this.cue && this.voice?.id !== this.cue.track;
  }

  /** La historia manda mientras está abierta: `undefined` la devuelve al juego. */
  setStory(cue: MusicCue | undefined): void {
    this.story = cue;
  }

  /** Alguien que trae su propia música al casino: el Barón. */
  setGuest(track: MusicId | null): void {
    this.guest = track;
  }

  /** Una vez por cuadro: el volumen, y si hay que cambiar de canción. */
  update(buffs: readonly Buff[], volume: Volume): void {
    if (!this.output || !this.bus) return;
    this.setLevel(volume.master * volume.music);
    this.frenzyMs = frenzyLeft(buffs);
    const cue = this.wanted();
    if (this.cue !== undefined && same(cue, this.cue)) return;
    const first = this.cue === undefined;
    this.cue = cue;
    if (cue) this.setDoor(cue.muffled ?? false, first);
    void this.change(cue);
  }

  /** Va bajando una canción que se va a necesitar pronto. */
  load(id: MusicId): Promise<AudioBuffer | null> {
    let loading = this.buffers.get(id);
    if (!loading) {
      const { output } = this;
      loading = output
        ? this.fetchTrack(id)
            .then((data) => output.context.decodeAudioData(data))
            // Sin conexión, o un navegador que no entiende el formato: se juega sin música.
            .catch(() => null)
        : Promise.resolve(null);
      this.buffers.set(id, loading);
    }
    return loading;
  }

  private wanted(): MusicCue {
    if (this.story !== undefined) return this.story;
    if (this.guest) return { track: this.guest };
    return { track: this.frenzyMs > 0 ? 'chase' : 'lounge' };
  }

  private setLevel(level: number): void {
    if (!this.output || !this.bus || level === this.level) return;
    const { gain } = this.bus;
    if (this.level < 0) gain.value = level;
    else gain.setTargetAtTime(level, this.output.context.currentTime, 0.04);
    this.level = level;
  }

  private setDoor(closed: boolean, atOnce: boolean): void {
    if (!this.output || !this.door) return;
    const { frequency } = this.door;
    const hz = closed ? DOOR.closedHz : DOOR.openHz;
    const now = this.output.context.currentTime;
    if (atOnce || !this.voice) {
      frequency.cancelScheduledValues(now);
      frequency.setValueAtTime(hz, now);
    } else frequency.setTargetAtTime(hz, now, DOOR.seconds / 4);
  }

  private async change(cue: MusicCue): Promise<void> {
    if (!cue) {
      if (this.output) this.leave(this.output.context.currentTime, FADE.cut);
      return;
    }
    if (this.voice?.id !== cue.track) {
      const buffer = await this.load(cue.track);
      // Mientras bajaba, el momento pudo haber pasado.
      if (!buffer || this.cue?.track !== cue.track || this.voice?.id === cue.track) return;
      this.enter(cue.track, buffer);
    }
    // Ya hay música: baja la del Frenesí, que cuando llega no avisa.
    if (this.story === undefined) void this.load('chase');
  }

  private enter(id: MusicId, buffer: AudioBuffer): void {
    if (!this.output) return;
    const now = this.output.context.currentTime + SOON;
    const before = this.voice?.id;
    if (id === 'chase') {
      const { leadIn } = MUSIC.chase;
      const skip = this.frenzyMs < SHORT_FRENZY_MS ? leadIn / 2 : 0;
      const at = this.voice ? nextMark(this.voice.zero, barSeconds(this.voice.id) / 4, now) : now;
      // El redoble suena encima del salón, que se calla justo cuando explota.
      this.leave(at + leadIn - skip, FADE.toChase);
      this.start(id, buffer, at, skip, 0.02);
    } else if (id === 'lounge' && before === 'chase' && this.voice) {
      const at = nextMark(this.voice.zero, barSeconds('chase'), now);
      this.leave(at, FADE.fromChase);
      this.start(id, buffer, at, this.loungeBar * barSeconds('lounge'), 0.02);
    } else {
      this.leave(now, FADE.cross);
      this.start(id, buffer, now, 0, before ? 0.5 : 0.02);
    }
  }

  /** `offset`: desde qué segundo del archivo. */
  private start(id: MusicId, buffer: AudioBuffer, at: number, offset: number, fade: number): void {
    if (!this.output || !this.door) return;
    const { context } = this.output;
    const [fadeIn, fadeOut] = [context.createGain(), context.createGain()];
    fadeIn.gain.setValueAtTime(0, at);
    fadeIn.gain.linearRampToValueAtTime(1, at + fade);
    fadeIn.connect(fadeOut).connect(this.door);
    const zero = at - offset + MUSIC[id].leadIn;
    const voice: Voice = { id, zero, buffer, fadeIn, fadeOut, sources: new Set(), leaving: false };
    this.voice = voice;
    this.playPass(voice, 0, at, offset);
    this.playPass(voice, 1);
  }

  /**
   * Una vuelta de la canción. La siguiente queda programada desde antes, y empieza mientras se apaga el último acorde de esta:
   * así no se nota la costura.
   */
  private playPass(voice: Voice, pass: number, at?: number, offset?: number): void {
    if (!this.output) return;
    const source = this.output.context.createBufferSource();
    source.buffer = voice.buffer;
    source.connect(voice.fadeIn);
    source.onended = () => {
      source.disconnect();
      voice.sources.delete(source);
      if (!voice.leaving) this.playPass(voice, pass + 2);
      else if (voice.sources.size === 0) {
        voice.fadeOut.disconnect();
        if (!KEEP.includes(voice.id) && this.voice?.id !== voice.id) this.buffers.delete(voice.id);
      }
    };
    voice.sources.add(source);
    source.start(at ?? voice.zero + pass * loopSeconds(voice.id), offset ?? MUSIC[voice.id].leadIn);
  }

  /** La que suena se va: baja desde `at` y tarda `seconds`. */
  private leave(at: number, seconds: number): void {
    const { voice } = this;
    if (!voice) return;
    this.voice = null;
    voice.leaving = true;
    if (voice.id === 'lounge') {
      const bars = Math.ceil((at - voice.zero) / barSeconds('lounge') - 1e-6);
      this.loungeBar = bars % MUSIC.lounge.bars;
    }
    voice.fadeOut.gain.setValueAtTime(1, at);
    voice.fadeOut.gain.linearRampToValueAtTime(0, at + seconds);
    for (const source of voice.sources) source.stop(at + seconds + SOON);
  }
}

function same(a: MusicCue, b: MusicCue | undefined): boolean {
  return a?.track === b?.track && (a?.muffled ?? false) === (b?.muffled ?? false);
}
