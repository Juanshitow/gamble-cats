/**
 * Tienda (GDD §5 y §5.1). El botón 💰 de la derecha (debajo de ⚙) despliega un cajón con dos
 * pestañas:
 * - Mejoras: cada fila muestra su ícono, nombre, nivel, el precio y cómo cambia su efecto
 *   ("actual → siguiente"). Arriba se elige cuánto comprar por click: x1, x10 o MAX.
 * - Habilidades: se compran una vez; después se usan con sus botones (abajo a la izquierda).
 *
 * Lo que se puede pagar brilla (y da un saltito cuando pasa a poder pagarse); el botón 💰 late si
 * hay algo pagable. Al comprar suena "ka-ching" y el escenario avisa con `onBought` (las monedas
 * vuelan del contador a la fila); si no alcanza, la fila tiembla y suena "bonk".
 */
import Decimal from 'break_eternity.js';
import type { Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { previewUpgrade } from '../core/shop';
import { BUY_MODES, type BuyMode } from '../core/upgrades';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { ABILITIES, type AbilityDef } from '../data/abilities';
import { RARITY_IDS } from '../data/rarities';
import { UPGRADES, type UpgradeDef, type UpgradeEffect } from '../data/upgrades';
import { effectsReduced } from '../fx/effects';
import { getLang, t, tKey } from '../i18n';
import { formatPercent } from '../core/format';
import type { Session } from '../session';
import { makeButton } from './button';
import { DRAWER_BUTTON, DRAWER_PANEL_ABOVE, Drawer } from './drawer';
import { pixelText } from './pixel';
import { ScrollList, wheelScroll, type ScrollLine } from './scrollList';
import { Tabs } from './tabs';
import { Tooltip } from './tooltip';

const BUTTON_Y = 30;
const BOX = { w: 236, h: 296, y: 56 } as const;
/** Zona del contenido de cada pestaña, relativa al panel. */
const VIEW = { x: 8, y: 38, w: 220, h: 250 } as const;
/** Ancho de una fila (deja lugar a la barra de desplazamiento). */
const ROW_W = VIEW.w - 7;
const ROW = { upgrade: 26, ability: 37, gap: 2 } as const;
const ICON = { x: 4, y: 4 } as const;
const TEXT_X = 24;
/** Botones x1 / x10 / MAX: el borde derecho del último, relativo al panel. */
const MODES_RIGHT = VIEW.x + ROW_W;
const MODE_GAP = 8;
const DRAWER_ICON_Y = DRAWER_BUTTON / 2;
const SHAKE = { px: 2, ms: 40, times: 3 } as const;

/** Lo que se recuerda aunque la escena se reconstruya (p. ej. al cambiar de idioma). */
const memory = { tab: 0, offset: 0, mode: 1 as BuyMode };

/** Qué se podía pagar la última vez que se pintó (para el saltito al pasar a poder pagarse). */
const wasAffordable = new Map<string, boolean>();

interface Row extends ScrollLine {
  id: string;
  /** Repinta precio, nivel y colores con el dinero y los niveles de ahora. */
  paint: () => void;
  bg: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Image;
}

export interface ShopCallbacks {
  /** Se compró algo: `at` es el centro del ícono de su fila, en pantalla. */
  onBought: (at: { x: number; y: number }, cost: Decimal) => void;
}

export class ShopDrawer {
  private readonly drawer: Drawer;
  private readonly box: Phaser.GameObjects.Container;
  private readonly tabs: Tabs;
  private readonly modes: Phaser.GameObjects.BitmapText[] = [];
  private readonly modeCenters: { mode: BuyMode; x: number; y: number }[] = [];
  private readonly tooltip: Tooltip;
  private page: Phaser.GameObjects.Container | null = null;
  private list: ScrollList<Row> | null = null;
  private pulse: Phaser.Tweens.Tween | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    depth: number,
    private readonly callbacks: ShopCallbacks,
  ) {
    removeSnapPoints('shop');
    this.tooltip = new Tooltip(scene, depth + DRAWER_PANEL_ABOVE + 1);
    this.drawer = new Drawer(scene, {
      id: 'shop',
      side: 'right',
      icon: 'icon_shop',
      buttonY: BUTTON_Y,
      box: BOX,
      depth,
      onToggle: (open) => {
        this.tooltip.hide();
        this.bounceIcon();
        if (open) this.renderPage();
        this.refresh();
      },
    });
    this.box = this.drawer.box;

    this.box.add(pixelText(scene, 8, 6, t('shop.title'), 'gold_3'));
    this.drawer.addCloseButton();
    this.tabs = new Tabs(scene, {
      x: 8,
      y: 22,
      labels: [t('shop.tabUpgrades'), t('shop.tabAbilities')],
      active: memory.tab,
      onSelect: (i) => {
        memory.tab = i;
        memory.offset = 0;
        this.renderPage();
      },
    });
    this.box.add(this.tabs.container);
    this.buildModes();

    wheelScroll(
      scene,
      () => ({ ...this.drawer.screen(VIEW.x, VIEW.y), w: VIEW.w, h: VIEW.h }),
      () => (this.drawer.isOpen ? this.list : null),
    );

    if (this.drawer.isOpen) this.renderPage();
    this.refresh();
  }

  /** El botón 💰, en pantalla. */
  buttonRect(): { x: number; y: number; w: number; h: number } {
    const { x, y, size } = this.drawer.buttonRect();
    return { x, y, w: size, h: size };
  }

  /** La fila de una mejora, si está a la vista (la Tienda abierta en Mejoras, y sin tapar por el scroll). */
  rowRect(id: string): { x: number; y: number; w: number; h: number } | null {
    if (!this.drawer.isOpen || memory.tab !== 0) return null;
    const row = this.list?.lines.find((r) => r.id === id);
    if (!row?.container.visible) return null;
    // Mientras el cajón entra deslizándose, la luz va con él.
    const y = this.box.y + VIEW.y + row.container.y;
    return { x: this.box.x + VIEW.x, y, w: ROW_W, h: row.height - ROW.gap };
  }

  /** Vuelve a pintar con el dinero y los niveles de ahora (lo llama la escena en cada cambio). */
  refresh(): void {
    for (const row of this.list?.lines ?? []) row.paint();
    this.paintButton();
  }

  // ---- Botón 💰 -------------------------------------------------------------------------------

  private bounceIcon(): void {
    const icon = this.drawer.icon;
    this.scene.tweens.killTweensOf(icon);
    this.pulse = null;
    icon.setY(DRAWER_ICON_Y).setScale(1);
    this.scene.tweens.add({
      targets: icon,
      y: DRAWER_ICON_Y - 3,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  /** ¿Hay algo que se pueda comprar ahora (un nivel de una mejora o una habilidad)? */
  private anythingAffordable(): boolean {
    const core = this.session.core;
    return (
      UPGRADES.some((u) => core.quoteUpgrade(u.id, 1).affordable) ||
      ABILITIES.some((a) => !core.ownsAbility(a.id) && core.state.money.gte(a.price))
    );
  }

  /** El botón late mientras haya algo pagable y el cajón esté cerrado. */
  private paintButton(): void {
    const want = !this.drawer.isOpen && this.anythingAffordable();
    const icon = this.drawer.icon;
    if (want && !this.pulse) {
      icon.setScale(1);
      this.pulse = this.scene.tweens.add({
        targets: icon,
        scale: effectsReduced() ? 1.08 : 1.18,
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

  // ---- x1 / x10 / MAX --------------------------------------------------------------------------

  private buildModes(): void {
    const s = this.scene;
    let right = MODES_RIGHT;
    for (const mode of [...BUY_MODES].reverse()) {
      const text = pixelText(s, right, 22, t(`shop.mode.${mode}`), 'grey_1').setOrigin(1, 0);
      right -= Math.ceil(text.width) + MODE_GAP;
      text.on('pointerover', () => {
        if (memory.mode !== mode) text.setTint(paletteInt('cream'));
      });
      text.on('pointerout', () => this.paintModes());
      makeButton(text, () => {
        memory.mode = mode;
        this.paintModes();
        this.refresh();
      });
      this.modes.unshift(text);
      this.modeCenters.unshift({ mode, x: text.x - Math.round(text.width / 2), y: 26 });
    }
    this.box.add(this.modes);
    this.paintModes();
  }

  private paintModes(): void {
    const visible = memory.tab === 0;
    this.modes.forEach((text, i) => {
      text.setVisible(visible);
      const active = this.modeCenters[i]?.mode === memory.mode;
      text.setTint(paletteInt(active ? 'gold_3' : 'grey_1'));
    });
  }

  // ---- Páginas --------------------------------------------------------------------------------

  private renderPage(): void {
    this.tooltip.hide();
    this.page?.destroy();
    this.page = this.scene.add.container(VIEW.x, VIEW.y);
    this.box.add(this.page);
    const list = new ScrollList<Row>(this.scene, this.page, VIEW, memory, () =>
      this.registerPoints(),
    );
    this.list = list;
    if (memory.tab === 0) for (const def of UPGRADES) list.add(this.upgradeRow(def));
    else for (const def of ABILITIES) list.add(this.abilityRow(def));
    list.finish();
    this.paintModes();
    for (const row of list.lines) row.paint();
    this.registerPoints();
  }

  /** Fondo, ícono y comportamiento comunes a las filas de las dos pestañas. */
  private rowBase(
    id: string,
    iconSprite: string,
    height: number,
    onPress: (row: Row) => void,
    tooltip: () => string,
  ): Row {
    const s = this.scene;
    const container = s.add.container(0, 0);
    const bg = s.add
      .rectangle(0, 0, ROW_W, height - ROW.gap, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('night_3'));
    const icon = s.add
      .image(ICON.x + 8, ICON.y + 8, ATLAS.key, frameName(iconSprite, 'default', 0))
      .setOrigin(0.5, 0.5);
    container.add([bg, icon]);
    const row: Row = { id, container, height, bg, icon, paint: () => {} };

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setStrokeStyle(1, paletteInt('white'));
      const p = this.drawer.screen(VIEW.x, VIEW.y + container.y);
      this.tooltip.show(
        [{ text: tooltip(), color: 'cream' }],
        { x: p.x, y: p.y, w: ROW_W, h: height - ROW.gap },
        'left',
      );
    });
    bg.on('pointerout', () => {
      this.tooltip.hide();
      row.paint();
    });
    bg.on('pointerdown', () => onPress(row));
    return row;
  }

  private upgradeRow(def: UpgradeDef): Row {
    const s = this.scene;
    const core = this.session.core;
    const name = pixelText(s, TEXT_X, 3, tKey(`upgrade.${def.id}.name`), 'cream');
    const level = pixelText(s, ROW_W - 4, 3, '', 'grey_2').setOrigin(1, 0);
    const price = pixelText(s, TEXT_X, 13, '', 'gold_3');
    const stat = pixelText(s, ROW_W - 4, 13, '', 'grey_2').setOrigin(1, 0);
    const row = this.rowBase(
      def.id,
      `upgrade_${def.id}`,
      ROW.upgrade,
      (r) => this.buyUpgrade(def, r),
      () => tKey(`upgrade.${def.id}.desc`),
    );
    row.container.add([name, level, price, stat]);

    row.paint = () => {
      const lvl = core.upgradeLevel(def.id);
      const quote = core.quoteUpgrade(def.id, memory.mode);
      const finite = Number.isFinite(def.maxLevel);
      level.setText(
        finite
          ? t('shop.levelOf', { n: lvl, max: def.maxLevel })
          : t('shop.level', { n: this.session.number(lvl) }),
      );
      const preview = previewUpgrade(core.state, def.id, quote.count);
      if (quote.maxed) {
        price.setText(t('shop.maxed')).setTint(paletteInt('gold_3'));
        stat.setText(preview ? this.statText(preview.effect, preview.before) : '');
      } else {
        const count = memory.mode === 1 ? '' : `${t('shop.count', { n: quote.count })} `;
        price
          .setText(count + this.session.money(quote.cost))
          .setTint(paletteInt(quote.affordable ? 'gold_3' : 'grey_1'));
        stat.setText(preview ? this.statText(preview.effect, preview.before, preview.after) : '');
      }
      this.paintAffordable(row, quote.affordable);
    };
    return row;
  }

  private abilityRow(def: AbilityDef): Row {
    const s = this.scene;
    const core = this.session.core;
    const name = pixelText(s, TEXT_X, 3, tKey(`ability.${def.id}.name`), 'cream');
    const status = pixelText(s, ROW_W - 4, 3, '', 'gold_3').setOrigin(1, 0);
    const desc = pixelText(s, TEXT_X, 13, this.abilityDesc(def), 'grey_2');
    const cooldown = pixelText(
      s,
      TEXT_X,
      23,
      t('shop.cooldown', { min: Math.round(def.cooldownMs / 60_000) }),
      'grey_1',
    );
    const row = this.rowBase(
      def.id,
      `ability_${def.id}`,
      ROW.ability,
      (r) => this.buyAbility(def, r),
      () => t(core.ownsAbility(def.id) ? 'shop.abilityOwnedHint' : 'shop.abilityHint'),
    );
    row.container.add([name, status, desc, cooldown]);

    row.paint = () => {
      const owned = core.ownsAbility(def.id);
      const affordable = !owned && core.state.money.gte(def.price);
      if (owned) status.setText(t('shop.owned')).setTint(paletteInt('rare_uncommon'));
      else
        status
          .setText(this.session.money(def.price))
          .setTint(paletteInt(affordable ? 'gold_3' : 'grey_1'));
      this.paintAffordable(row, affordable);
    };
    return row;
  }

  private abilityDesc(def: AbilityDef): string {
    const e = def.effect;
    switch (e.kind) {
      case 'buff':
        return tKey(`ability.${def.id}.desc`, { mult: e.mult, s: Math.round(e.durationMs / 1000) });
      case 'eggRain':
        return tKey(`ability.${def.id}.desc`, { n: e.eggs });
      case 'minRarityNext':
        return tKey(`ability.${def.id}.desc`, { rarity: t(`rarity.${e.rarity}`) });
    }
  }

  /** "actual → siguiente" con el formato de cada efecto (o solo el actual si está al máximo). */
  private statText(effect: UpgradeEffect, before: number | Decimal, after?: number | Decimal) {
    const fmt = (v: number | Decimal): string => {
      const n = typeof v === 'number' ? v : v.toNumber();
      const lang = getLang();
      switch (effect) {
        case 'moneyMult':
          return `×${this.session.number(v)}`;
        case 'comboMax':
          return `×${this.session.number(Math.round(n * 100) / 100)}`;
        case 'goldenMult':
          return `1/${this.session.number(Math.round(1 / n))}`;
        case 'critChance':
          return formatPercent(n, lang);
        case 'autoClicks':
          return this.session.number(Math.round(n * 100) / 100);
        case 'sweepRarities': {
          // Hasta qué rareza barre: "nada", "Común", "Poco común", "Especial".
          const rarity = RARITY_IDS[n - 1];
          return rarity ? t(`rarity.${rarity}`) : t('shop.sweepNone');
        }
        default:
          return this.session.number(v);
      }
    };
    const value = after === undefined ? fmt(before) : `${fmt(before)} → ${fmt(after)}`;
    return t(`shop.stat.${effect}`, { value });
  }

  /** Lo pagable brilla: borde dorado, y un saltito del ícono al pasar a poder pagarse. */
  private paintAffordable(row: Row, affordable: boolean): void {
    row.bg.setStrokeStyle(1, paletteInt(affordable ? 'gold_2' : 'night_3'));
    const key = `${memory.tab}:${row.id}`;
    const before = wasAffordable.get(key);
    wasAffordable.set(key, affordable);
    if (affordable && before === false && this.drawer.isOpen) this.hop(row.icon);
  }

  private hop(icon: Phaser.GameObjects.Image): void {
    this.scene.tweens.killTweensOf(icon);
    icon.setPosition(ICON.x + 8, ICON.y + 8).setScale(1);
    this.scene.tweens.add({
      targets: icon,
      y: ICON.y + 5,
      duration: 110,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  // ---- Comprar --------------------------------------------------------------------------------

  private buyUpgrade(def: UpgradeDef, row: Row): void {
    const core = this.session.core;
    const quote = core.quoteUpgrade(def.id, memory.mode);
    if (quote.maxed) return;
    if (!core.buyUpgrade(def.id, memory.mode)) {
      this.refuse(row);
      return;
    }
    this.celebrate(row, quote.cost);
  }

  private buyAbility(def: AbilityDef, row: Row): void {
    const core = this.session.core;
    if (core.ownsAbility(def.id)) return;
    if (!core.buyAbility(def.id)) {
      this.refuse(row);
      return;
    }
    this.celebrate(row, new Decimal(def.price));
  }

  private celebrate(row: Row, cost: Decimal): void {
    sfx().play('buy', { vary: false });
    const icon = row.icon;
    this.scene.tweens.killTweensOf(icon);
    icon.setPosition(ICON.x + 8, ICON.y + 8).setScale(1);
    this.scene.tweens.add({
      targets: icon,
      scale: 1.5,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => icon.setScale(1),
    });
    const p = this.drawer.screen(VIEW.x + ICON.x + 8, VIEW.y + row.container.y + ICON.y + 8);
    this.callbacks.onBought(p, cost);
    this.refresh();
  }

  /** No alcanza: la fila tiembla y suena "bonk". */
  private refuse(row: Row): void {
    sfx().play('cant_afford', { vary: false });
    const c = row.container;
    this.scene.tweens.killTweensOf(c);
    c.setX(0);
    if (effectsReduced()) return;
    this.scene.tweens.add({
      targets: c,
      x: SHAKE.px,
      duration: SHAKE.ms,
      yoyo: true,
      repeat: SHAKE.times - 1,
      ease: 'Sine.easeInOut',
      onComplete: () => c.setX(0),
    });
  }

  // ---- Puntos para `npm run snap` -------------------------------------------------------------

  private registerPoints(): void {
    removeSnapPoints('shop_');
    if (!this.drawer.isOpen) return;
    const point = (name: string, x: number, y: number): void => {
      const p = this.drawer.screen(x, y);
      registerSnapPoint(`shop_${name}`, p.x, p.y);
    };
    this.drawer.registerClosePoint();
    this.tabs.centers.forEach((c, i) =>
      point(i === 0 ? 'tab_upgrades' : 'tab_abilities', 8 + c.x, 22 + c.y),
    );
    if (memory.tab === 0) {
      for (const m of this.modeCenters) point(`mode_${m.mode}`, m.x, m.y);
    }
    for (const row of this.list?.lines ?? []) {
      if (!row.container.visible) continue;
      point(`row_${row.id}`, VIEW.x + ROW_W / 2, VIEW.y + row.container.y + 8);
    }
    const arrows = this.list?.arrows();
    if (arrows) {
      point('scroll_up', VIEW.x + arrows.up.x, VIEW.y + arrows.up.y);
      point('scroll_down', VIEW.x + arrows.down.x, VIEW.y + arrows.down.y);
    }
  }
}
