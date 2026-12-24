/**
 * La barra de la apuesta con fichas, a la izquierda de las mesas grandes (Ruleta y Blackjack): una
 * fila por valor de ficha (y la dorada de la casa, si el Crupier regaló una jugada), lo que hay en la
 * mesa, hasta cuánto se puede poner, la espera, cuatro botones chicos (Quitar, Borrar, Repetir, ×2) y
 * el botón grande de la mesa (GIRAR, REPARTIR).
 *
 * Es solo la parte de la pantalla: qué fichas hay en la mesa y qué hace cada botón lo decide la
 * ventana de cada juego, que le pasa todo ya calculado en `paint`.
 */
import type Decimal from 'break_eternity.js';
import type { Scene } from 'phaser';
import { ATLAS, FONT_SMALL, frameName } from '../../art/assetKeys';
import { ROULETTE_CHIP_STATES } from '../../art/backgrounds/rouletteLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { effectsReduced } from '../fx/effects';
import { t, type I18nKey } from '../i18n';
import type { Session } from '../session';
import { makeButton } from '../ui/button';
import { panel, pixelText } from '../ui/pixel';
import type { ChipLook } from './rouletteDecor';

/** Las filas de las fichas, los textos de abajo y los botones, desde arriba de la barra. */
const RACK = { top: 21, rowH: 20, giftH: 26 } as const;
const INFO = { label: 134, total: 144, limit: 167, wait: 179, bar: 192 } as const;
const BTN = { y: 200, h: 18, gap: 4 } as const;
const MAIN_BTN = { y: 248, h: 30 } as const;
const SHAKE = { px: 2, ms: 40, times: 3 } as const;

/** Los cuatro botones chicos. */
export type BarKey = 'undo' | 'clear' | 'rebet' | 'double';
/** Lo que se puede elegir en la barra: una ficha (por su fila) o la dorada de la casa. */
export type ChipTool = number | 'gift';

/** El valor de una ficha, sin ceros de más: "$10K" y no "$10,0K" (son valores redondos). */
export function chipLabel(session: Session, value: Decimal): string {
  return session
    .money(value)
    .replace(/([.,])(\d+)(\D*)$/, (_, sep: string, digits: string, suffix: string) => {
      const kept = digits.replace(/0+$/, '');
      return (kept ? sep + kept : '') + suffix;
    });
}

/** El dibujo de la ficha `i` de `count`: la más grande siempre es la negra y dorada. */
export function chipLook(i: number, count: number): ChipLook {
  const offset = ROULETTE_CHIP_STATES.length - count;
  return ROULETTE_CHIP_STATES[i + offset] ?? 'c0';
}

export interface ChipBarOptions {
  scene: Scene;
  depth: number;
  /** Anota un objeto para destruirlo al cerrar la ventana. */
  own: <T extends Phaser.GameObjects.GameObject>(obj: T) => T;
  /** Dónde va y cuánto mide (`pad`: margen de adentro). */
  box: { x: number; y: number; w: number; h: number; pad: number };
  /** Qué dice arriba del total ("EN LA MESA"). */
  onTable: string;
  /** El nombre de la ficha de la casa. */
  gift: string;
  /** El botón grande: su texto, su nombre para las capturas (`table_ui_<key>`) y qué hace. */
  main: { text: string; key: string; onClick: () => void };
  /** Los botones chicos: texto, ayuda al pasar el mouse y qué hacen. */
  buttons: Readonly<Record<BarKey, { text: string; hint: I18nKey; onClick: () => void }>>;
  onPick: (tool: ChipTool) => void;
  /** Muestra una ayuda abajo de la mesa (sin texto, vuelve la de siempre). */
  hint: (text?: string) => void;
}

/** Cómo pintar la barra: lo calcula la ventana en cada repintado. */
export interface ChipBarPaint {
  tool: ChipTool;
  /** Cuáles fichas todavía entran en lo que se puede apostar. */
  fits: readonly boolean[];
  gift: { visible: boolean; sub: string };
  total: string;
  limit: string;
  wait: { text: string; waiting: boolean; done: number };
  enabled: Readonly<Record<BarKey, boolean>>;
  main: boolean;
}

/** Una fila de la barra con su ficha (o la de la casa). */
interface RackRow {
  box: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Rectangle;
  chip: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.BitmapText;
  /** Solo la de la casa: lo que vale (o que ya está en la mesa). */
  sub?: Phaser.GameObjects.BitmapText;
}

interface BarButton {
  box: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.BitmapText;
  x: number;
}

/** Aire que necesita el texto del botón grande, sumando los dos lados (px). */
const MAIN_PAD = 14;

export class ChipBar {
  private readonly rack: RackRow[];
  private readonly giftRow: RackRow;
  private readonly totalText: Phaser.GameObjects.BitmapText;
  private readonly limitText: Phaser.GameObjects.BitmapText;
  private readonly waitLine: Phaser.GameObjects.BitmapText;
  private readonly waitTrack: Phaser.GameObjects.Rectangle;
  private readonly waitProgress: Phaser.GameObjects.Rectangle;
  private readonly buttons: Record<BarKey, BarButton>;
  private readonly mainButton: BarButton;
  private count = 0;

  constructor(private readonly o: ChipBarOptions) {
    const s = o.scene;
    const { x, y, w, h, pad } = o.box;
    const box = o.own(s.add.container(x, y).setDepth(o.depth + 1));
    this.totalText = pixelText(s, w / 2, INFO.total, '', 'gold_3', 2).setOrigin(0.5, 0);
    this.limitText = pixelText(s, w / 2, INFO.limit, '', 'grey_2').setOrigin(0.5, 0);
    this.waitLine = pixelText(s, w / 2, INFO.wait, '', 'grey_2').setOrigin(0.5, 0);
    const barW = w - pad * 2;
    this.waitTrack = s.add.rectangle(pad, INFO.bar, barW, 4, paletteInt('ink')).setOrigin(0, 0);
    this.waitProgress = s.add
      .rectangle(pad, INFO.bar, barW, 4, paletteInt('rare_special'))
      .setOrigin(0, 0);
    box.add([
      panel(s, 0, 0, w, h),
      pixelText(s, w / 2, 7, t('casino.bet'), 'gold_3').setOrigin(0.5, 0),
      pixelText(s, w / 2, INFO.label, o.onTable, 'grey_2').setOrigin(0.5, 0),
      this.totalText,
      this.limitText,
      this.waitLine,
      this.waitTrack,
      this.waitProgress,
    ]);

    // Las fichas: una fila por valor y, si el Crupier regaló una jugada, la de la casa.
    const rowW = w - pad * 2;
    const row = (cy: number, rh: number, tool: ChipTool): RackRow => {
      const glow = s.add
        .rectangle(-rowW / 2, -rh / 2, rowW, rh, paletteInt('gold_1'))
        .setOrigin(0, 0)
        .setVisible(false);
      const chip = s.add.image(-rowW / 2 + 10, 0, ATLAS.key, frameName('roulette_chip', 'c0', 0));
      const label = pixelText(s, -rowW / 2 + 22, -6, '', 'gold_3');
      const rowBox = s.add
        .container(x + w / 2, y + cy, [glow, chip, label])
        .setDepth(o.depth + 2)
        .setSize(rowW, rh);
      makeButton(rowBox, () => o.onPick(tool));
      o.own(rowBox);
      if (tool !== 'gift') registerSnapPoint(`table_ui_chip_${tool}`, x + w / 2, y + cy);
      return { box: rowBox, glow, chip, label };
    };
    this.rack = ROULETTE_CHIP_STATES.map((_, i) =>
      row(RACK.top + i * RACK.rowH + RACK.rowH / 2, RACK.rowH, i),
    );
    const giftY = RACK.top + ROULETTE_CHIP_STATES.length * RACK.rowH + 2 + RACK.giftH / 2;
    const gift = row(giftY, RACK.giftH, 'gift');
    gift.chip.setFrame(frameName('roulette_chip', 'gold', 0));
    gift.label.setY(-11).setText(o.gift).setTint(paletteInt('gold_4'));
    gift.sub = pixelText(s, -rowW / 2 + 22, 1, '', 'cream');
    gift.box.add(gift.sub);
    this.giftRow = gift;

    // Los botones: Quitar y Borrar arriba; Repetir y ×2 abajo.
    const half = (rowW - BTN.gap) / 2;
    const wide = Math.round(rowW * 0.66);
    const button = (bx: number, by: number, bw: number, key: BarKey): BarButton => {
      const spec = o.buttons[key];
      const label = pixelText(s, 0, 0, spec.text, 'cream').setOrigin(0.5, 0.5);
      const cx = x + pad + bx + bw / 2;
      const cy = y + by + BTN.h / 2;
      const b = s.add
        .container(cx, cy, [panel(s, -bw / 2, -BTN.h / 2, bw, BTN.h), label])
        .setDepth(o.depth + 2)
        .setSize(bw, BTN.h);
      makeButton(b, spec.onClick);
      b.on('pointerover', () => o.hint(t(spec.hint)));
      b.on('pointerout', () => o.hint());
      o.own(b);
      registerSnapPoint(`table_ui_${key}`, cx, cy);
      return { box: b, label, x: cx };
    };
    const row2 = BTN.y + BTN.h + BTN.gap;
    this.buttons = {
      undo: button(0, BTN.y, half, 'undo'),
      clear: button(half + BTN.gap, BTN.y, half, 'clear'),
      rebet: button(0, row2, wide, 'rebet'),
      double: button(wide + BTN.gap, row2, rowW - wide - BTN.gap, 'double'),
    };
    const mainLabel = pixelText(s, 0, 0, o.main.text, 'gold_4', 2);
    // Una palabra larga (REPARTIR) junta las letras 1 px para no tocar el borde del botón.
    if (mainLabel.width > rowW - MAIN_PAD) mainLabel.setLetterSpacing(-0.5);
    mainLabel.setOrigin(0.5, 0.5);
    const cx = x + w / 2;
    const cy = y + MAIN_BTN.y + MAIN_BTN.h / 2;
    const main = s.add
      .container(cx, cy, [panel(s, -rowW / 2, -MAIN_BTN.h / 2, rowW, MAIN_BTN.h), mainLabel])
      .setDepth(o.depth + 2)
      .setSize(rowW, MAIN_BTN.h);
    makeButton(main, o.main.onClick);
    o.own(main);
    registerSnapPoint(`table_ui_${o.main.key}`, cx, cy);
    this.mainButton = { box: main, label: mainLabel, x: cx };
  }

  /** Las fichas de la barra: cuántas hay (de las cuatro), su dibujo y lo que vale cada una. */
  setChips(labels: readonly string[]): void {
    this.count = labels.length;
    this.rack.forEach((row, i) => {
      const label = labels[i];
      row.box.setVisible(label !== undefined);
      if (label === undefined) return;
      row.chip.setFrame(frameName('roulette_chip', chipLook(i, labels.length), 0));
      row.label.setText(label);
    });
  }

  paint(p: ChipBarPaint): void {
    // Las fichas que ya no entran se ven apagadas; la elegida, resaltada.
    this.rack.forEach((row, i) => {
      if (i >= this.count) return;
      const fits = p.fits[i] ?? false;
      const picked = p.tool === i;
      row.glow.setVisible(picked);
      row.label.setTint(paletteInt(!fits ? 'grey_1' : picked ? 'gold_4' : 'gold_3'));
      row.chip.setAlpha(fits ? 1 : 0.5);
    });
    const gift = this.giftRow;
    gift.box.setVisible(p.gift.visible);
    if (p.gift.visible) registerSnapPoint('table_ui_chip_gift', gift.box.x, gift.box.y);
    else removeSnapPoint('table_ui_chip_gift');
    gift.glow.setVisible(p.gift.visible && p.tool === 'gift');
    gift.sub?.setText(p.gift.sub);
    // Lo que hay en la mesa, en grande si entra en la barra.
    const total = this.totalText.setText(p.total);
    total.setFontSize(FONT_SMALL.size * 2);
    const { w, pad } = this.o.box;
    const k = total.width <= w - pad * 2 ? 2 : 1;
    total.setFontSize(FONT_SMALL.size * k).setDropShadow(k, k, paletteInt('ink'), 1);
    this.limitText.setText(p.limit);
    this.waitTrack.setVisible(p.wait.waiting);
    this.waitProgress.setVisible(p.wait.waiting);
    if (p.wait.waiting) {
      this.waitProgress.setSize(Math.max(1, Math.round((w - pad * 2) * p.wait.done)), 4);
    }
    this.waitLine
      .setText(p.wait.text)
      .setTint(paletteInt(p.wait.waiting ? 'rare_special' : 'grey_2'));
    const tint = (b: BarButton, ok: boolean, on: PaletteName): void => {
      b.label.setTint(paletteInt(ok ? on : 'grey_1'));
    };
    for (const key of Object.keys(this.buttons) as BarKey[]) {
      tint(this.buttons[key], p.enabled[key], 'cream');
    }
    tint(this.mainButton, p.main, 'gold_4');
  }

  /** No se pudo: tiembla el botón (con Reducir efectos, no). */
  shake(key: BarKey | 'main' | null): void {
    const button = key === null ? null : key === 'main' ? this.mainButton : this.buttons[key];
    if (!button || effectsReduced()) return;
    const { tweens } = this.o.scene;
    tweens.killTweensOf(button.box);
    button.box.setX(button.x);
    tweens.add({
      targets: button.box,
      x: button.x + SHAKE.px,
      duration: SHAKE.ms,
      yoyo: true,
      repeat: SHAKE.times - 1,
    });
  }
}
