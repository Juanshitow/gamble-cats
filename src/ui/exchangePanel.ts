/**
 * La Mesa de Canje (GDD §7.2), en vivo: un panel sobre el Árbol Cósmico. Por rareza, cuántas especies
 * tienes y si completas el set (+25%); por especie, las copias, una barra con lo que falta para el
 * próximo lote y sus fichas. Abajo, el botón RENACER (brilla desde el mínimo).
 */
import type { Scene } from 'phaser';
import { ATLAS, frameName, silhouetteName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { ChipsSummary, RarityChips, SpeciesChips } from '../core/rebirth';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { getCat } from '../data/cats';
import { getRarity } from '../data/rarities';
import { MIN_CHIPS_TO_REBIRTH } from '../data/rebirth';
import { effectsReduced } from '../fx/effects';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { makeButton } from './button';
import { panel, pixelText } from './pixel';
import { ScrollList, wheelScroll, type ScrollLine } from './scrollList';

const BOX = { w: 240, h: 280 } as const;
const BOX_X = Math.round((SCREEN.width - BOX.w) / 2);
const BOX_Y = Math.round((SCREEN.height - BOX.h) / 2);
const SUMMARY_Y = 22;
const VIEW = { x: 8, y: 36, w: 224, h: 204 } as const;
const ROW_W = VIEW.w - 7;
/** El encabezado de cada rareza deja aire entre su texto, la línea y el primer gato. */
const ROW = { header: 20, species: 26, gap: 2 } as const;
const HEADER_TEXT_Y = 4;
const HEADER_LINE_Y = 15;
const ACTION = { x: 8, y: 246, w: 224, h: 26 } as const;
const BAR = { x: 30, y: 15, w: 84, h: 5 } as const;
const SHAKE = { px: 2, ms: 40, times: 3 } as const;

/** Dónde quedó la lista (al volver a abrir el panel sigue ahí). */
const memory = { offset: 0 };

interface Row extends ScrollLine {
  id: string;
  paint: () => void;
  bg?: Phaser.GameObjects.Rectangle;
}

export class ExchangePanel {
  private root: Phaser.GameObjects.Container | null = null;
  private list: ScrollList<Row> | null = null;
  private summary: ChipsSummary;
  private summaryText: Phaser.GameObjects.BitmapText | null = null;
  private action: Phaser.GameObjects.Container | null = null;
  private actionText: Phaser.GameObjects.BitmapText | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    /** Click en RENACER con el canje al mínimo: hay que pedir confirmación. */
    private readonly onRebirth: (summary: ChipsSummary) => void,
  ) {
    this.summary = session.core.chips();
    wheelScroll(
      scene,
      () => ({ x: BOX_X + VIEW.x, y: BOX_Y + VIEW.y, w: VIEW.w, h: VIEW.h }),
      () => this.list,
    );
  }

  get isOpen(): boolean {
    return this.root !== null;
  }

  show(): void {
    this.hide();
    const s = this.scene;
    const dim = s.add
      .tileSprite(0, 0, SCREEN.width, SCREEN.height, ATLAS.key, frameName('ui_dim', 'default', 0))
      .setOrigin(0, 0)
      .setInteractive();
    // Click afuera del panel: se cierra.
    dim.on('pointerdown', () => this.hide());
    const bg = panel(s, 0, 0, BOX.w, BOX.h).setInteractive();
    const box = s.add.container(BOX_X, BOX_Y, [bg]);
    box.add(pixelText(s, 8, 6, t('rebirth.exchangeTitle'), 'gold_3'));
    const close = s.add.image(BOX.w - 12, 12, ATLAS.key, frameName('icon_close', 'default', 0));
    makeButton(close, () => this.hide());
    box.add(close);
    this.summaryText = pixelText(s, 8, SUMMARY_Y, '', 'cream');
    box.add([
      this.summaryText,
      pixelText(
        s,
        BOX.w - 8,
        SUMMARY_Y,
        t('rebirth.minimum', { n: MIN_CHIPS_TO_REBIRTH }),
        'grey_2',
      ).setOrigin(1, 0),
    ]);

    const page = s.add.container(VIEW.x, VIEW.y);
    box.add(page);
    this.summary = this.session.core.chips();
    const list = new ScrollList<Row>(s, page, VIEW, memory, () => this.registerPoints());
    this.list = list;
    for (const rarity of this.summary.byRarity) {
      list.add(this.headerRow(rarity));
      for (const species of rarity.species) list.add(this.speciesRow(rarity, species));
    }
    list.finish();

    const actionBg = panel(s, 0, 0, ACTION.w, ACTION.h).setInteractive({ useHandCursor: true });
    actionBg.on('pointerdown', () => this.pressRebirth());
    this.actionText = pixelText(s, ACTION.w / 2, 9, '', 'grey_1').setOrigin(0.5, 0);
    this.action = s.add.container(ACTION.x, ACTION.y, [actionBg, this.actionText]);
    box.add(this.action);

    this.root = s.add.container(0, 0, [dim, box]).setDepth(this.depth);
    box.setScale(0.92);
    s.tweens.add({ targets: box, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.refresh();
  }

  hide(): void {
    this.root?.destroy();
    this.root = null;
    this.list = null;
    this.summaryText = null;
    this.action = null;
    this.actionText = null;
    removeSnapPoints('exchange_');
  }

  /** Vuelve a calcular el canje y repinta. */
  refresh(): void {
    if (!this.root) return;
    this.summary = this.session.core.chips();
    for (const row of this.list?.lines ?? []) row.paint();
    const s = this.summary;
    this.summaryText
      ?.setText(t('rebirth.ifNow', { n: this.session.number(s.total) }))
      .setTint(paletteInt(s.canRebirth ? 'gold_3' : 'cream'));
    if (s.canRebirth) {
      this.actionText
        ?.setText(t('rebirth.action', { n: this.session.number(s.total) }))
        .setTint(paletteInt('gold_3'));
    } else {
      this.actionText
        ?.setText(t('rebirth.missing', { n: MIN_CHIPS_TO_REBIRTH - s.total }))
        .setTint(paletteInt('grey_1'));
    }
    this.registerPoints();
  }

  private pressRebirth(): void {
    const s = this.session.core.chips();
    const action = this.action;
    if (!s.canRebirth) {
      sfx().play('cant_afford', { vary: false });
      if (!action || effectsReduced()) return;
      this.scene.tweens.killTweensOf(action);
      action.setX(ACTION.x);
      this.scene.tweens.add({
        targets: action,
        x: ACTION.x + SHAKE.px,
        duration: SHAKE.ms,
        yoyo: true,
        repeat: SHAKE.times - 1,
        onComplete: () => action.setX(ACTION.x),
      });
      return;
    }
    sfx().play('click_pop', { pitch: 1.6, volume: 0.5, vary: false });
    this.hide();
    this.onRebirth(s);
  }

  private rarityOf(id: string): RarityChips | undefined {
    return this.summary.byRarity.find((r) => r.rarity === id);
  }

  /** Encabezado de una rareza: nombre, especies `n/total`, sello de set y sus fichas. */
  private headerRow(start: RarityChips): Row {
    const s = this.scene;
    const color = getRarity(start.rarity).color;
    const container = s.add.container(0, 0);
    const name = pixelText(s, 0, HEADER_TEXT_Y, t(`rarity.${start.rarity}`), color);
    const owned = pixelText(s, 0, HEADER_TEXT_Y, '', 'grey_2');
    const chips = pixelText(s, ROW_W - 2, HEADER_TEXT_Y, '', 'gold_3').setOrigin(1, 0);
    const line = s.add.rectangle(0, HEADER_LINE_Y, ROW_W, 1, paletteInt(color)).setOrigin(0, 0);
    container.add([name, owned, chips, line]);
    const row: Row = {
      id: `rarity_${start.rarity}`,
      container,
      height: ROW.header,
      paint: () => {
        const r = this.rarityOf(start.rarity);
        if (!r) return;
        const set = r.fullSet ? t('rebirth.setBonus') : '';
        owned
          .setText(`${t('rebirth.species', { n: r.owned, total: r.species.length })} ${set}`)
          .setX(Math.ceil(name.width) + 6)
          .setTint(paletteInt(r.fullSet ? 'rare_uncommon' : 'grey_2'));
        chips.setText(t('rebirth.chips', { n: this.session.number(r.chips) }));
      },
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
    return {
      id: start.catId,
      container,
      height: ROW.species,
      bg,
      paint: () => {
        const r = this.rarityOf(rarity.rarity);
        const sp = r?.species.find((x) => x.catId === start.catId);
        if (!r || !sp) return;
        const known = !!core.state.catdex[sp.catId];
        if (known) icon.setTexture(ATLAS.key, frameName(sprite, 'default', 0)).clearTint();
        else icon.setTexture(ATLAS.key, silhouetteName(sprite)).setTint(paletteInt('night_3'));
        name.setText(known ? tKey(`cats.${sp.catId}.name`) : '???');
        copies.setText(t('catdex.mult', { mult: this.session.number(sp.copies) }));
        barFill.setSize(Math.round((BAR.w * (sp.copies % r.lotSize)) / r.lotSize), BAR.h);
        missing.setText(t('rebirth.toNextLot', { n: sp.toNextLot }));
        chips.setText(sp.chips > 0 ? `+${this.session.number(sp.chips)}` : '');
        bg.setStrokeStyle(1, paletteInt(sp.lots > 0 ? 'gold_2' : 'night_3'));
      },
    };
  }

  private registerPoints(): void {
    removeSnapPoints('exchange_');
    if (!this.root) return;
    const point = (name: string, x: number, y: number): void =>
      registerSnapPoint(`exchange_${name}`, BOX_X + x, BOX_Y + y);
    point('close', BOX.w - 12, 12);
    point('action', ACTION.x + ACTION.w / 2, ACTION.y + ACTION.h / 2);
    const arrows = this.list?.arrows();
    if (arrows) {
      point('scroll_up', VIEW.x + arrows.up.x, VIEW.y + arrows.up.y);
      point('scroll_down', VIEW.x + arrows.down.x, VIEW.y + arrows.down.y);
    }
  }
}
