/**
 * Contador de fichas del renacer (GDD §10: "◆ 37 fichas", arriba a la derecha, junto a ⚙). Aparece
 * desde que tienes fichas o ya renaciste (antes sería un cero sin sentido).
 *
 * Al renacer, las fichas llegan volando: el contador muestra `fichas − pendiente` (lo que todavía
 * no llegó) y sube con cada una, igual que el dinero.
 */
import Decimal from 'break_eternity.js';
import type { Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { RollingCounter } from '../fx/rollingCounter';
import type { Session } from '../session';
import { DRAWER_BUTTON } from './drawer';
import { panel, pixelText } from './pixel';

const EDGE = 4;
const BOX = { w: 58, h: 22 } as const;

export class ChipHud {
  private readonly container: Phaser.GameObjects.Container;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly counter: RollingCounter;
  private readonly x: number;
  private pending: number;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    depth: number,
    pending = 0,
  ) {
    this.pending = pending;
    // A la izquierda del botón ⚙ (el primero del borde derecho).
    this.x = scene.scale.width - EDGE - DRAWER_BUTTON - EDGE - BOX.w;
    this.icon = scene.add.image(11, 11, ATLAS.key, frameName('lucky_chip', 'spin', 0));
    const text = pixelText(scene, 20, 7, '', 'gold_3');
    this.container = scene.add
      .container(this.x, EDGE, [panel(scene, 0, 0, BOX.w, BOX.h), this.icon, text])
      .setDepth(depth);
    this.counter = new RollingCounter(
      scene,
      text,
      (v) => session.number(v.floor()),
      new Decimal(this.shown()),
    );
    this.refresh();
  }

  /** Centro del ícono, en pantalla: ahí llegan las fichas que vuelan. */
  get target(): { x: number; y: number } {
    return { x: this.x + 11, y: EDGE + 11 };
  }

  private shown(): number {
    return Math.max(0, this.session.core.state.chips - this.pending);
  }

  refresh(): void {
    const s = this.session.core.state;
    this.container.setVisible(s.chips > 0 || s.stats.rebirths > 0 || this.pending > 0);
    this.counter.setValue(new Decimal(this.shown()));
  }

  /** `amount` fichas ganadas que van a llegar volando: por ahora no se cuentan. */
  expect(amount: number): void {
    this.pending += amount;
    this.refresh();
  }

  /** Llegaron `amount` fichas volando: el contador sube y el ícono salta. */
  land(amount: number): void {
    this.pending = Math.max(0, this.pending - amount);
    this.refresh();
    this.scene.tweens.killTweensOf(this.icon);
    this.icon.setScale(1);
    this.scene.tweens.add({ targets: this.icon, scale: 1.4, duration: 60, yoyo: true });
  }

  /** Ya llegaron todas (o se cortó la animación): muestra el total. */
  settle(): void {
    this.pending = 0;
    this.refresh();
  }
}
