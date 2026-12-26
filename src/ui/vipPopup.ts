/**
 * La ventanita de un nodo del Árbol Cósmico: nombre con su palo, nivel, descripción, "actual →
 * siguiente", el precio en fichas y el botón Comprar. Sale al lado del nodo, hacia el centro.
 * Si el nodo está bloqueado dice qué falta; las mesas que no llegaron dicen "Próximamente".
 */
import type Decimal from 'break_eternity.js';
import { Geom, type Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { VIP_BAR } from '../../art/backgrounds/vipLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import { previewVip, tablesOwned } from '../core/vip';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { RARITIES } from '../data/rarities';
import { getVip, type VipEffect, type VipGroup } from '../data/vip';
import { effectsReduced } from '../fx/effects';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { makeButton } from './button';
import { panel, pixelText } from './pixel';

const W = 168;
const PAD = 7;
const BUY = { w: 62, h: 18 } as const;
/** Separación entre el nodo y la ventanita. */
const GAP = 20;
const SHAKE = { px: 2, ms: 40, times: 3 } as const;

/** El color de los textos de cada rama (el de la ficha, pero legible sobre el panel). */
export const SUIT_TEXT: Record<VipGroup, PaletteName> = {
  diamonds: 'gold_3',
  spades: 'pastel_lilac',
  hearts: 'pink',
  clubs: 'rare_uncommon',
  zero: 'pastel_mint',
};

export interface PopupTarget {
  id: string;
  suit: VipGroup;
  /** Centro del nodo en pantalla. */
  x: number;
  y: number;
  /** Mesa que todavía no llegó (no se puede comprar). */
  soon: boolean;
}

export class VipPopup {
  private root: Phaser.GameObjects.Container | null = null;
  private target: PopupTarget | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    /** Comprar un nivel: `true` si se pudo. */
    private readonly onBuy: (id: string) => boolean,
  ) {}

  get openId(): string | null {
    return this.target?.id ?? null;
  }

  show(target: PopupTarget): void {
    this.target = target;
    this.render(true);
  }

  /** Repinta la que está abierta (después de comprar, por ejemplo). */
  refresh(): void {
    if (this.target) this.render(false);
  }

  hide(): void {
    this.root?.destroy();
    this.root = null;
    this.target = null;
    removeSnapPoints('vip_buy');
  }

  private render(pop: boolean): void {
    const target = this.target;
    if (!target) return;
    this.root?.destroy();
    removeSnapPoints('vip_buy');
    const s = this.scene;
    const core = this.session.core;
    const def = getVip(target.id);
    const parts: Phaser.GameObjects.GameObject[] = [];

    // Encabezado: palo, nombre y nivel.
    parts.push(s.add.image(PAD + 6, PAD + 6, ATLAS.key, frameName('vip_suit', target.suit, 0)));
    parts.push(
      pixelText(s, PAD + 16, PAD + 2, tKey(`vip.${target.id}.name`), SUIT_TEXT[target.suit]),
    );
    const level = def ? core.vipLevel(def.id) : 0;
    if (def) {
      const text = Number.isFinite(def.maxLevel)
        ? t('shop.levelOf', { n: level, max: def.maxLevel })
        : t('shop.level', { n: this.session.number(level) });
      parts.push(pixelText(s, W - PAD, PAD + 2, text, 'grey_2').setOrigin(1, 0));
    }

    // Descripción y "actual → siguiente".
    let y = PAD + 18;
    const desc = pixelText(
      s,
      PAD,
      y,
      target.soon ? t('vip.soon') : tKey(`vip.${target.id}.desc`),
      'cream',
    ).setMaxWidth(W - PAD * 2);
    parts.push(desc);
    y += Math.ceil(desc.height) + 4;
    if (def) {
      const preview = previewVip(core.state, def.id);
      const quote = core.quoteVip(def.id);
      const stat = preview
        ? vipStatText(
            this.session,
            def.effect,
            preview.before,
            quote.maxed ? undefined : preview.after,
          )
        : '';
      if (stat) {
        parts.push(pixelText(s, PAD, y, stat, 'gold_4').setMaxWidth(W - PAD * 2));
        y += 12;
      }
    }
    y += 2;
    parts.push(s.add.rectangle(PAD, y, W - PAD * 2, 1, paletteInt('night_3')).setOrigin(0, 0));
    y += 5;

    // Pie: precio y Comprar, o por qué no se puede.
    const footerH = BUY.h;
    if (target.soon || !def) {
      parts.push(pixelText(s, PAD, y + 5, t('vip.soonTag'), 'grey_2'));
    } else {
      const quote = core.quoteVip(def.id);
      if (quote.maxed) {
        const owned = def.maxLevel === 1;
        parts.push(
          pixelText(
            s,
            PAD,
            y + 5,
            def.gift ? t('vip.gift') : owned ? t('shop.owned') : t('shop.maxed'),
            owned ? 'rare_uncommon' : 'gold_3',
          ),
        );
      } else if (quote.locked) {
        // El cero verde pide mesas; el regalo, renacer; los demás, su nodo padre.
        const why = def.gift
          ? t('vip.gift')
          : def.tables !== undefined
            ? t('vip.needsTables', {
                total: def.tables,
                n: tablesOwned(core.state.vip, def.id),
              })
            : t('vip.needs', { name: def.parent ? tKey(`vip.${def.parent}.name`) : '' });
        parts.push(pixelText(s, PAD, y + 1, why, 'grey_2').setMaxWidth(W - PAD * 2));
      } else {
        parts.push(s.add.image(PAD + 5, y + 9, ATLAS.key, frameName('lucky_chip', 'spin', 0)));
        parts.push(
          pixelText(
            s,
            PAD + 13,
            y + 5,
            t('rebirth.chips', { n: this.session.number(quote.cost) }),
            quote.affordable ? 'gold_3' : 'grey_1',
          ),
        );
        parts.push(this.buyButton(W - PAD - BUY.w, y, quote.affordable));
      }
    }
    const h = y + footerH + PAD;

    // Al lado del nodo, hacia el centro de la pantalla, sin salirse ni tapar la barra de abajo.
    const left = target.x < SCREEN.width / 2;
    const x = clamp(left ? target.x + GAP : target.x - GAP - W, 6, SCREEN.width - 6 - W);
    const top = clamp(target.y - 22, 34, VIP_BAR.y - 4 - h);
    const bg = panel(s, 0, 0, W, h).setInteractive();
    const box = s.add
      .container(Math.round(x), Math.round(top), [bg, ...parts])
      .setDepth(this.depth);
    this.root = box;
    if (pop && !effectsReduced()) {
      box.setScale(0.9);
      s.tweens.add({ targets: box, scale: 1, duration: 140, ease: 'Back.easeOut' });
    }
    registerSnapPoint(
      'vip_buy',
      Math.round(x) + W - PAD - BUY.w / 2,
      Math.round(top) + y + BUY.h / 2,
    );
  }

  private buyButton(bx: number, by: number, affordable: boolean): Phaser.GameObjects.Container {
    const s = this.scene;
    const c = s.add.container(bx, by, [
      panel(s, 0, 0, BUY.w, BUY.h),
      pixelText(s, BUY.w / 2, 5, t('vip.buy'), affordable ? 'gold_3' : 'grey_1').setOrigin(0.5, 0),
    ]);
    c.setSize(BUY.w, BUY.h);
    c.setInteractive({
      hitArea: new Geom.Rectangle(BUY.w / 2, BUY.h / 2, BUY.w, BUY.h),
      hitAreaCallback: Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    makeButton(c, () => {
      const id = this.target?.id;
      if (!id) return;
      if (this.onBuy(id)) {
        this.refresh();
        return;
      }
      // No alcanza: tiembla y suena "bonk".
      sfx().play('cant_afford', { vary: false });
      if (effectsReduced() || !this.root) return;
      const root = this.root;
      const rest = root.x;
      s.tweens.add({
        targets: root,
        x: rest + SHAKE.px,
        duration: SHAKE.ms,
        yoyo: true,
        repeat: SHAKE.times - 1,
        onComplete: () => root.setX(rest),
      });
    });
    return c;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** "actual → siguiente" de cada efecto VIP (o solo el actual si está al máximo). */
export function vipStatText(
  session: Session,
  effect: VipEffect,
  before: number | Decimal,
  after?: number | Decimal,
): string {
  if (effect === 'autoOpen' || effect === 'cosmic' || effect === 'table') return '';
  const n = (v: number | Decimal): string => session.number(v);
  const fmt = (v: number | Decimal): string => {
    switch (effect) {
      case 'moneyMult':
      case 'goldenMult':
      case 'chipFrequency':
      case 'dealerFrequency':
        return `×${n(v)}`;
      case 'seedMoney':
        return session.money(v);
      case 'luck':
      case 'clickPower':
      case 'comboMax':
        return `+${n(v)}`;
      case 'eggChance':
      case 'critChance':
        return `${n(Math.round(Number(v) * 100))}%`;
      case 'autoClicks':
        return n(v);
      case 'sweepRarities': {
        const r = RARITIES[Math.round(Number(v)) - 1];
        return r ? t(`rarity.${r.id}`) : '-';
      }
      case 'lotDiscount':
        return `-${n(v)}`;
      case 'barMult':
      case 'betCap':
        return n(v);
      case 'tableTip':
        return `+${n(Math.round(Number(v) * 100))}%`;
    }
  };
  const value = after === undefined ? fmt(before) : `${fmt(before)} → ${fmt(after)}`;
  return t(`rebirth.stat.${effect}`, { value });
}
