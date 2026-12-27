/** La lluvia de la página 1: gotas de cerca y de lejos, y las que salpican en el piso. */
import type { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../../art/assetKeys';
import { INTRO_ART } from '../../../art/backgrounds/introLayout';
import type { Rng } from '../../core/rng';

/** Cuántas y a qué velocidad caen (px por segundo). */
const NEAR = { count: 46, speed: 430 } as const;
const FAR = { count: 60, speed: 260 } as const;
/** Por cada píxel que bajan, cuánto las corre el viento hacia la izquierda. */
const SLANT = 0.28;
/** Donde pegan las de lejos y las de cerca. */
const FLOOR = { far: 264, near: INTRO_ART.h } as const;
const SPLASHES = 12;
const SPLASH_EVERY = 70;

interface Drop {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  speed: number;
  floor: number;
}

export class Rain {
  private readonly drops: Drop[];
  private readonly splashes: Phaser.GameObjects.Sprite[];
  private nextSplash = 0;
  private turn = 0;

  constructor(
    scene: Scene,
    root: Phaser.GameObjects.Container,
    private readonly rng: Rng,
  ) {
    const drop = (near: boolean): Drop => {
      const frame = frameName('intro_rain', near ? 'near' : 'far', 0);
      const image = scene.add.image(0, 0, ATLAS.key, frame).setOrigin(0, 0);
      const floor = near ? FLOOR.near : FLOOR.far;
      root.add(image);
      return {
        image,
        x: rng.int(0, INTRO_ART.w + 80),
        y: rng.int(-12, floor),
        speed: near ? NEAR.speed : FAR.speed,
        floor,
      };
    };
    this.drops = [
      ...Array.from({ length: FAR.count }, () => drop(false)),
      ...Array.from({ length: NEAR.count }, () => drop(true)),
    ];
    this.splashes = Array.from({ length: SPLASHES }, () => {
      const sprite = scene.add.sprite(0, 0, ATLAS.key).setOrigin(0.5, 1).setVisible(false);
      sprite.on('animationcomplete', () => sprite.setVisible(false));
      root.add(sprite);
      return sprite;
    });
  }

  update(now: number, delta: number): void {
    const step = Math.min(delta, 50) / 1000;
    for (const d of this.drops) {
      d.y += d.speed * step;
      d.x -= d.speed * step * SLANT;
      if (d.y > d.floor) {
        d.y = -12 - this.rng.int(0, 30);
        d.x = this.rng.int(0, INTRO_ART.w + 80);
      }
      d.image.setPosition(Math.round(d.x), Math.round(d.y));
    }
    if (now < this.nextSplash) return;
    this.nextSplash = now + SPLASH_EVERY;
    const splash = this.splashes[this.turn++ % this.splashes.length];
    splash
      ?.setPosition(this.rng.int(10, INTRO_ART.w - 10), this.rng.int(FLOOR.far + 4, FLOOR.near - 2))
      .setVisible(true)
      .play(animKey('intro_splash', 'default'));
  }
}
