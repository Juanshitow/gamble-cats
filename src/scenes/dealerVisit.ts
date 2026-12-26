/**
 * Visita del Crupier (GDD §6): el gato Crupier cruza el escenario dando saltitos por la baranda,
 * por detrás de Mamá, con un globo que ofrece un giro gratis de la Rueda o una jugada gratis en una
 * de tus mesas. Click: lo aceptas (el core lo da y UIScene abre la ventana). Si no, sigue de largo.
 *
 * No tiene frames de caminar: los gatos chibi van a los saltitos (un tween), como en la tarjeta.
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import { RAIL_Y, SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { GameEvents } from '../core/events';
import type { Rng } from '../core/rng';
import type { DealerOffer } from '../data/events';
import { getTable } from '../data/minigames';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import type { Particles } from '../fx/particles';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { panel, pixelText } from '../ui/pixel';

const CAT = 48;
/** Arranca y termina fuera de la pantalla. */
const OFF = 34;
/** Por detrás de Mamá y del cojín (el escenario se ordena por "y"), delante de las tragamonedas. */
const DEPTH = RAIL_Y - 1;
const HOP = { px: 3, ms: 170 } as const;
const BUBBLE_DEPTH = 800;

export class DealerVisit {
  private cat: Phaser.GameObjects.Sprite | null = null;
  private bubble: Phaser.GameObjects.Container | null = null;
  private walk: Phaser.Tweens.Tween | null = null;
  private id = -1;
  private offer: DealerOffer = 'wheel';

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly particles: Particles,
    private readonly rng: Rng,
  ) {
    const dealer = session.core.activeDealer();
    if (dealer) this.arrive(dealer.id, dealer.offer, dealer.msLeft, dealer.msLeft);
  }

  /** Cada frame: el globo sigue al gato (y el punto de `npm run snap`). En pausa no camina. */
  update(): void {
    if (!this.cat || !this.bubble) return;
    const paused = this.session.core.visitsPaused();
    if (this.walk?.isPlaying() && paused) this.walk.pause();
    else if (this.walk?.isPaused() && !paused) this.walk.resume();
    this.bubble.setPosition(Math.round(this.cat.x), Math.round(this.cat.y - CAT - 6));
    registerSnapPoint('dealer', this.cat.x, this.cat.y - CAT / 2);
  }

  onArrived({ id, visitMs, offer }: GameEvents['dealer:arrived']): void {
    sfx().play('dealer_arrive', { vary: false });
    this.arrive(id, offer, visitMs, visitMs);
  }

  onLeft({ id, accepted }: GameEvents['dealer:left']): void {
    if (id !== this.id || !this.cat) return;
    if (!accepted) {
      this.clear();
      return;
    }
    // ¡Aceptado! Salta de alegría y se va con un "puf".
    const cat = this.cat;
    this.scene.tweens.killTweensOf(cat);
    this.walk = null;
    this.bubbleText(t('dealer.thanks'));
    this.particles.burst('heart', cat.x, cat.y - CAT, 6);
    this.particles.burst('star', cat.x, cat.y - CAT, 6, { tint: paletteInt('gold_3') });
    this.scene.tweens.chain({
      targets: cat,
      tweens: [
        { y: cat.y - 14, duration: 160, ease: 'Quad.easeOut' },
        { y: RAIL_Y + 2, duration: 220, ease: 'Bounce.easeOut' },
      ],
      onComplete: () => {
        this.particles.burst('puff', cat.x, cat.y - CAT / 2, 5);
        this.clear();
      },
    });
  }

  /** `msLeft` de `totalMs`: si la escena se reconstruye a mitad de camino, sigue desde ahí. */
  private arrive(id: number, offer: DealerOffer, msLeft: number, totalMs: number): void {
    this.clear();
    this.id = id;
    this.offer = offer;
    const leftToRight = this.rng.next() < 0.5;
    const from = leftToRight ? -OFF : SCREEN.width + OFF;
    const to = leftToRight ? SCREEN.width + OFF : -OFF;
    const done = 1 - msLeft / Math.max(1, totalMs);
    const s = this.scene;
    const cat = s.add
      .sprite(Math.round(from + (to - from) * done), RAIL_Y + 2, ATLAS.key)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH)
      .setFlipX(!leftToRight)
      .play(animKey('cat_crupier', 'idle'));
    this.cat = cat;
    cat.setInteractive({ useHandCursor: true });
    cat.on('pointerdown', () => this.session.core.acceptDealer(id));

    this.walk = s.tweens.add({ targets: cat, x: to, duration: msLeft, ease: 'Linear' });
    s.tweens.add({
      targets: cat,
      y: RAIL_Y + 2 - HOP.px,
      scaleY: 1.04,
      duration: HOP.ms,
      yoyo: true,
      repeat: -1,
      ease: 'Quad.easeOut',
    });

    // El globo, siempre a la vista (aunque el gato pase por detrás de Mamá).
    this.bubble = s.add.container(cat.x, cat.y - CAT - 6).setDepth(BUBBLE_DEPTH);
    const { offer: gift } = this;
    this.bubbleText(
      gift === 'wheel'
        ? t('dealer.offer')
        : t('dealer.offerTable', { name: tKey(`vip.${getTable(gift).vip}.name`) }),
    );
    this.update();
  }

  /** Globo: panel con la ruedita y el texto, centrado sobre el gato. */
  private bubbleText(text: string): void {
    const bubble = this.bubble;
    if (!bubble) return;
    bubble.removeAll(true);
    const s = this.scene;
    const label = pixelText(s, 0, 0, text, 'gold_3');
    const w = Math.ceil(label.width) + 16 + 14;
    const h = 22;
    label.setPosition(Math.round(-w / 2) + 23, Math.round(-h / 2) + 4);
    const icon = s.add
      .image(
        Math.round(-w / 2) + 5,
        Math.round(-h / 2) + 3,
        ATLAS.key,
        frameName(
          this.offer === 'wheel' ? 'reward_free_spin' : `vip_${getTable(this.offer).vip}`,
          'default',
          0,
        ),
      )
      .setOrigin(0, 0);
    bubble.add([panel(s, Math.round(-w / 2), Math.round(-h / 2), w, h), icon, label]);
  }

  private clear(): void {
    this.walk = null;
    if (this.cat) {
      this.scene.tweens.killTweensOf(this.cat);
      this.cat.destroy();
      this.cat = null;
    }
    this.bubble?.destroy();
    this.bubble = null;
    this.id = -1;
    removeSnapPoint('dealer');
  }
}
