/**
 * El accesorio que lleva Mamá (GDD §2.5): cada 5 niveles uno nuevo, que reemplaza al anterior.
 * Es un sprite aparte que en cada frame copia la posición, la escala (squash & stretch) y cuánto
 * baja la cabeza de Mamá, así parece parte del dibujo. Al estrenar uno, cae desde arriba con
 * estrellas (el aviso lo muestra UIScene, encima de todo).
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import {
  MOM_ACCESSORY_LAYOUT,
  MOM_HEAD_DY,
  MOM_SIZE,
  type MomAccessoryId,
} from '../../art/backgrounds/casinoLayout';
import { sfx } from '../audio';
import { accessoryForLevel } from '../data/momAccessories';
import type { Particles } from '../fx/particles';

const MOM_CLICK = animKey('mom', 'click');
/** Desde qué altura cae un accesorio nuevo. */
const DROP_FROM = 40;
const DROP_MS = 520;

export class MomAccessoryView {
  private image: Phaser.GameObjects.Image | null = null;
  private id: MomAccessoryId | null = null;
  /** Mientras cae un accesorio nuevo: cuánto le falta para llegar a la cabeza. */
  private dropOffset = { y: 0 };

  constructor(
    private readonly scene: Scene,
    private readonly mom: Phaser.GameObjects.Sprite,
    private readonly particles: Particles,
  ) {}

  /** Pone el accesorio que corresponde a ese nivel de Mamá (el que ve el jugador), sin festejo. */
  wear(shownLevel: number): void {
    this.equip(accessoryForLevel(shownLevel)?.id ?? null);
  }

  /** Mamá subió de nivel: si le toca uno nuevo, lo estrena con festejo. */
  levelUp(shownLevel: number): void {
    const next = accessoryForLevel(shownLevel)?.id ?? null;
    if (next === this.id || next === null) return;
    this.equip(next);
    this.celebrate();
  }

  private equip(id: MomAccessoryId | null): void {
    this.id = id;
    this.image?.destroy();
    this.image = null;
    if (!id) return;
    this.image = this.scene.add
      .image(0, 0, ATLAS.key, frameName(`mom_acc_${id}`, 'default', 0))
      .setOrigin(0, 0)
      .setDepth(this.mom.depth + 0.5);
    this.update();
  }

  private celebrate(): void {
    this.dropOffset.y = -DROP_FROM;
    this.scene.tweens.add({
      targets: this.dropOffset,
      y: 0,
      duration: DROP_MS,
      ease: 'Bounce.easeOut',
    });
    const { x, y } = this.headTop();
    this.scene.time.delayedCall(DROP_MS * 0.45, () => {
      sfx().play('variant_shine', { vary: false });
      this.particles.burst('star', x, y, 6);
      this.particles.burst('sparkle', x, y, 8);
    });
  }

  /** Centro de arriba de la cabeza de Mamá, en pantalla. */
  private headTop(): { x: number; y: number } {
    return { x: this.mom.x, y: this.mom.y - MOM_SIZE + 12 };
  }

  /** Copia la posición y la escala de Mamá (llamar en cada frame). */
  update(): void {
    if (!this.image || !this.id) return;
    const anim = this.mom.anims.currentAnim;
    const frame = this.mom.anims.currentFrame;
    const index = anim && frame ? Math.max(0, anim.frames.indexOf(frame)) : 0;
    const table = anim?.key === MOM_CLICK ? MOM_HEAD_DY.click : MOM_HEAD_DY.idle;
    const headDy = table[index] ?? 0;
    const L = MOM_ACCESSORY_LAYOUT[this.id];
    const sx = this.mom.scaleX;
    const sy = this.mom.scaleY;
    this.image
      .setScale(sx, sy)
      .setPosition(
        this.mom.x + (L.x - MOM_SIZE / 2) * sx,
        this.mom.y + (L.y + headDy - MOM_SIZE) * sy + this.dropOffset.y,
      );
  }
}
