/**
 * La Ficha Dorada en pantalla (GDD §6): aparece girando en un lugar libre de la pared, flota,
 * suelta brillitos y, en sus últimos 3 segundos, parpadea. Click: la agarra (el core elige el
 * premio). Si nadie la toca, se va con un "puf".
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey } from '../../art/assetKeys';
import { FRONT, SCREEN, STAGE_X } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { GameEvents } from '../core/events';
import type { Rng } from '../core/rng';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import type { Particles } from '../fx/particles';
import type { Session } from '../session';

/** Dónde puede aparecer: sobre la pared y las tragamonedas, lejos del HUD y de los cajones. */
const AREA = { x: [140, SCREEN.width - 60], y: [62, 200] } as const;
/** Mamá y su cabeza (con los accesorios): la ficha no aparece encima. */
const MOM_ZONE = { x: STAGE_X - 70, y: FRONT.mom.y - 120, w: 140, h: 120 } as const;
/** Desde cuánto antes de irse parpadea. */
const BLINK_FROM_MS = 3000;
const BLINK_MS = 160;
const SPARKLE_EVERY_MS = 420;
const GOLD = ['gold_4', 'gold_3', 'white'] as const;
/** Se dibuja al doble (32×32): a 16 px se perdía entre las luces del casino. */
const SCALE = 2;

export class GoldenChipView {
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private id = -1;
  private timers: Phaser.Time.TimerEvent[] = [];
  /** Lo que falta para que empiece a parpadear (se detiene con las visitas en pausa). */
  private blinkWait: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    private readonly particles: Particles,
    private readonly rng: Rng,
  ) {
    // Si la escena se reconstruye con una ficha en pantalla, vuelve a aparecer.
    const chip = session.core.activeChip();
    if (chip) this.show(chip.id, chip.msLeft, false);
  }

  /** Dónde está la ficha ahora (para que el premio salga de ahí). */
  get position(): { x: number; y: number } | null {
    return this.sprite ? { x: this.sprite.x, y: this.sprite.y } : null;
  }

  /** Cada frame: con el juego en pausa, la ficha no se acerca a irse. */
  update(): void {
    if (this.blinkWait) this.blinkWait.paused = this.session.core.visitsPaused();
  }

  onSpawned({ id, lifetimeMs }: GameEvents['chip:spawned']): void {
    this.show(id, lifetimeMs, true);
  }

  onExpired({ id }: GameEvents['chip:expired']): void {
    if (id !== this.id || !this.sprite) return;
    this.particles.burst('puff', this.sprite.x, this.sprite.y, 4);
    this.clear();
  }

  /** La agarraste: estallido dorado. El cartel del premio lo pone UIScene. */
  onCollected({ id }: GameEvents['chip:collected']): void {
    if (id !== this.id || !this.sprite) return;
    const { x, y } = this.sprite;
    sfx().play('chip_collect', { vary: false });
    this.particles.burst('ring', x, y, 1, { tint: paletteInt('gold_4') });
    this.particles.burst('sparkle', x, y, 14, { tint: GOLD.map((c) => paletteInt(c)) });
    this.particles.burst('coin', x, y, 8);
    this.clear();
  }

  private show(id: number, msLeft: number, animate: boolean): void {
    this.clear();
    this.id = id;
    const { x, y } = this.pickSpot();
    const sprite = this.scene.add
      .sprite(x, y, ATLAS.key)
      .setDepth(this.depth)
      .setScale(SCALE)
      .play(animKey('golden_chip', 'spin'));
    this.sprite = sprite;
    sprite.setInteractive({ useHandCursor: true });
    sprite.on('pointerdown', () => this.session.core.collectChip(id));
    registerSnapPoint('chip', x, y);

    if (animate) {
      sfx().play('chip_appear', { vary: false });
      sprite.setScale(0);
      this.scene.tweens.add({
        targets: sprite,
        scale: SCALE,
        duration: 320,
        ease: 'Back.easeOut(3)',
      });
      this.particles.burst('ring', x, y, 1, { tint: paletteInt('gold_3') });
    }
    // Flota arriba y abajo.
    this.scene.tweens.add({
      targets: sprite,
      y: y - 4,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.timers.push(
      this.scene.time.addEvent({
        delay: SPARKLE_EVERY_MS,
        loop: true,
        callback: () => {
          const dx = this.rng.int(-16, 16);
          const dy = this.rng.int(-16, 16);
          this.particles.burst('sparkle', sprite.x + dx, sprite.y + dy, 1, {
            tint: paletteInt('gold_4'),
          });
        },
      }),
    );
    // Últimos segundos: parpadea para avisar que se va.
    this.blinkWait = this.scene.time.delayedCall(Math.max(0, msLeft - BLINK_FROM_MS), () => {
      this.timers.push(
        this.scene.time.addEvent({
          delay: BLINK_MS,
          loop: true,
          callback: () => sprite.setVisible(!sprite.visible),
        }),
      );
    });
    this.timers.push(this.blinkWait);
  }

  private pickSpot(): { x: number; y: number } {
    for (let i = 0; i < 30; i++) {
      const x = this.rng.int(AREA.x[0], AREA.x[1]);
      const y = this.rng.int(AREA.y[0], AREA.y[1]);
      const inMom =
        x > MOM_ZONE.x - 10 &&
        x < MOM_ZONE.x + MOM_ZONE.w + 10 &&
        y > MOM_ZONE.y - 10 &&
        y < MOM_ZONE.y + MOM_ZONE.h;
      if (!inMom) return { x, y };
    }
    return { x: AREA.x[1] - 40, y: AREA.y[0] + 20 };
  }

  private clear(): void {
    for (const timer of this.timers) timer.remove();
    this.timers = [];
    this.blinkWait = null;
    if (this.sprite) {
      this.scene.tweens.killTweensOf(this.sprite);
      this.sprite.destroy();
      this.sprite = null;
    }
    this.id = -1;
    removeSnapPoint('chip');
  }
}
