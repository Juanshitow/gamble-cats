/**
 * Columna de "últimos gatos" (revelación rápida, decidido 2026-12-15): los gatos repetidos no abren
 * la tarjeta; aparecen aquí, a la izquierda, unos segundos (ícono, nombre del color de su rareza,
 * sello de la variante y lo que pagaron) y se van solos. Si el mismo gato sale varias veces
 * seguidas, se agrupa en una sola entrada ("×3").
 *
 * Es solo presentación: el gato ya está en el Catdex y el dinero ya se sumó en el core.
 */
import Decimal from 'break_eternity.js';
import type { Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { CAT_FEED } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import type { GameEvents } from '../core/events';
import { getCat } from '../data/cats';
import { getRarity } from '../data/rarities';
import { effectsReduced } from '../fx/effects';
import type { Particles } from '../fx/particles';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { pixelText } from './pixel';

type Reveal = GameEvents['cat:revealed'];

const FEED = CAT_FEED;
/** Cuánto se queda cada entrada (se renueva si el mismo gato vuelve a salir). */
const STAY_MS = 4000;
const SLIDE_IN_MS = 220;
const SLIDE_OUT_MS = 180;
const SHIFT_MS = 140;
const ICON = 24;
const STAMP = 11;
/** Fuera de la pantalla, a la izquierda (de ahí entran y ahí se van). */
const OUT_X = -FEED.w - 8;

interface Entry {
  catId: string;
  variant: Reveal['variant'];
  count: number;
  money: Decimal;
  box: Phaser.GameObjects.Container;
  countText: Phaser.GameObjects.BitmapText;
  moneyText: Phaser.GameObjects.BitmapText;
  timer: Phaser.Time.TimerEvent;
}

export class CatFeed {
  /** La más nueva primero (arriba). */
  private entries: Entry[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    private readonly particles: Particles,
  ) {}

  add(reveal: Reveal): void {
    const top = this.entries[0];
    if (top && top.catId === reveal.catId && top.variant === reveal.variant) {
      this.merge(top, reveal);
      return;
    }
    const entry = this.create(reveal);
    this.entries.unshift(entry);
    // Las demás bajan un lugar; la que no entra se va.
    while (this.entries.length > FEED.max) this.remove(this.entries[this.entries.length - 1]!);
    this.entries.forEach((e, i) => {
      if (e === entry) return;
      this.scene.tweens.add({
        targets: e.box,
        y: slotY(i),
        duration: SHIFT_MS,
        ease: 'Quad.easeOut',
      });
    });
  }

  private create(reveal: Reveal): Entry {
    const s = this.scene;
    const rarity = getRarity(reveal.rarity);
    const cat = getCat(reveal.catId);
    const bg = s.add
      .rectangle(0, 0, FEED.w, FEED.h, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt(rarity.color));
    const icon = s.add
      .image(1, 1, ATLAS.key, frameName(`${cat?.sprite ?? 'cat_unknown'}_icon`, 'default', 0))
      .setOrigin(0, 0);
    const name = pixelText(s, ICON + 4, 2, tKey(`cats.${reveal.catId}.name`), rarity.color);
    const moneyText = pixelText(s, ICON + 4, 13, '', 'gold_3');
    const countText = pixelText(s, FEED.w - 3, 13, '', 'cream').setOrigin(1, 0);
    const children: Phaser.GameObjects.GameObject[] = [bg, icon, name, moneyText, countText];
    if (reveal.variant !== 'normal') {
      children.push(
        s.add
          .image(ICON - STAMP + 3, FEED.h - STAMP + 1, ATLAS.key, stampFrame(reveal.variant))
          .setOrigin(0, 0),
      );
    }
    const box = s.add.container(OUT_X, slotY(0), children).setDepth(this.depth);
    const entry: Entry = {
      catId: reveal.catId,
      variant: reveal.variant,
      count: 1,
      money: reveal.money,
      box,
      countText,
      moneyText,
      timer: this.expireLater(() => entry),
    };
    this.paint(entry);
    s.tweens.add({ targets: box, x: FEED.x, duration: SLIDE_IN_MS, ease: 'Back.easeOut' });
    return entry;
  }

  /** El mismo gato otra vez: suma a la entrada de arriba, la hace saltar y renueva su tiempo. */
  private merge(entry: Entry, reveal: Reveal): void {
    entry.count++;
    entry.money = entry.money.add(reveal.money);
    entry.timer.remove();
    entry.timer = this.expireLater(() => entry);
    this.paint(entry);
    this.particles.burst('sparkle', FEED.x + ICON / 2, slotY(0) + FEED.h / 2, 2, {
      tint: paletteInt(getRarity(reveal.rarity).color),
    });
    if (effectsReduced()) return;
    const text = entry.countText;
    this.scene.tweens.killTweensOf(text);
    text.setScale(1);
    this.scene.tweens.add({
      targets: text,
      scale: 1.5,
      duration: 80,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => text.setScale(1),
    });
  }

  private paint(entry: Entry): void {
    entry.moneyText.setText(`+$${this.session.number(entry.money)}`);
    entry.countText.setText(entry.count > 1 ? t('catdex.mult', { mult: entry.count }) : '');
  }

  private expireLater(entry: () => Entry): Phaser.Time.TimerEvent {
    return this.scene.time.delayedCall(STAY_MS, () => this.remove(entry()));
  }

  /** Se va deslizándose a la izquierda. */
  private remove(entry: Entry): void {
    const i = this.entries.indexOf(entry);
    if (i < 0) return;
    this.entries.splice(i, 1);
    entry.timer.remove();
    this.scene.tweens.killTweensOf(entry.box);
    this.scene.tweens.add({
      targets: entry.box,
      x: OUT_X,
      duration: SLIDE_OUT_MS,
      ease: 'Quad.easeIn',
      onComplete: () => entry.box.destroy(),
    });
  }
}

function slotY(index: number): number {
  return FEED.y + index * (FEED.h + FEED.gap);
}

function stampFrame(variant: Reveal['variant']): string {
  return frameName(`stamp_${variant}`, 'default', 0);
}
