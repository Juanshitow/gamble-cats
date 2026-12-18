/**
 * Renacer (GDD §7.2–§7.4). El botón de la derecha (debajo de la Tienda) despliega un cajón con dos
 * pestañas:
 * - Canje (la Mesa de Canje, en vivo): por rareza, cuántas especies tienes y si completas el set
 *   (+25%); por especie, las copias, una barra con lo que falta para el próximo lote y sus fichas.
 *   Abajo, el botón RENACER (brilla desde el mínimo) que pide confirmación.
 * - VIP: mejoras permanentes que se pagan con fichas ("actual → siguiente", como la Tienda).
 *
 * El botón aparece cuando el canje ya daría alguna ficha (o si ya renaciste) y a su izquierda
 * muestra el avance (`52/150`); late y suena "ding" cuando se puede renacer.
 */
import type Decimal from 'break_eternity.js';
import type { Scene } from 'phaser';
import { ATLAS, frameName, silhouetteName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { ChipsSummary, RarityChips, SpeciesChips } from '../core/rebirth';
import { previewVip } from '../core/vip';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { getCat } from '../data/cats';
import { getRarity } from '../data/rarities';
import { MIN_CHIPS_TO_REBIRTH } from '../data/rebirth';
import { VIP_UPGRADES, type VipDef, type VipEffect } from '../data/vip';
import { effectsReduced } from '../fx/effects';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { DRAWER_BUTTON, DRAWER_PANEL_ABOVE, Drawer } from './drawer';
import { panel, pixelText } from './pixel';
import { ScrollList, wheelScroll, type ScrollLine } from './scrollList';
import { Tabs } from './tabs';
import { Tooltip } from './tooltip';

const BUTTON_Y = 56;
const BOX = { w: 236, h: 270, y: 82 } as const;
/** Línea de resumen (fichas si renaces / tus fichas), relativa al panel. */
const SUMMARY_Y = 36;
/** Vista de cada pestaña: la del Canje deja lugar abajo para el botón RENACER. */
const VIEW = {
  exchange: { x: 8, y: 50, w: 220, h: 182 },
  vip: { x: 8, y: 50, w: 220, h: 212 },
} as const;
const ROW_W = VIEW.exchange.w - 7;
const ROW = { header: 14, species: 26, vip: 26, gap: 2 } as const;
const ACTION = { x: 8, y: 238, w: 220, h: 24 } as const;
const BAR = { x: 30, y: 15, w: 84, h: 5 } as const;
/** El avance (52/150) a la izquierda del botón. */
const PROGRESS = { w: 64, h: 22 } as const;
const DRAWER_ICON_Y = DRAWER_BUTTON / 2;
const SHAKE = { px: 2, ms: 40, times: 3 } as const;

/** Lo que se recuerda aunque la escena se reconstruya (p. ej. al renacer o cambiar de idioma). */
const memory = { tab: 0, offset: 0, shown: false, ready: false };

interface Row extends ScrollLine {
  id: string;
  paint: () => void;
  icon: Phaser.GameObjects.Image;
  bg?: Phaser.GameObjects.Rectangle;
}

export interface RebirthCallbacks {
  /** Click en RENACER con el canje al mínimo: hay que pedir confirmación. */
  onRebirth: (summary: ChipsSummary) => void;
  /** Se compró una mejora VIP: `at` es el centro del ícono de su fila, en pantalla. */
  onVipBought: (at: { x: number; y: number }) => void;
}

export class RebirthDrawer {
  private readonly drawer: Drawer;
  private readonly box: Phaser.GameObjects.Container;
  private readonly tabs: Tabs;
  private readonly tooltip: Tooltip;
  private readonly summaryText: Phaser.GameObjects.BitmapText;
  private readonly summaryRight: Phaser.GameObjects.BitmapText;
  private readonly action: Phaser.GameObjects.Container;
  private readonly actionText: Phaser.GameObjects.BitmapText;
  private readonly progress: Phaser.GameObjects.Container;
  private readonly progressText: Phaser.GameObjects.BitmapText;
  private page: Phaser.GameObjects.Container | null = null;
  private list: ScrollList<Row> | null = null;
  private pulse: Phaser.Tweens.Tween | null = null;
  private summary: ChipsSummary;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    depth: number,
    private readonly callbacks: RebirthCallbacks,
  ) {
    removeSnapPoints('rebirth');
    this.summary = session.core.chips();
    this.tooltip = new Tooltip(scene, depth + DRAWER_PANEL_ABOVE + 1);
    this.drawer = new Drawer(scene, {
      id: 'rebirth',
      side: 'right',
      icon: 'icon_rebirth',
      buttonY: BUTTON_Y,
      box: BOX,
      depth,
      onToggle: (open) => {
        this.tooltip.hide();
        if (open) this.renderPage();
        this.refresh();
      },
    });
    this.box = this.drawer.box;

    this.box.add(pixelText(scene, 8, 6, t('rebirth.title'), 'gold_3'));
    this.drawer.addCloseButton();
    this.tabs = new Tabs(scene, {
      x: 8,
      y: 22,
      labels: [t('rebirth.tabExchange'), t('rebirth.tabVip')],
      active: memory.tab,
      onSelect: (i) => this.selectTab(i),
    });
    this.box.add(this.tabs.container);
    this.summaryText = pixelText(scene, 8, SUMMARY_Y, '', 'cream');
    this.summaryRight = pixelText(scene, BOX.w - 8, SUMMARY_Y, '', 'grey_2').setOrigin(1, 0);
    this.box.add([this.summaryText, this.summaryRight]);

    // Botón RENACER (solo en el Canje).
    const actionBg = panel(scene, 0, 0, ACTION.w, ACTION.h);
    this.actionText = pixelText(scene, ACTION.w / 2, 8, '', 'grey_1').setOrigin(0.5, 0);
    this.action = scene.add.container(ACTION.x, ACTION.y, [actionBg, this.actionText]);
    this.action.setSize(ACTION.w, ACTION.h);
    this.box.add(this.action);
    actionBg.setInteractive({ useHandCursor: true });
    actionBg.on('pointerdown', () => this.pressRebirth());

    // Avance a la izquierda del botón: ficha + "52/150".
    const button = this.drawer.buttonRect();
    const px = button.x - 4 - PROGRESS.w;
    this.progressText = pixelText(scene, 20, 7, '', 'cream');
    this.progress = scene.add
      .container(px, button.y, [
        panel(scene, 0, 0, PROGRESS.w, PROGRESS.h),
        scene.add.image(11, 11, ATLAS.key, frameName('lucky_chip', 'spin', 0)),
        this.progressText,
      ])
      .setDepth(depth);

    wheelScroll(
      scene,
      () => {
        const v = this.view();
        return { ...this.drawer.screen(v.x, v.y), w: v.w, h: v.h };
      },
      () => (this.drawer.isOpen ? this.list : null),
    );

    if (this.drawer.isOpen) this.renderPage();
    this.refresh(true);
  }

  /** Vuelve a calcular el canje y repinta (lo llama la escena cuando cambian los gatos o fichas). */
  refresh(initial = false): void {
    this.summary = this.session.core.chips();
    for (const row of this.list?.lines ?? []) row.paint();
    this.paintSummary();
    this.paintAction();
    this.paintButton(initial);
  }

  isOpen(): boolean {
    return this.drawer.isOpen;
  }

  close(): void {
    if (this.drawer.isOpen) this.drawer.close();
  }

  /** Abre el cajón en la Tienda VIP (después de renacer). */
  openVip(): void {
    memory.tab = 1;
    memory.offset = 0;
    this.tabs.select(1);
    if (this.drawer.isOpen) this.renderPage();
    else this.drawer.open();
  }

  private view(): { x: number; y: number; w: number; h: number } {
    return memory.tab === 0 ? VIEW.exchange : VIEW.vip;
  }

  private selectTab(i: number): void {
    memory.tab = i;
    memory.offset = 0;
    this.renderPage();
    this.refresh();
  }

  // ---- Botón del borde y su avance -------------------------------------------------------------

  /** ¿Ya se muestra? Desde la primera ficha del canje, o siempre si ya renaciste. */
  private unlocked(): boolean {
    const s = this.session.core.state;
    return this.summary.total > 0 || s.stats.rebirths > 0 || s.chips > 0;
  }

  private paintButton(initial: boolean): void {
    const show = this.unlocked();
    const button = this.drawer.button;
    const appeared = show && !memory.shown;
    memory.shown = show;
    button.setVisible(show);
    this.progress.setVisible(show);
    if (!show) return;
    if (appeared && !initial) {
      // Aparece con un saltito: hay algo nuevo que mirar.
      button.setScale(0);
      this.scene.tweens.add({ targets: button, scale: 1, duration: 320, ease: 'Back.easeOut' });
      sfx().play('ability_ready', { vary: false });
    }

    const ready = this.summary.canRebirth;
    this.progressText
      .setText(`${this.summary.total}/${MIN_CHIPS_TO_REBIRTH}`)
      .setTint(paletteInt(ready ? 'gold_3' : 'cream'));
    if (ready && !memory.ready && !initial) sfx().play('ability_ready', { vary: false });
    memory.ready = ready;

    const want = ready && !this.drawer.isOpen;
    const icon = this.drawer.icon;
    if (want && !this.pulse) {
      icon.setY(DRAWER_ICON_Y).setScale(1);
      this.pulse = this.scene.tweens.add({
        targets: icon,
        scale: effectsReduced() ? 1.08 : 1.2,
        duration: 380,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      icon.setTint(paletteInt('gold_4'));
    } else if (!want && this.pulse) {
      this.pulse.stop();
      this.pulse = null;
      icon.setScale(1).clearTint();
    }
  }

  // ---- Resumen y botón RENACER -----------------------------------------------------------------

  private paintSummary(): void {
    const s = this.summary;
    if (memory.tab === 0) {
      this.summaryText
        .setText(t('rebirth.ifNow', { n: this.session.number(s.total) }))
        .setTint(paletteInt(s.canRebirth ? 'gold_3' : 'cream'));
      this.summaryRight.setText(t('rebirth.minimum', { n: MIN_CHIPS_TO_REBIRTH }));
    } else {
      this.summaryText
        .setText(t('rebirth.yourChips', { n: this.session.number(this.session.core.state.chips) }))
        .setTint(paletteInt('gold_3'));
      this.summaryRight.setText('');
    }
  }

  private paintAction(): void {
    this.action.setVisible(memory.tab === 0);
    const s = this.summary;
    if (s.canRebirth) {
      this.actionText
        .setText(t('rebirth.action', { n: this.session.number(s.total) }))
        .setTint(paletteInt('gold_3'));
    } else {
      this.actionText
        .setText(t('rebirth.missing', { n: MIN_CHIPS_TO_REBIRTH - s.total }))
        .setTint(paletteInt('grey_1'));
    }
  }

  private pressRebirth(): void {
    const s = this.session.core.chips();
    if (!s.canRebirth) {
      this.refuse(this.action, ACTION.x);
      return;
    }
    sfx().play('click_pop', { pitch: 1.6, volume: 0.5, vary: false });
    this.callbacks.onRebirth(s);
  }

  // ---- Páginas --------------------------------------------------------------------------------

  private renderPage(): void {
    this.tooltip.hide();
    this.page?.destroy();
    const view = this.view();
    this.page = this.scene.add.container(view.x, view.y);
    this.box.add(this.page);
    const list = new ScrollList<Row>(this.scene, this.page, view, memory, () =>
      this.registerPoints(),
    );
    this.list = list;
    if (memory.tab === 0) {
      for (const rarity of this.summary.byRarity) {
        list.add(this.headerRow(rarity));
        for (const species of rarity.species) list.add(this.speciesRow(rarity, species));
      }
    } else {
      for (const def of VIP_UPGRADES) list.add(this.vipRow(def));
    }
    list.finish();
    for (const row of list.lines) row.paint();
    this.registerPoints();
  }

  private rarityOf(id: string): RarityChips | undefined {
    return this.summary.byRarity.find((r) => r.rarity === id);
  }

  /** Encabezado de una rareza: nombre, especies `n/total`, sello de set y sus fichas. */
  private headerRow(start: RarityChips): Row {
    const s = this.scene;
    const color = getRarity(start.rarity).color;
    const container = s.add.container(0, 0);
    const name = pixelText(s, 0, 3, t(`rarity.${start.rarity}`), color);
    const owned = pixelText(s, 0, 3, '', 'grey_2');
    const chips = pixelText(s, ROW_W - 2, 3, '', 'gold_3').setOrigin(1, 0);
    const line = s.add.rectangle(0, ROW.header - 2, ROW_W, 1, paletteInt(color)).setOrigin(0, 0);
    container.add([name, owned, chips, line]);
    const icon = s.add.image(0, 0, ATLAS.key).setVisible(false);
    const row: Row = {
      id: `rarity_${start.rarity}`,
      container,
      height: ROW.header,
      icon,
      paint: () => {},
    };
    row.paint = () => {
      const r = this.rarityOf(start.rarity);
      if (!r) return;
      const set = r.fullSet ? t('rebirth.setBonus') : '';
      owned
        .setText(`${t('rebirth.species', { n: r.owned, total: r.species.length })} ${set}`)
        .setX(Math.ceil(name.width) + 6)
        .setTint(paletteInt(r.fullSet ? 'rare_uncommon' : 'grey_2'));
      chips.setText(t('rebirth.chips', { n: this.session.number(r.chips) }));
    };
    return row;
  }

  /** Una especie: ícono, nombre, copias, barra al próximo lote ("faltan N") y sus fichas. */
  private speciesRow(rarity: RarityChips, start: SpeciesChips): Row {
    const s = this.scene;
    const core = this.session.core;
    const cat = getCat(start.catId);
    const color = getRarity(rarity.rarity).color;
    const sprite = `${cat?.sprite ?? 'cat_unknown'}_icon`;
    const container = s.add.container(0, 0);
    const bg = s.add
      .rectangle(0, 0, ROW_W, ROW.species - ROW.gap, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('night_3'));
    const icon = s.add.image(0, 0, ATLAS.key, frameName(sprite, 'default', 0)).setOrigin(0, 0);
    const name = pixelText(s, BAR.x, 3, '', color);
    const copies = pixelText(s, ROW_W - 4, 3, '', 'cream').setOrigin(1, 0);
    const barBg = s.add
      .rectangle(BAR.x, BAR.y, BAR.w, BAR.h, paletteInt('night_2'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('ink'));
    const barFill = s.add.rectangle(BAR.x, BAR.y, 0, BAR.h, paletteInt(color)).setOrigin(0, 0);
    const missing = pixelText(s, BAR.x + BAR.w + 4, 13, '', 'grey_2');
    const chips = pixelText(s, ROW_W - 4, 13, '', 'gold_3').setOrigin(1, 0);
    container.add([bg, icon, name, copies, barBg, barFill, missing, chips]);
    const row: Row = { id: start.catId, container, height: ROW.species, icon, bg, paint: () => {} };
    row.paint = () => {
      const r = this.rarityOf(rarity.rarity);
      const sp = r?.species.find((x) => x.catId === start.catId);
      if (!r || !sp) return;
      const known = !!core.state.catdex[sp.catId];
      if (known) icon.setFrame(frameName(sprite, 'default', 0)).clearTint();
      else icon.setTexture(ATLAS.key, silhouetteName(sprite)).setTint(paletteInt('night_3'));
      name.setText(known ? tKey(`cats.${sp.catId}.name`) : '???');
      copies.setText(t('catdex.mult', { mult: this.session.number(sp.copies) }));
      const into = sp.copies % r.lotSize;
      barFill.setSize(Math.round((BAR.w * into) / r.lotSize), BAR.h);
      missing.setText(t('rebirth.toNextLot', { n: sp.toNextLot }));
      chips
        .setText(sp.chips > 0 ? `+${this.session.number(sp.chips)}` : '')
        .setTint(paletteInt('gold_3'));
      bg.setStrokeStyle(1, paletteInt(sp.lots > 0 ? 'gold_2' : 'night_3'));
    };
    return row;
  }

  /** Una mejora VIP: ícono, nombre, nivel, precio en fichas y "actual → siguiente". */
  private vipRow(def: VipDef): Row {
    const s = this.scene;
    const core = this.session.core;
    const container = s.add.container(0, 0);
    const bg = s.add
      .rectangle(0, 0, ROW_W, ROW.vip - ROW.gap, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('night_3'));
    const icon = s.add
      .image(12, 12, ATLAS.key, frameName(`vip_${def.id}`, 'default', 0))
      .setOrigin(0.5, 0.5);
    const name = pixelText(s, 24, 3, tKey(`vip.${def.id}.name`), 'cream');
    const level = pixelText(s, ROW_W - 4, 3, '', 'grey_2').setOrigin(1, 0);
    const price = pixelText(s, 24, 13, '', 'gold_3');
    const stat = pixelText(s, ROW_W - 4, 13, '', 'grey_2').setOrigin(1, 0);
    container.add([bg, icon, name, level, price, stat]);
    const row: Row = { id: def.id, container, height: ROW.vip, icon, bg, paint: () => {} };

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setStrokeStyle(1, paletteInt('white'));
      const v = VIEW.vip;
      const p = this.drawer.screen(v.x, v.y + container.y);
      this.tooltip.show(
        [{ text: tKey(`vip.${def.id}.desc`), color: 'cream' }],
        { x: p.x, y: p.y, w: ROW_W, h: ROW.vip - ROW.gap },
        'left',
      );
    });
    bg.on('pointerout', () => {
      this.tooltip.hide();
      row.paint();
    });
    bg.on('pointerdown', () => this.buyVip(def, row));

    row.paint = () => {
      const lvl = core.vipLevel(def.id);
      const quote = core.quoteVip(def.id);
      level.setText(
        Number.isFinite(def.maxLevel)
          ? t('shop.levelOf', { n: lvl, max: def.maxLevel })
          : t('shop.level', { n: this.session.number(lvl) }),
      );
      const preview = previewVip(core.state, def.id);
      if (quote.maxed) {
        price.setText(def.maxLevel === 1 ? t('shop.owned') : t('shop.maxed'));
        price.setTint(paletteInt(def.maxLevel === 1 ? 'rare_uncommon' : 'gold_3'));
        stat.setText(preview && def.maxLevel > 1 ? this.vipStat(def.effect, preview.before) : '');
      } else {
        price
          .setText(t('rebirth.chips', { n: this.session.number(quote.cost) }))
          .setTint(paletteInt(quote.affordable ? 'gold_3' : 'grey_1'));
        stat.setText(preview ? this.vipStat(def.effect, preview.before, preview.after) : '');
      }
      bg.setStrokeStyle(1, paletteInt(quote.affordable ? 'gold_2' : 'night_3'));
    };
    return row;
  }

  /** "actual → siguiente" de cada efecto VIP (o solo el actual si está al máximo). */
  private vipStat(effect: VipEffect, before: number | Decimal, after?: number | Decimal): string {
    if (effect === 'autoOpen' || effect === 'cosmic') return '';
    const fmt = (v: number | Decimal): string => {
      switch (effect) {
        case 'moneyMult':
          return `×${this.session.number(v)}`;
        case 'seedMoney':
          return this.session.money(v);
        case 'luck':
          return `+${this.session.number(v)}`;
        case 'lotDiscount':
          return `-${this.session.number(v)}`;
        default:
          return this.session.number(v);
      }
    };
    const value = after === undefined ? fmt(before) : `${fmt(before)} → ${fmt(after)}`;
    return t(`rebirth.stat.${effect}`, { value });
  }

  // ---- Comprar --------------------------------------------------------------------------------

  private buyVip(def: VipDef, row: Row): void {
    const core = this.session.core;
    if (core.quoteVip(def.id).maxed) return;
    if (!core.buyVip(def.id)) {
      this.refuse(row.container, 0);
      return;
    }
    sfx().play('buy', { vary: false });
    const icon = row.icon;
    this.scene.tweens.killTweensOf(icon);
    icon.setScale(1);
    this.scene.tweens.add({
      targets: icon,
      scale: 1.5,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => icon.setScale(1),
    });
    const v = VIEW.vip;
    this.callbacks.onVipBought(this.drawer.screen(v.x + 12, v.y + row.container.y + 12));
    this.refresh();
  }

  /** No alcanza: tiembla y suena "bonk". */
  private refuse(target: Phaser.GameObjects.Container, restX: number): void {
    sfx().play('cant_afford', { vary: false });
    this.scene.tweens.killTweensOf(target);
    target.setX(restX);
    if (effectsReduced()) return;
    this.scene.tweens.add({
      targets: target,
      x: restX + SHAKE.px,
      duration: SHAKE.ms,
      yoyo: true,
      repeat: SHAKE.times - 1,
      ease: 'Sine.easeInOut',
      onComplete: () => target.setX(restX),
    });
  }

  // ---- Puntos para `npm run snap` -------------------------------------------------------------

  private registerPoints(): void {
    removeSnapPoints('rebirth_');
    if (!this.drawer.isOpen) return;
    const point = (name: string, x: number, y: number): void => {
      const p = this.drawer.screen(x, y);
      registerSnapPoint(`rebirth_${name}`, p.x, p.y);
    };
    this.drawer.registerClosePoint();
    this.tabs.centers.forEach((c, i) =>
      point(i === 0 ? 'tab_exchange' : 'tab_vip', 8 + c.x, 22 + c.y),
    );
    const view = this.view();
    if (memory.tab === 0) point('action', ACTION.x + ACTION.w / 2, ACTION.y + ACTION.h / 2);
    for (const row of this.list?.lines ?? []) {
      if (!row.container.visible || !row.bg) continue;
      point(`row_${row.id}`, view.x + ROW_W / 2, view.y + row.container.y + 8);
    }
    const arrows = this.list?.arrows();
    if (arrows) {
      point('scroll_up', view.x + arrows.up.x, view.y + arrows.up.y);
      point('scroll_down', view.x + arrows.down.x, view.y + arrows.down.y);
    }
  }
}
