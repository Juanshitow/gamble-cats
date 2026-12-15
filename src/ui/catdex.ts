/**
 * Catdex (GDD §7.1). El botón 📖 de la izquierda, con el contador de descubiertos al lado, despliega
 * un cajón con dos pestañas:
 * - Gatos: todos, agrupados por rareza. Descubiertos: su ícono, las copias que tienes y los sellos
 *   de las variantes que viste. Sin descubrir: la silueta con "?" en el color de su rareza (la
 *   pista). Click en uno: su ficha (ver catdexDetail.ts).
 * - Probabilidades: la tabla real con la suerte actual (la misma que usa el huevo) y las variantes.
 *
 * La lista se desplaza de a una línea (rueda del mouse o flechas) y nunca corta una línea a la
 * mitad: así no hace falta recortar con máscaras y todo queda en la grilla de píxeles.
 */
import { Scenes, type Scene } from 'phaser';
import { ATLAS, frameName, silhouetteName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import {
  catdexProgress,
  catdexSections,
  oddsTable,
  variantOdds,
  type CatdexCard,
} from '../core/catdex';
import { formatPercent } from '../core/format';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { getRarity } from '../data/rarities';
import { getLang, t } from '../i18n';
import type { Session } from '../session';
import { makeButton } from './button';
import { CatdexDetail } from './catdexDetail';
import { DRAWER_BUTTON, Drawer } from './drawer';
import { pixelText } from './pixel';
import { Tabs } from './tabs';

const BUTTON_Y = 44;
const BOX = { w: 236, h: 284, y: 70 } as const;
/** Zona del contenido de cada pestaña, relativa al panel. */
export const VIEW = { x: 8, y: 38, w: 220, h: 238 } as const;
const CELL = { w: 30, h: 38, frame: 26 } as const;
const COLUMNS = 7;
const HEADER_H = 13;
/** La barra de desplazamiento va pegada al borde derecho de la zona de contenido. */
const SCROLLBAR = { x: VIEW.w - 5, w: 3, arrowH: 6 } as const;
const STAMP = 11;
/** Centro del ícono dentro del botón del cajón (de ahí "salta" al abrir). */
const DRAWER_ICON_Y = DRAWER_BUTTON / 2;
/** Columnas de la tabla de probabilidades (borde derecho de cada número). */
const ODDS = { chance: 118, cats: 152, each: 212, rowH: 12 } as const;

/** Lo que se recuerda aunque la escena se reconstruya (p. ej. al cambiar de idioma). */
const memory = { tab: 0, offset: 0 };

interface Line {
  container: Phaser.GameObjects.Container;
  height: number;
  /** Celdas de la línea (para los puntos de `npm run snap`). */
  cells: { id: string; x: number; y: number }[];
}

export class CatdexDrawer {
  private readonly drawer: Drawer;
  private readonly box: Phaser.GameObjects.Container;
  private readonly counter: Phaser.GameObjects.BitmapText;
  private readonly progress: Phaser.GameObjects.BitmapText;
  private readonly tabs: Tabs;
  private page: Phaser.GameObjects.Container | null = null;
  private lines: Line[] = [];
  private scrollbar: Phaser.GameObjects.Container | null = null;
  private detail: CatdexDetail | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    depth: number,
  ) {
    removeSnapPoints('catdex');
    this.drawer = new Drawer(scene, {
      id: 'catdex',
      side: 'left',
      icon: 'icon_catdex',
      buttonY: BUTTON_Y,
      box: BOX,
      depth,
      onToggle: (open) => {
        this.bounceIcon();
        this.closeDetail();
        if (open) this.renderPage();
      },
    });
    this.box = this.drawer.box;
    const { x, size } = this.drawer.buttonRect();
    this.counter = pixelText(scene, x + size + 4, BUTTON_Y + 7, '', 'cream').setDepth(depth);

    this.box.add(pixelText(scene, 8, 6, t('catdex.title'), 'gold_3'));
    this.progress = pixelText(scene, BOX.w - 24, 6, '', 'cream').setOrigin(1, 0);
    this.box.add(this.progress);
    this.drawer.addCloseButton();
    this.tabs = new Tabs(scene, {
      x: 8,
      y: 22,
      labels: [t('catdex.tabCats'), t('catdex.tabOdds')],
      active: memory.tab,
      onSelect: (i) => {
        memory.tab = i;
        this.closeDetail();
        this.renderPage();
      },
    });
    this.box.add(this.tabs.container);

    const onWheel = (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (!this.drawer.isOpen || this.detail || memory.tab !== 0 || dy === 0) return;
      const p = this.drawer.screen(VIEW.x, VIEW.y);
      const inside =
        pointer.x >= p.x &&
        pointer.x < p.x + VIEW.w &&
        pointer.y >= p.y &&
        pointer.y < p.y + VIEW.h;
      if (inside) this.scroll(Math.sign(dy));
    };
    scene.input.on('wheel', onWheel);
    scene.events.once(Scenes.Events.SHUTDOWN, () => scene.input.off('wheel', onWheel));

    this.refresh();
  }

  /** Vuelve a leer el estado (se llama cuando se revela un gato). */
  refresh(): void {
    const { discovered, total } = catdexProgress(this.session.core.state);
    const text = t('catdex.progress', { n: discovered, total });
    this.counter.setText(text);
    this.progress.setText(text);
    if (this.drawer.isOpen) {
      this.renderPage();
      this.detail?.refresh();
    }
  }

  private bounceIcon(): void {
    const icon = this.drawer.icon;
    this.scene.tweens.killTweensOf(icon);
    icon.setY(DRAWER_ICON_Y);
    this.scene.tweens.add({
      targets: icon,
      y: DRAWER_ICON_Y - 3,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  // ---- Páginas --------------------------------------------------------------------------------

  private renderPage(): void {
    this.page?.destroy();
    this.scrollbar = null;
    this.scrollbarParts = null;
    this.lines = [];
    this.page = this.scene.add.container(VIEW.x, VIEW.y);
    this.box.add(this.page);
    if (memory.tab === 0) this.buildCatLines();
    else this.buildOdds();
    this.registerPoints();
  }

  private buildCatLines(): void {
    const page = this.page;
    if (!page) return;
    const state = this.session.core.state;
    const gridW = COLUMNS * CELL.w - (CELL.w - CELL.frame);
    for (const section of catdexSections(state)) {
      const rarity = getRarity(section.rarity);
      // Encabezado: "Épico ───── 2/4".
      const header = this.scene.add.container(0, 0);
      const name = pixelText(this.scene, 0, 2, t(`rarity.${section.rarity}`), rarity.color);
      const count = pixelText(
        this.scene,
        gridW,
        2,
        `${section.discovered}/${section.cards.length}`,
        'grey_2',
      ).setOrigin(1, 0);
      const ruleX = Math.ceil(name.width) + 4;
      const ruleW = gridW - Math.ceil(count.width) - 4 - ruleX;
      const rule = this.scene.add
        .rectangle(ruleX, 6, Math.max(0, ruleW), 1, paletteInt('night_3'))
        .setOrigin(0, 0);
      header.add([name, rule, count]);
      this.addLine({ container: header, height: HEADER_H, cells: [] });

      for (let i = 0; i < section.cards.length; i += COLUMNS) {
        const row = this.scene.add.container(0, 0);
        const cells: Line['cells'] = [];
        section.cards.slice(i, i + COLUMNS).forEach((card, col) => {
          const x = col * CELL.w;
          row.add(this.makeCell(card, x));
          cells.push({ id: card.cat.id, x: x + CELL.frame / 2, y: CELL.frame / 2 });
        });
        this.addLine({ container: row, height: CELL.h, cells });
      }
    }
    memory.offset = Math.min(memory.offset, this.maxOffset());
    this.buildScrollbar();
    this.layoutLines();
  }

  private addLine(line: Line): void {
    this.lines.push(line);
    this.page?.add(line.container);
  }

  private makeCell(card: CatdexCard, x: number): Phaser.GameObjects.Container {
    const s = this.scene;
    const rarity = getRarity(card.cat.rarity);
    const c = s.add.container(x, 0);
    const frame = s.add
      .rectangle(0, 0, CELL.frame, CELL.frame, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt(rarity.color));
    c.add(frame);
    const icon = `${card.cat.sprite ?? 'cat_unknown'}_icon`;
    if (card.discovered) {
      c.add(s.add.image(1, 1, ATLAS.key, frameName(icon, 'default', 0)).setOrigin(0, 0));
      const owned = pixelText(
        s,
        CELL.frame / 2,
        CELL.frame + 2,
        t('catdex.mult', { mult: card.owned }),
        card.owned > 0 ? 'cream' : 'grey_1',
      ).setOrigin(0.5, 0);
      c.add(owned);
    } else {
      c.add(
        s.add
          .image(1, 1, ATLAS.key, silhouetteName(icon))
          .setOrigin(0, 0)
          .setTint(paletteInt('night_3')),
      );
      c.add(pixelText(s, CELL.frame / 2, 8, '?', rarity.color).setOrigin(0.5, 0));
    }
    // Sellos de las variantes vistas, pegados en la esquina como calcomanías (sin subir hasta el
    // nombre de la rareza de arriba).
    let stampY = 0;
    for (const variant of ['golden', 'holo'] as const) {
      if (!card.seen[variant]) continue;
      c.add(
        s.add
          .image(
            CELL.frame - STAMP + 4,
            stampY,
            ATLAS.key,
            frameName(`stamp_${variant}`, 'default', 0),
          )
          .setOrigin(0, 0),
      );
      stampY += 9;
    }

    frame.setInteractive({ useHandCursor: true });
    frame.on('pointerover', () => frame.setStrokeStyle(1, paletteInt('white')));
    frame.on('pointerout', () => frame.setStrokeStyle(1, paletteInt(rarity.color)));
    frame.on('pointerdown', () => {
      sfx().play('click_pop', { pitch: 1.6, volume: 0.5, vary: false });
      this.openDetail(card.cat.id);
    });
    return c;
  }

  // ---- Desplazamiento -------------------------------------------------------------------------

  /** Cuántas líneas entran desde `offset` sin cortar ninguna. */
  private visibleFrom(offset: number): number {
    let used = 0;
    let n = 0;
    for (const line of this.lines.slice(offset)) {
      if (used + line.height > VIEW.h) break;
      used += line.height;
      n++;
    }
    return n;
  }

  /** El desplazamiento más grande que todavía llena la vista. */
  private maxOffset(): number {
    for (let offset = 0; offset < this.lines.length; offset++) {
      if (offset + this.visibleFrom(offset) >= this.lines.length) return offset;
    }
    return 0;
  }

  private scroll(delta: number): void {
    const next = Math.max(0, Math.min(this.maxOffset(), memory.offset + delta));
    if (next === memory.offset) return;
    memory.offset = next;
    this.layoutLines();
    this.registerPoints();
  }

  private layoutLines(): void {
    const visible = this.visibleFrom(memory.offset);
    let y = 0;
    this.lines.forEach((line, i) => {
      const show = i >= memory.offset && i < memory.offset + visible;
      line.container.setVisible(show);
      if (!show) return;
      line.container.setY(y);
      y += line.height;
    });
    this.renderScrollbar();
  }

  private scrollbarParts: {
    thumb: Phaser.GameObjects.Rectangle;
    up: Phaser.GameObjects.Image;
    down: Phaser.GameObjects.Image;
  } | null = null;

  private buildScrollbar(): void {
    if (this.maxOffset() === 0 || !this.page) return;
    const s = this.scene;
    const x = SCROLLBAR.x;
    const trackTop = SCROLLBAR.arrowH + 2;
    const trackH = VIEW.h - 2 * trackTop;
    const track = s.add
      .rectangle(x, trackTop, SCROLLBAR.w, trackH, paletteInt('night_1'))
      .setOrigin(0, 0);
    const thumb = s.add
      .rectangle(x, trackTop, SCROLLBAR.w, 4, paletteInt('gold_2'))
      .setOrigin(0, 0);
    const arrow = frameName('ui_arrow', 'default', 0);
    const up = s.add.image(x + 1, 3, ATLAS.key, arrow);
    const down = s.add.image(x + 1, VIEW.h - 3, ATLAS.key, arrow).setFlipY(true);
    makeButton(up, () => this.scroll(-1));
    makeButton(down, () => this.scroll(1));
    this.scrollbar = s.add.container(0, 0, [track, thumb, up, down]);
    this.page.add(this.scrollbar);
    this.scrollbarParts = { thumb, up, down };
  }

  private renderScrollbar(): void {
    const parts = this.scrollbarParts;
    if (!parts || !this.scrollbar?.active) return;
    const trackTop = SCROLLBAR.arrowH + 2;
    const trackH = VIEW.h - 2 * trackTop;
    const total = this.lines.length;
    const visible = this.visibleFrom(memory.offset);
    const h = Math.max(4, Math.round((trackH * visible) / total));
    const max = this.maxOffset();
    const y = trackTop + (max > 0 ? Math.round(((trackH - h) * memory.offset) / max) : 0);
    parts.thumb.setPosition(SCROLLBAR.x, y).setSize(SCROLLBAR.w, h);
    parts.up.setAlpha(memory.offset > 0 ? 1 : 0.4);
    parts.down.setAlpha(memory.offset < max ? 1 : 0.4);
  }

  // ---- Probabilidades -------------------------------------------------------------------------

  private buildOdds(): void {
    const page = this.page;
    if (!page) return;
    const s = this.scene;
    const lang = getLang();
    const right = (x: number, y: number, text: string, color: Parameters<typeof pixelText>[4]) =>
      pixelText(s, x, y, text, color).setOrigin(1, 0);

    page.add([
      pixelText(s, 0, 0, t('catdex.oddsRarity'), 'grey_2'),
      right(ODDS.chance, 0, t('catdex.oddsChance'), 'grey_2'),
      right(ODDS.cats, 0, t('catdex.oddsCats'), 'grey_2'),
      right(ODDS.each, 0, t('catdex.oddsEach'), 'grey_2'),
      s.add.rectangle(0, 11, ODDS.each, 1, paletteInt('night_3')).setOrigin(0, 0),
    ]);

    let y = 15;
    let anyLocked = false;
    for (const row of oddsTable(this.session.core.rollOptions())) {
      const rarity = getRarity(row.rarity);
      const name = t(`rarity.${row.rarity}`) + (row.locked ? '*' : '');
      anyLocked ||= row.locked;
      page.add([
        pixelText(s, 0, y, name, row.locked ? 'grey_1' : rarity.color),
        right(ODDS.chance, y, row.locked ? '—' : formatPercent(row.chance, lang), 'cream'),
        right(ODDS.cats, y, String(row.cats), 'grey_2'),
        right(ODDS.each, y, row.locked ? '—' : formatPercent(row.perCat, lang), 'grey_2'),
      ]);
      y += ODDS.rowH;
    }

    y += 8;
    page.add(pixelText(s, 0, y, t('catdex.variantsTitle'), 'gold_3'));
    y += 14;
    for (const v of variantOdds(this.session.core.rollOptions())) {
      page.add([
        s.add.image(0, y - 2, ATLAS.key, frameName(`stamp_${v.id}`, 'default', 0)).setOrigin(0, 0),
        pixelText(s, 15, y, t(`catdex.${v.id}`), v.id === 'golden' ? 'gold_3' : 'rare_special'),
        right(ODDS.chance, y, formatPercent(v.chance, lang), 'cream'),
        right(ODDS.each, y, t('catdex.mult', { mult: v.moneyMult }), 'gold_3'),
      ]);
      y += ODDS.rowH + 2;
    }

    y += 10;
    const note = (text: string) => {
      const n = pixelText(s, 0, y, text, 'grey_2').setMaxWidth(VIEW.w);
      page.add(n);
      y += Math.ceil(n.height) + 4;
    };
    note(t('catdex.oddsNote'));
    if (anyLocked) note(t('catdex.lockedNote'));
  }

  // ---- Ficha de un gato -----------------------------------------------------------------------

  private openDetail(catId: string): void {
    this.closeDetail();
    this.detail = new CatdexDetail(this.scene, this.session, catId, VIEW, () => this.closeDetail());
    this.box.add(this.detail.container);
    this.registerPoints();
  }

  private closeDetail(): void {
    if (!this.detail) return;
    this.detail.destroy();
    this.detail = null;
    this.registerPoints();
  }

  // ---- Puntos para `npm run snap` -------------------------------------------------------------

  private registerPoints(): void {
    removeSnapPoints('catdex_');
    if (!this.drawer.isOpen) return;
    const point = (name: string, x: number, y: number): void => {
      const p = this.drawer.screen(x, y);
      registerSnapPoint(`catdex_${name}`, p.x, p.y);
    };
    this.drawer.registerClosePoint();
    this.tabs.centers.forEach((c, i) =>
      point(i === 0 ? 'tab_cats' : 'tab_odds', 8 + c.x, 22 + c.y),
    );
    if (this.detail) {
      for (const [name, p] of this.detail.points()) point(name, p.x, p.y);
      return;
    }
    if (memory.tab !== 0) return;
    for (const line of this.lines) {
      if (!line.container.visible) continue;
      for (const cell of line.cells) {
        point(`cell_${cell.id}`, VIEW.x + cell.x, VIEW.y + line.container.y + cell.y);
      }
    }
    if (this.scrollbarParts) {
      point('scroll_up', VIEW.x + SCROLLBAR.x + 1, VIEW.y + 3);
      point('scroll_down', VIEW.x + SCROLLBAR.x + 1, VIEW.y + VIEW.h - 3);
    }
  }
}
