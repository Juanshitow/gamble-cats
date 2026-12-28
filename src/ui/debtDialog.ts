/**
 * La ventana de la deuda (docs/GDD.md §12b): el pagaré en curso, cuánto falta, qué da terminarlo y tres botones para
 * abonar una parte del dinero o todo. Se abre tocando la salida.
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { Payment } from '../core/debt';
import { PAY_SHARES } from '../data/debt';
import { registerSnapPoint } from '../debug/snapHooks';
import { t } from '../i18n';
import type { Session } from '../session';
import { textButton } from './button';
import { Dialog, type DialogButton } from './dialog';
import { pixelText } from './pixel';

/** Pagada entera, no hay botones para abonar: la ventana es más baja. */
const BOX = { w: 312, h: 236, clearH: 182 } as const;
const LOCKS = { y: 62, step: 28 } as const;
const BAR = { x: 22, y: 92, w: BOX.w - 44, h: 14 } as const;
const PAY = { y: 148, w: 90, h: 22, gap: 6 } as const;
const FILL_MS = 320;
/** Terminado el pagaré, cuánto se queda la barra llena antes de cerrar la ventana. */
const DONE_MS = 900;

interface View {
  dialog: Dialog;
  fill: Phaser.GameObjects.Rectangle;
  shine: Phaser.GameObjects.Rectangle;
  paid: Phaser.GameObjects.BitmapText;
  left: Phaser.GameObjects.BitmapText;
  labels: Phaser.GameObjects.BitmapText[];
  lock: Phaser.GameObjects.Sprite | null;
  /** Cuánto muestra la barra (0–1). */
  shown: { value: number };
}

export class DebtDialog {
  private view: View | null = null;
  /** Se terminó un pagaré: se ve la barra llena y se cierra sola. */
  private finishing = false;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    /** Se abonó: las monedas vuelan hasta la barra (en pantalla). */
    private readonly onPaid: (payment: Payment, at: { x: number; y: number }) => void,
    private readonly onToggle: () => void,
  ) {}

  get isOpen(): boolean {
    return this.view !== null;
  }

  show(): void {
    if (this.view) return;
    this.finishing = false;
    const s = this.scene;
    const { core } = this.session;
    const debt = core.debt();
    const dialog = new Dialog(s, {
      id: 'debt',
      w: BOX.w,
      h: debt.clear ? BOX.clearH : BOX.h,
      depth: this.depth,
      onEsc: () => this.hide(),
    });
    dialog.line(9, debt.clear ? t('debt.clear') : t('debt.title'), 'gold_3', 2);
    dialog.line(33, t('debt.owed'), 'grey_2').setVisible(!debt.clear);

    const lock = this.lockRow(dialog, debt.notes, debt.total);
    const bar = this.bar(dialog);
    const paid = pixelText(s, BOX.w / 2, BAR.y + 1, '', 'white').setOrigin(0.5, 0);
    const left = dialog.line(BAR.y + BAR.h + 5, '', 'gold_4');
    dialog.box.add(paid);
    const labels: Phaser.GameObjects.BitmapText[] = [];
    if (debt.clear) {
      left.setVisible(false);
      const hint = core.state.endingSeen ? t('debt.openHint') : t('debt.clearHint');
      dialog.line(BAR.y + BAR.h + 6, hint, 'cream');
    } else {
      dialog.line(78, t('debt.note', { n: debt.notes + 1, total: debt.total }), 'cream');
      const prize =
        debt.chips > 0
          ? t('debt.prize', { n: this.session.number(debt.chips) })
          : t('debt.prizeLast');
      const line = dialog.line(BAR.y + BAR.h + 18, prize, 'rare_uncommon');
      if (debt.chips > 0) {
        const x = Math.round((BOX.w - line.width) / 2) - 11;
        dialog.box.add(s.add.image(x, line.y + 6, ATLAS.key, frameName('lucky_chip', 'spin', 0)));
      }
      labels.push(...this.payButtons(dialog));
      dialog.line(PAY.y + PAY.h + 5, t('debt.promise'), 'grey_2');
    }
    dialog.buttons([
      ...(debt.clear ? [this.endingButton()] : []),
      { id: 'close', label: t('copy.close'), color: 'cream', onPress: () => this.hide() },
    ]);
    this.view = { dialog, ...bar, paid, left, labels, lock, shown: { value: debt.progress } };
    this.refresh();
    this.onToggle();
  }

  hide(): void {
    if (!this.view) return;
    this.scene.tweens.killTweensOf(this.view.shown);
    this.view.dialog.destroy();
    this.view = null;
    this.onToggle();
  }

  /** Cambió el dinero (o la deuda): los montos de los botones y de la barra. */
  refresh(): void {
    const { view, session } = this;
    if (!view || this.finishing) return;
    const { core } = session;
    const debt = core.debt();
    view.paid.setText(
      debt.clear
        ? ''
        : t('debt.paid', { paid: session.money(debt.paid), amount: session.money(debt.amount) }),
    );
    view.left.setText(debt.clear ? '' : t('debt.left', { amount: session.money(debt.left) }));
    this.drawBar(view.shown.value);
    PAY_SHARES.forEach((share, i) => {
      const label = view.labels[i];
      if (!label) return;
      const amount = core.quotePayment(share);
      const finishes = amount.gte(debt.left);
      const name = share >= 1 ? t('debt.all') : t('debt.share', { p: share * 100 });
      label.setText(finishes ? t('debt.finish') : `${name} · ${session.money(amount)}`);
      label.setTint(paletteInt(finishes ? 'gold_4' : amount.gt(0) ? 'cream' : 'grey_1'));
    });
  }

  private pay(share: number): void {
    const { view, session } = this;
    if (!view || this.finishing) return;
    const payment = session.core.payDebt(share);
    if (!payment) {
      sfx().play('cant_afford', { vary: false, volume: 0.6 });
      return;
    }
    session.save();
    const done = payment.completed.length > 0;
    this.finishing = done;
    const { x, y } = view.dialog;
    this.onPaid(payment, { x: x + BOX.w / 2, y: y + BAR.y + BAR.h / 2 });
    this.scene.tweens.killTweensOf(view.shown);
    this.scene.tweens.add({
      targets: view.shown,
      value: done ? 1 : session.core.debt().progress,
      duration: FILL_MS,
      ease: 'Quad.easeOut',
      onUpdate: () => this.drawBar(view.shown.value),
      onComplete: () => this.drawBar(view.shown.value),
    });
    if (!done) return;
    view.left.setText('');
    view.paid.setText('');
    view.lock?.play(animKey('exit_lock', 'open'));
    sfx().play('achievement', { vary: false, volume: 0.7 });
    this.scene.time.delayedCall(DONE_MS, () => {
      if (this.view === view) this.hide();
    });
  }

  /** Con todo pagado, la última mano: ahí empieza el final. Después, se puede volver a ver. */
  private endingButton(): DialogButton {
    const seen = this.session.core.state.endingSeen;
    return {
      id: 'ending',
      label: seen ? t('settings.watchEnding') : t('debt.play'),
      color: seen ? 'cream' : 'gold_4',
      onPress: () => {
        this.hide();
        this.scene.scene.launch('Ending');
      },
    };
  }

  /** Los cinco candados: los rotos, abiertos y apagados. Devuelve el del pagaré en curso. */
  private lockRow(dialog: Dialog, notes: number, total: number): Phaser.GameObjects.Sprite | null {
    let current: Phaser.GameObjects.Sprite | null = null;
    for (let i = 0; i < total; i++) {
      const x = BOX.w / 2 + (i - (total - 1) / 2) * LOCKS.step;
      const lock = this.scene.add.sprite(x, LOCKS.y, ATLAS.key);
      lock.play(animKey('exit_lock', i < notes ? 'open' : i === notes ? 'next' : 'dull'));
      if (i < notes) lock.setTint(paletteInt('grey_1'));
      if (i === notes) current = lock;
      dialog.box.add(lock);
    }
    return current;
  }

  private bar(dialog: Dialog): Pick<View, 'fill' | 'shine'> {
    const { x, y, w, h } = BAR;
    const rect = (
      px: number,
      py: number,
      pw: number,
      ph: number,
      color: Parameters<typeof paletteInt>[0],
    ) => this.scene.add.rectangle(px, py, pw, ph, paletteInt(color)).setOrigin(0, 0);
    const fill = rect(x, y, 0, h, 'velvet_2');
    const shine = rect(x, y + 1, 0, 2, 'velvet_3');
    dialog.box.add([
      rect(x - 2, y - 2, w + 4, h + 4, 'gold_1'),
      rect(x - 1, y - 1, w + 2, h + 2, 'ink'),
      rect(x, y, w, h, 'night_1'),
      fill,
      shine,
    ]);
    return { fill, shine };
  }

  private drawBar(value: number): void {
    if (!this.view) return;
    const debt = this.session.core.debt();
    // Con algo abonado se ve al menos una rayita, aunque sea menos del 1%.
    const least = debt.paid.gt(0) ? 2 : 0;
    const w = debt.clear ? BAR.w : Math.max(least, Math.floor(BAR.w * value));
    this.view.fill.setSize(w, BAR.h);
    this.view.shine.setSize(w, 2);
  }

  private payButtons(dialog: Dialog): Phaser.GameObjects.BitmapText[] {
    const total = PAY_SHARES.length * (PAY.w + PAY.gap) - PAY.gap;
    const left = Math.round((BOX.w - total) / 2);
    return PAY_SHARES.map((share, i) => {
      const x = left + i * (PAY.w + PAY.gap);
      const rect = { x, y: PAY.y, w: PAY.w, h: PAY.h };
      const button = textButton(this.scene, rect, '', 'cream', () => this.pay(share));
      dialog.box.add(button);
      registerSnapPoint(
        `debt_pay_${share * 100}`,
        dialog.x + x + PAY.w / 2,
        dialog.y + PAY.y + PAY.h / 2,
      );
      return button.list[1] as Phaser.GameObjects.BitmapText;
    });
  }
}
