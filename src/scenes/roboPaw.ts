/**
 * Patita Mecánica (GDD §5, Hito 5): un brazo de metal junto al cojín que le da toquecitos a Mamá.
 * Aparece (con un "puf") al comprar el primer nivel; en cada click automático estira el brazo,
 * Mamá se mueve apenas y sale un "+N" chiquito. Sus críticos también se festejan, más bajito.
 */
import { Animations, type Scene } from 'phaser';
import { ATLAS, animKey } from '../../art/assetKeys';
import { ROBO_PAW } from '../../art/backgrounds/casinoLayout';
import { sfx } from '../audio';
import type { GameEvents } from '../core/events';
import type { FloatingTexts } from '../fx/floatingText';
import type { Particles } from '../fx/particles';
import { t } from '../i18n';
import type { Session } from '../session';

const IDLE = animKey('robo_paw', 'idle');
const TAP = animKey('robo_paw', 'tap');
/** Dónde toca la patita (la punta de la mano estirada), en pantalla. */
const TOUCH = { x: ROBO_PAW.x + ROBO_PAW.w, y: ROBO_PAW.y + 17 } as const;
/** De dónde sale su "+N": arriba del brazo (no por encima de la cara de Mamá). */
const FLOAT_AT = { x: ROBO_PAW.x + 16, y: ROBO_PAW.y - 2 } as const;

export class RoboPawView {
  private readonly sprite: Phaser.GameObjects.Sprite;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly particles: Particles,
    private readonly floats: FloatingTexts,
    depth: number,
    /** Mamá reacciona al toque (un aplastón chiquito). */
    private readonly nudgeMom: () => void,
  ) {
    this.sprite = scene.add
      .sprite(ROBO_PAW.x, ROBO_PAW.y, ATLAS.key)
      .setOrigin(0, 0)
      .setDepth(depth)
      .play(IDLE)
      .setVisible(this.owned());
    this.sprite.on(Animations.Events.ANIMATION_COMPLETE_KEY + TAP, () => this.sprite.play(IDLE));
  }

  private owned(): boolean {
    return this.session.core.upgradeLevel('robo_paw') > 0;
  }

  onBought(e: GameEvents['upgrade:bought']): void {
    if (e.id !== 'robo_paw' || this.sprite.visible) return;
    // Aparece con un "puf" y un rebote.
    this.sprite.setVisible(true).setScale(0.3);
    this.scene.tweens.add({ targets: this.sprite, scale: 1, duration: 280, ease: 'Back.easeOut' });
    const cx = ROBO_PAW.x + ROBO_PAW.w / 2;
    const cy = ROBO_PAW.y + ROBO_PAW.h / 2;
    this.particles.burst('puff', cx, cy, 4);
    this.particles.burst('star', cx, cy, 3);
  }

  onAutoClicked({ gained, crit }: GameEvents['mom:autoClicked']): void {
    if (!this.sprite.visible) return;
    this.sprite.play(TAP);
    if (gained <= 0) return;
    this.nudgeMom();
    const { x, y } = TOUCH;
    this.floats.show(`+${this.session.number(gained)}`, FLOAT_AT.x, FLOAT_AT.y, {
      color: crit ? 'neon_orange' : 'cream',
      scale: 1,
    });
    if (crit) {
      sfx().play('crit', { volume: 0.5 });
      this.floats.show(t('fx.crit'), FLOAT_AT.x, FLOAT_AT.y - 12, {
        color: 'neon_orange',
        scale: 1,
      });
      this.particles.burst('star', x, y, 2);
    } else {
      this.particles.burst('sparkle', x, y, 1);
    }
  }
}
