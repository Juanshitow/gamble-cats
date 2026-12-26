/**
 * Confirmación del renacer (GDD §7.3): cuántas fichas ganas, qué pierdes y qué conservas. Si hay
 * huevos sin abrir avisa, porque no cuentan para el canje.
 */
import type { Scene } from 'phaser';
import { t } from '../i18n';
import { Dialog } from './dialog';

const BOX = { w: 300, h: 190 } as const;

export class RebirthConfirm {
  private dialog: Dialog | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly depth: number,
    private readonly onConfirm: () => void,
  ) {}

  get isOpen(): boolean {
    return this.dialog !== null;
  }

  /** `chips`: lo que da el canje · `eggs`: huevos sin abrir · `gift`: abre la Sala VIP. */
  show(chips: string, eggs: number, gift: boolean): void {
    this.hide();
    const dialog = new Dialog(this.scene, { id: 'rebirth_confirm', ...BOX, depth: this.depth });
    this.dialog = dialog;
    dialog.line(10, t('rebirth.confirmTitle'), 'gold_3', 2);
    dialog.line(34, t('rebirth.confirmGain', { n: chips }), 'gold_4');
    if (gift) dialog.line(47, t('rebirth.confirmGift'), 'gold_4');
    const lose = dialog.line(gift ? 65 : 52, t('rebirth.confirmLose'), 'velvet_3');
    const keep = dialog.line(
      lose.y + Math.ceil(lose.height) + 6,
      t('rebirth.confirmKeep'),
      'rare_uncommon',
    );
    if (eggs > 0)
      dialog.line(
        keep.y + Math.ceil(keep.height) + 6,
        eggs === 1 ? t('rebirth.confirmEggsOne') : t('rebirth.confirmEggs', { n: eggs }),
        'neon_orange',
      );
    dialog.buttons([
      { id: 'no', label: t('rebirth.confirmNo'), color: 'cream', onPress: () => this.hide() },
      {
        id: 'yes',
        label: t('rebirth.confirmYes'),
        color: 'gold_3',
        onPress: () => {
          this.hide();
          this.onConfirm();
        },
      },
    ]);
  }

  hide(): void {
    this.dialog?.destroy();
    this.dialog = null;
  }
}
