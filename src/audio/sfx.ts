/**
 * Gestor de efectos de sonido (docs/ARTE_Y_SONIDO.md §7.1):
 * - Cada sonido que se repite cambia un poco de tono al azar (±8%): así 30 clicks no suenan a
 *   "ametralladora" del mismo sample.
 * - Máximo 4 copias del mismo sonido a la vez: cada sonido tiene 4 "voces" reutilizables (un pool);
 *   si las 4 están sonando, se reinicia la que empezó primero.
 * - Volumen = maestro × efectos (de los ajustes de la partida) × el del propio sonido.
 *
 * No importa Phaser: recibe algo con la forma del SoundManager (así se prueba con un falso).
 */
import type { SfxId } from '../../art/assetKeys';
import type { Rng } from '../core/rng';
import type { Volume } from '../core/state';

/** Variación de tono al azar en cada reproducción (±8%). */
export const PITCH_VARIANCE = 0.08;
/** Máximo de copias del mismo sonido sonando a la vez. */
export const VOICES_PER_SOUND = 4;

/** Lo mínimo de un sonido de Phaser que se usa aquí. */
export interface VoiceLike {
  readonly isPlaying: boolean;
  play(config: { rate: number; volume: number }): boolean;
  stop(): boolean;
}

export interface SoundManagerLike {
  add(key: string): VoiceLike;
}

export interface PlayOptions {
  /** Multiplicador de tono (1 = normal, 1.5 = una quinta más agudo). */
  pitch?: number;
  /** Variar el tono al azar (±8%). Por defecto sí. */
  vary?: boolean;
  /** Volumen propio de esta reproducción (0–1), se multiplica por los ajustes. */
  volume?: number;
}

interface Voices {
  list: VoiceLike[];
  /** Cuándo empezó cada voz (para reiniciar la más vieja si están todas ocupadas). */
  startedAt: number[];
}

export class SfxPlayer {
  private voices = new Map<SfxId, Voices>();

  constructor(
    private readonly sound: SoundManagerLike,
    private readonly volume: () => Volume,
    private readonly rng: Rng,
    private readonly now: () => number,
  ) {}

  play(id: SfxId, opts: PlayOptions = {}): void {
    const { master, sfx } = this.volume();
    const volume = master * sfx * (opts.volume ?? 1);
    if (volume <= 0) return;
    const vary = opts.vary ?? true;
    const jitter = vary ? 1 + (this.rng.next() * 2 - 1) * PITCH_VARIANCE : 1;
    const voice = this.pickVoice(id);
    voice.stop();
    voice.play({ rate: (opts.pitch ?? 1) * jitter, volume });
  }

  /** Una voz libre del sonido o, si las 4 están sonando, la que empezó primero. */
  private pickVoice(id: SfxId): VoiceLike {
    let v = this.voices.get(id);
    if (!v) {
      v = { list: [], startedAt: [] };
      this.voices.set(id, v);
    }
    let index = v.list.findIndex((voice) => !voice.isPlaying);
    if (index < 0 && v.list.length < VOICES_PER_SOUND) {
      v.list.push(this.sound.add(id));
      v.startedAt.push(0);
      index = v.list.length - 1;
    }
    if (index < 0) {
      index = 0;
      v.startedAt.forEach((t, i) => {
        if (t < (v.startedAt[index] ?? Infinity)) index = i;
      });
    }
    v.startedAt[index] = this.now();
    return v.list[index] as VoiceLike;
  }
}

/** Ventana del "combo" de sonido: un click a menos de esto del anterior sube la racha (GDD §2.1). */
export const STREAK_WINDOW_MS = 600;
/** Cuánto sube el tono por click de racha, y hasta cuántos clicks. */
export const STREAK_PITCH_STEP = 0.025;
export const STREAK_MAX = 20;

/**
 * Racha de clicks rápidos, solo para el sonido y los efectos: el "pop" sube de tono mientras
 * clickeas rápido y vuelve a su tono si paras. No da ningún bonus: el combo de verdad (con
 * multiplicador) llega en el Hito 5 y reemplaza a esto.
 */
export class ClickStreak {
  private count = 0;
  private last = -Infinity;

  /** Registra un click y devuelve la racha actual (0 = click suelto). */
  hit(now: number): number {
    this.count = now - this.last <= STREAK_WINDOW_MS ? this.count + 1 : 0;
    this.last = now;
    return this.count;
  }

  /** Multiplicador de tono del pop para una racha (1 → 1,5). */
  static pitch(streak: number): number {
    return 1 + Math.min(streak, STREAK_MAX) * STREAK_PITCH_STEP;
  }
}
