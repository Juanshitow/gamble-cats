/**
 * Monedas que vuelan en arco hasta el contador de dinero (GDD §9.3). Salen desparramadas, una
 * tras otra, y aceleran al acercarse (como si el contador las "chupara"). Cada una avisa al llegar,
 * para que el contador sume y suene "cling".
 *
 * Las monedas son sprites de un pool (se reutilizan, como los textos flotantes).
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey } from '../../art/assetKeys';
import type { Rng } from '../core/rng';
import { arcPoint, type Pt } from './math';

const MAX_COINS = 40;
const STAGGER_MS = 45;
const FLY_MS = 520;
const SCATTER = { x: 26, y: 14 } as const;

export class CoinFlight {
  private pool: Phaser.GameObjects.Sprite[] = [];

  /** `anim`: la animación que gira mientras vuela (las monedas o las fichas del renacer). */
  constructor(
    private readonly scene: Scene,
    private readonly rng: Rng,
    private readonly depth: number,
    private readonly anim = animKey('coin', 'spin'),
  ) {}

  /**
   * Lanza `count` monedas de `from` a `to`. `onLand(i, last)` se llama al llegar cada una
   * (si el pool se queda corto, salen menos monedas, pero `last` siempre llega).
   */
  fly(from: Pt, to: Pt, count: number, onLand: (index: number, last: boolean) => void): void {
    const coins: Phaser.GameObjects.Sprite[] = [];
    for (let i = 0; i < count; i++) {
      const coin = this.take();
      if (!coin) break;
      coins.push(coin);
    }
    if (coins.length === 0) {
      onLand(0, true);
      return;
    }
    // Las duraciones varían un poco: "la última" es la última en llegar, no la última en salir.
    let landed = 0;
    coins.forEach((coin, i) => {
      const start = {
        x: from.x + this.rng.int(-SCATTER.x, SCATTER.x),
        y: from.y + this.rng.int(-SCATTER.y, SCATTER.y),
      };
      const lift = 30 + this.rng.int(0, 30);
      coin
        .setPosition(Math.round(start.x), Math.round(start.y))
        .setVisible(true)
        .setActive(true)
        .setScale(1)
        .play({ key: this.anim, startFrame: this.rng.int(0, 3) });
      this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        delay: i * STAGGER_MS,
        duration: FLY_MS + this.rng.int(-60, 60),
        ease: 'Quad.easeIn',
        onUpdate: (tw) => {
          const p = arcPoint(start, to, lift, tw.getValue() ?? 1);
          coin.setPosition(Math.round(p.x), Math.round(p.y));
        },
        onComplete: () => {
          coin.stop().setVisible(false).setActive(false);
          landed++;
          onLand(i, landed === coins.length);
        },
      });
    });
  }

  private take(): Phaser.GameObjects.Sprite | null {
    const free = this.pool.find((c) => !c.active);
    if (free) return free;
    if (this.pool.length >= MAX_COINS) return null;
    const coin = this.scene.add.sprite(0, 0, ATLAS.key).setDepth(this.depth);
    this.pool.push(coin);
    return coin;
  }
}
