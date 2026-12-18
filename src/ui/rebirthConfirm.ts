/**
 * Confirmación del renacer (GDD §7.3): cuántas fichas ganas, qué pierdes y qué conservas. Si hay
 * huevos sin abrir avisa, porque no cuentan para el canje. Fondo tramado que atrapa los clicks.
 */
import { Geom, type Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import type { PaletteName } from '../../art/palette';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { t } from '../i18n';
import { makeButton } from './button';
import { panel, pixelText } from './pixel';

const BOX = { w: 300, h: 176 } as const;
const TEXT_W = BOX.w - 24;
const BUTTON = { w: 108, h: 22, y: BOX.h - 32 } as const;

export class RebirthConfirm {
  private root: Phaser.GameObjects.Container | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly depth: number,
    private readonly onConfirm: () => void,
  ) {}

  get isOpen(): boolean {
    return this.root !== null;
  }

  /** `chips`: lo que da el canje · `eggs`: huevos sin abrir en el piso. */
  show(chips: string, eggs: number): void {
    this.hide();
    const s = this.scene;
    const x = Math.round((SCREEN.width - BOX.w) / 2);
    const y = Math.round((SCREEN.height - BOX.h) / 2);
    const dim = s.add
      .tileSprite(0, 0, SCREEN.width, SCREEN.height, ATLAS.key, frameName('ui_dim', 'default', 0))
      .setOrigin(0, 0)
      .setInteractive();
    const box = s.add.container(x, y, [panel(s, 0, 0, BOX.w, BOX.h)]);
    const line = (ty: number, text: string, color: PaletteName, scale = 1) => {
      const txt = pixelText(s, BOX.w / 2, ty, text, color, scale)
        .setOrigin(0.5, 0)
        .setMaxWidth(TEXT_W)
        .setCenterAlign();
      box.add(txt);
      return txt;
    };
    line(10, t('rebirth.confirmTitle'), 'gold_3', 2);
    line(34, t('rebirth.confirmGain', { n: chips }), 'gold_4');
    const lose = line(52, t('rebirth.confirmLose'), 'velvet_3');
    const keep = line(
      lose.y + Math.ceil(lose.height) + 6,
      t('rebirth.confirmKeep'),
      'rare_uncommon',
    );
    if (eggs > 0)
      line(
        keep.y + Math.ceil(keep.height) + 6,
        eggs === 1 ? t('rebirth.confirmEggsOne') : t('rebirth.confirmEggs', { n: eggs }),
        'neon_orange',
      );

    const no = this.button(BOX.w / 2 - BUTTON.w - 6, t('rebirth.confirmNo'), 'cream', () =>
      this.hide(),
    );
    const yes = this.button(BOX.w / 2 + 6, t('rebirth.confirmYes'), 'gold_3', () => {
      this.hide();
      this.onConfirm();
    });
    box.add([no, yes]);

    this.root = s.add.container(0, 0, [dim, box]).setDepth(this.depth);
    // Entra con un saltito (como las tarjetas).
    box.setScale(0.9);
    s.tweens.add({ targets: box, scale: 1, duration: 160, ease: 'Back.easeOut' });
    registerSnapPoint('rebirth_confirm_no', x + no.x + BUTTON.w / 2, y + BUTTON.y + BUTTON.h / 2);
    registerSnapPoint('rebirth_confirm_yes', x + yes.x + BUTTON.w / 2, y + BUTTON.y + BUTTON.h / 2);
  }

  hide(): void {
    this.root?.destroy();
    this.root = null;
    removeSnapPoints('rebirth_confirm');
  }

  private button(
    bx: number,
    label: string,
    color: PaletteName,
    onPress: () => void,
  ): Phaser.GameObjects.Container {
    const s = this.scene;
    const c = s.add.container(Math.round(bx), BUTTON.y, [
      panel(s, 0, 0, BUTTON.w, BUTTON.h),
      pixelText(s, BUTTON.w / 2, 7, label, color).setOrigin(0.5, 0),
    ]);
    c.setSize(BUTTON.w, BUTTON.h);
    c.setInteractive({
      hitArea: new Geom.Rectangle(BUTTON.w / 2, BUTTON.h / 2, BUTTON.w, BUTTON.h),
      hitAreaCallback: Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    makeButton(c, onPress);
    return c;
  }
}
