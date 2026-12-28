/** Lo que toda página de la intro y del final sabe hacer. La escena (StoryScene) las pasa; cada una mueve lo suyo. */
import type { Rng } from '../../core/rng';
import type { PerStep, StoryPageId } from '../../data/story';
import type { Stage } from './stage';

export interface StoryPage {
  /** `now`: ms desde que se abrió la página; `since`: ms desde que empezó el paso `step` (el primero es 0). */
  update(now: number, delta: number, step: number, since: number): void;
  /** Un último gesto antes de darse vuelta; devuelve cuánto dura (ms). */
  leave(): number;
}

export interface StoryPageDef<Id extends StoryPageId = StoryPageId> {
  /** Cuánto se recorta de arriba de la ilustración, que es más alta que su lugar. Con `Stage.look` no hace falta. */
  cropTop?: number;
  /** Cuánto dura lo que se mueve en cada paso (ms). Hasta entonces no se puede seguir: así nadie se pierde nada. */
  settle: PerStep<Id>;
  build(stage: Stage<Id>, rng: Rng): StoryPage;
}

/** Avance de 0 a 1 de algo que empezó en `from` y dura `ms`. */
export function progress(now: number, from: number, ms: number): number {
  return Math.min(1, Math.max(0, (now - from) / ms));
}

/** Arranca rápido y frena suave. */
export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** Arranca y frena suave. */
export function easeInOut(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Adónde mira la cámara, y cuánto se acerca. */
export type View = Readonly<Record<'x' | 'y' | 'zoom', number>>;

export function between(a: View, b: View, t: number): View {
  const mix = (k: keyof View): number => a[k] + (b[k] - a[k]) * t;
  return { x: mix('x'), y: mix('y'), zoom: mix('zoom') };
}

/** Un número de 0 a 1 para un efecto que late solo: `period` ms por vuelta. */
export function pulse(now: number, period: number): number {
  return 0.5 + 0.5 * Math.sin((now / period) * Math.PI * 2);
}

export function show(el: HTMLElement, on: boolean): void {
  el.style.visibility = on ? 'visible' : 'hidden';
}

/** Cuánto se ve algo; del todo transparente, se esconde: así el navegador no lo mezcla para nada. */
export function fade(el: HTMLElement, opacity: number): void {
  el.style.opacity = String(opacity);
  show(el, opacity > 0);
}

/** Una seguidilla corta de cuadros: `[cuadro, ms]`, uno detrás del otro. */
export type Beat = readonly (readonly [frame: number, ms: number])[];

/** Qué cuadro toca a los `t` ms de haber empezado; `null` cuando ya terminó. */
export function beatAt(beat: Beat, t: number): number | null {
  let left = t;
  for (const [frame, ms] of beat) {
    if (left < ms) return frame;
    left -= ms;
  }
  return null;
}

/** Cosas que pasan cada tanto, de a una y a destiempo (un parpadeo, una falla del neón). */
export class NowAndThen<Id extends string> {
  private readonly ids: readonly Id[];
  private id: Id;
  private startsAt: number;

  constructor(
    private readonly beats: Readonly<Record<Id, Beat>>,
    private readonly every: readonly [min: number, max: number],
    private readonly rng: Rng,
  ) {
    this.ids = Object.keys(beats) as Id[];
    this.id = this.pick();
    this.startsAt = rng.int(every[0], every[1]);
  }

  /** El cuadro de `id` en este momento: 0 si no le toca. */
  frame(id: Id, now: number): number {
    if (now < this.startsAt) return 0;
    const frame = beatAt(this.beats[this.id], now - this.startsAt);
    if (frame === null) {
      this.id = this.pick();
      this.startsAt = now + this.rng.int(this.every[0], this.every[1]);
      return 0;
    }
    return id === this.id ? frame : 0;
  }

  private pick(): Id {
    return this.rng.pick(this.ids);
  }
}
