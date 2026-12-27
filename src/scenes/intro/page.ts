/** Lo que toda página de la intro sabe hacer. La escena (IntroScene) las pasa; cada una mueve lo suyo. */
import type { Scene } from 'phaser';
import type { IntroPiece } from '../../../art/backgrounds/introLayout';
import type { Rng } from '../../core/rng';

export interface IntroPage {
  /** `now`: ms desde que se abrió la página. */
  update(now: number, delta: number): void;
  /** Un último gesto antes de darse vuelta; devuelve cuánto dura (ms). */
  leave(): number;
}

/** Arma la página dentro de `root`, que es la hoja que se da vuelta. */
export type BuildIntroPage = (
  scene: Scene,
  root: Phaser.GameObjects.Container,
  rng: Rng,
) => IntroPage;

/** Un pedazo de la ilustración que cambia: el cuadro 0 es la ilustración misma, así que se esconde. */
export class SwapPiece {
  private readonly image: Phaser.GameObjects.Image;

  constructor(
    scene: Scene,
    root: Phaser.GameObjects.Container,
    texture: string,
    private readonly id: string,
    at: IntroPiece,
  ) {
    this.image = scene.add.image(at.x, at.y, texture, `${id}1`).setOrigin(0, 0).setVisible(false);
    root.add(this.image);
  }

  show(frame: number): void {
    this.image.setVisible(frame > 0);
    if (frame > 0) this.image.setFrame(`${this.id}${frame}`);
  }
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
