/**
 * Confirmación del renacer (GDD §7.3): cuántas fichas ganas, qué pierdes y qué conservas. Si hay
 * huevos sin abrir avisa, porque no cuentan para el canje. Y ofrece abonar antes a la deuda el dinero que sobra,
 * que si no se borra (viene marcado).
 */
import { Geom, type Scene } from 'phaser';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { registerSnapPoint } from '../debug/snapHooks';
import { t } from '../i18n';
import { Dialog } from './dialog';
import { pixelText } from './pixel';

const BOX = { w: 300, h: 190 } as const;
/** La casilla de la deuda: su lado, y a cuánto de abajo va su fila (arriba de los botones). */
const CHECK = { size: 11, bottom: 56, rowH: 24 } as const;

export class RebirthConfirm {
  private dialog: Dialog | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly depth: number,
    private readonly onConfirm: (payDebt: boolean) => void,
  ) {}

  get isOpen(): boolean {
    return this.dialog !== null;
  }

  /**
   * `chips`: lo que da el canje · `eggs`: huevos sin abrir · `gift`: abre la Sala VIP · `debt`: lo que se
   * puede abonar antes (`null` si no hay nada que abonar).
   */
  show(chips: string, eggs: number, gift: boolean, debt: string | null): void {
    this.hide();
    const h = BOX.h + (debt === null ? 0 : CHECK.rowH);
    const dialog = new Dialog(this.scene, {
      id: 'rebirth_confirm',
      w: BOX.w,
      h,
      depth: this.depth,
    });
    const payDebt = debt === null ? () => false : this.debtCheck(dialog, h - CHECK.bottom, debt);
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
          const pay = payDebt();
          this.hide();
          this.onConfirm(pay);
        },
      },
    ]);
  }

  /** La casilla "Pagar antes $X de la deuda", marcada. Devuelve cómo leerla. */
  private debtCheck(dialog: Dialog, y: number, amount: string): () => boolean {
    const s = this.scene;
    let on = true;
    const label = pixelText(s, CHECK.size + 6, 0, t('rebirth.confirmDebt', { amount }), 'gold_3');
    const w = CHECK.size + 6 + Math.ceil(label.width);
    const box = s.add
      .rectangle(0.5, 0.5, CHECK.size, CHECK.size, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('gold_3'));
    const mark = s.add
      .rectangle(3, 3, CHECK.size - 5, CHECK.size - 5, paletteInt('gold_4'))
      .setOrigin(0, 0);
    const x = Math.round((BOX.w - w) / 2);
    const row = s.add.container(x, y, [box, mark, label]);
    row.setInteractive({
      hitArea: new Geom.Rectangle(-4, -4, w + 8, CHECK.size + 9),
      hitAreaCallback: Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    row.on('pointerdown', () => {
      on = !on;
      mark.setVisible(on);
      label.setTint(paletteInt(on ? 'gold_3' : 'grey_2'));
      sfx().play('click_pop', { pitch: on ? 1.6 : 1.2, volume: 0.5, vary: false });
    });
    dialog.box.add(row);
    registerSnapPoint('rebirth_confirm_debt', dialog.x + x + w / 2, dialog.y + y + 6);
    return () => on;
  }

  hide(): void {
    this.dialog?.destroy();
    this.dialog = null;
  }
}
