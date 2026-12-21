/**
 * Las bombitas de una máquina o una mesa (sprite `slots_bulb`): quietas alternan despacio, jugando
 * corren y al ganar titilan. Con "Reducir efectos" alternan muy despacio, pase lo que pase.
 */
import type { Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { effectsReduced } from '../fx/effects';
import type { Pt } from '../fx/math';

/** Cada cuánto cambian (ms). */
const BULB_MS = { idle: 420, spin: 70, win: 110 } as const;
const BULB_REDUCED_MS = 900;
const WIN_LIGHTS_MS = 2600;

export type Lights = keyof typeof BULB_MS;

export class BulbRing {
  readonly images: Phaser.GameObjects.Image[];
  private lights: Lights = 'idle';
  private spinMs: number = BULB_MS.spin;
  private step = 0;
  private nextAt = 0;
  private winUntil = 0;

  constructor(
    private readonly scene: Scene,
    spots: readonly Pt[],
  ) {
    this.images = spots.map((p) =>
      scene.add.image(p.x, p.y, ATLAS.key, frameName('slots_bulb', 'off', 0)).setOrigin(0, 0),
    );
  }

  /** `spinMs`: cada cuánto avanzan al correr (menos = más rápido). */
  set(lights: Lights, spinMs: number = BULB_MS.spin): void {
    this.lights = lights;
    this.spinMs = spinMs;
    this.nextAt = 0;
    if (lights === 'win') this.winUntil = this.scene.time.now + WIN_LIGHTS_MS;
  }

  update(): void {
    const { now } = this.scene.time;
    if (now < this.nextAt) return;
    if (this.lights === 'win' && now > this.winUntil) this.lights = 'idle';
    const reduced = effectsReduced();
    const lights = reduced ? 'idle' : this.lights;
    const every = lights === 'spin' ? this.spinMs : BULB_MS[lights];
    this.nextAt = now + (reduced ? BULB_REDUCED_MS : every);
    this.step = (this.step + 1) % 4;
    this.images.forEach((bulb, i) => {
      const chase = (i + 4 - this.step) % 4 < 2;
      const blink = (i + this.step) % 2 === 0;
      const on = lights === 'spin' ? chase : blink;
      bulb.setFrame(frameName('slots_bulb', on ? 'on' : 'off', 0));
    });
  }
}
