/**
 * Catdex (GDD §7.1). El botón 📖 de la izquierda, con el contador de descubiertos al lado, despliega
 * un cajón con cuatro pestañas:
 * - Gatos: todos, agrupados por rareza. Descubiertos: su ícono, las copias que tienes y los sellos
 *   de las variantes que viste. Sin descubrir: la silueta con "?" en el color de su rareza (la
 *   pista). Click en uno: su ficha (ver catdexDetail.ts). Arriba de todo, el gato secreto del final, si ya lo viste.
 * - Probabilidades: la tabla real con la suerte actual (la misma que usa el huevo) y las variantes.
 * - Logros (Hito 6): los conseguidos con su trofeo y los que faltan en silueta (GDD §12).
 * - Estadísticas (Hito 9): lo que hiciste desde el primer click (ver catdexStats.ts).
 *
 * La lista se desplaza de a una línea (rueda del mouse o flechas): ver ui/scrollList.ts.
 */
import type { Scene } from 'phaser';
import { ATLAS, frameName, silhouetteName } from '../../art/assetKeys';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import {
  catdexProgress,
  catdexSections,
  oddsTable,
  secretCats,
  variantOdds,
  type CatdexCard,
} from '../core/catdex';
import { achievementMult, conditionMet } from '../core/achievements';
import { formatPercent } from '../core/format';
import { ACHIEVEMENTS } from '../data/achievements';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { getRarity } from '../data/rarities';
import { getLang, t, tKey } from '../i18n';
import type { Session } from '../session';
import { CatdexDetail } from './catdexDetail';
import { CatdexStats } from './catdexStats';
import { DRAWER_BUTTON, Drawer } from './drawer';
import { pixelText } from './pixel';
import { ScrollList, wheelScroll, type ScrollLine } from './scrollList';
import { Tabs } from './tabs';

const BUTTON_Y = 44;
const BOX = { w: 236, h: 284, y: 70 } as const;
/** Zona del contenido de cada pestaña, relativa al panel. */
export const VIEW = { x: 8, y: 38, w: 220, h: 238 } as const;
const CELL = { w: 30, h: 38, frame: 26 } as const;
const COLUMNS = 7;
const HEADER_H = 13;
const STAMP = 11;
/** Centro del ícono dentro del botón del cajón (de ahí "salta" al abrir). */
const DRAWER_ICON_Y = DRAWER_BUTTON / 2;
/** Columnas de la tabla de probabilidades (borde derecho de cada número). */
const ODDS = { chance: 118, cats: 152, each: 212, rowH: 12 } as const;
/** Alto de cada logro en la lista (ícono de 16, nombre y descripción). */
const ACHIEVEMENT_H = 26;

/** Pestañas del cajón. */
const TAB = { cats: 0, odds: 1, achievements: 2, stats: 3 } as const;
const TAB_POINTS = ['tab_cats', 'tab_odds', 'tab_achievements', 'tab_stats'] as const;
/** Pestañas con lista que se desplaza. */
const SCROLLING_TABS: readonly number[] = [TAB.cats, TAB.achievements];

/** Lo que se recuerda aunque la escena se reconstruya (p. ej. al cambiar de idioma). */
const memory = { tab: 0, offset: 0 };

interface Line extends ScrollLine {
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
  private list: ScrollList<Line> | null = null;
  private detail: CatdexDetail | null = null;
  private stats: CatdexStats | null = null;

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
      labels: [
        t('catdex.tabCats'),
        t('catdex.tabOdds'),
        t('catdex.tabAchievements'),
        t('catdex.tabStats'),
      ],
      active: memory.tab,
      onSelect: (i) => {
        if (i !== memory.tab) memory.offset = 0;
        memory.tab = i;
        this.closeDetail();
        this.renderPage();
      },
    });
    this.box.add(this.tabs.container);

    wheelScroll(
      scene,
      () => ({ ...this.drawer.screen(VIEW.x, VIEW.y), w: VIEW.w, h: VIEW.h }),
      () =>
        this.drawer.isOpen && !this.detail && SCROLLING_TABS.includes(memory.tab)
          ? this.list
          : null,
    );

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

  /** Cada frame: las Estadísticas a la vista siguen contando. */
  update(): void {
    if (this.drawer.isOpen) this.stats?.update();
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
    this.list = null;
    this.stats = null;
    this.page = this.scene.add.container(VIEW.x, VIEW.y);
    this.box.add(this.page);
    if (memory.tab === TAB.cats) this.buildCatLines();
    else if (memory.tab === TAB.odds) this.buildOdds();
    else if (memory.tab === TAB.achievements) this.buildAchievements();
    else this.stats = new CatdexStats(this.scene, this.session, this.page);
    this.registerPoints();
  }

  private buildCatLines(): void {
    const page = this.page;
    if (!page) return;
    const list = new ScrollList<Line>(this.scene, page, VIEW, memory, () => this.registerPoints());
    this.list = list;
    const state = this.session.core.state;
    const secrets = secretCats(state);
    if (secrets.length > 0) {
      list.add(this.header(t('catdex.secret'), 'gold_4', ''));
      const row = this.scene.add.container(0, 0);
      const cells: Line['cells'] = [];
      secrets.forEach((cat, col) => {
        const x = col * CELL.w;
        const container = this.frame(x, 'gold_4', cat.id);
        const icon = frameName(`${cat.sprite}_icon`, 'default', 0);
        container.add(this.scene.add.image(1, 1, ATLAS.key, icon).setOrigin(0, 0));
        row.add(container);
        cells.push({ id: cat.id, x: x + CELL.frame / 2, y: CELL.frame / 2 });
      });
      list.add({ container: row, height: CELL.frame + 6, cells });
    }
    for (const section of catdexSections(state)) {
      const label = t(`rarity.${section.rarity}`);
      const { color } = getRarity(section.rarity);
      list.add(this.header(label, color, `${section.discovered}/${section.cards.length}`));

      for (let i = 0; i < section.cards.length; i += COLUMNS) {
        const row = this.scene.add.container(0, 0);
        const cells: Line['cells'] = [];
        section.cards.slice(i, i + COLUMNS).forEach((card, col) => {
          const x = col * CELL.w;
          row.add(this.makeCell(card, x));
          cells.push({ id: card.cat.id, x: x + CELL.frame / 2, y: CELL.frame / 2 });
        });
        list.add({ container: row, height: CELL.h, cells });
      }
    }
    list.finish();
  }

  /** Encabezado de una sección: "Épico ───── 2/4". */
  private header(label: string, color: PaletteName, count: string): Line {
    const container = this.scene.add.container(0, 0);
    const gridW = COLUMNS * CELL.w - (CELL.w - CELL.frame);
    const name = pixelText(this.scene, 0, 2, label, color);
    const right = pixelText(this.scene, gridW, 2, count, 'grey_2').setOrigin(1, 0);
    const ruleX = Math.ceil(name.width) + 4;
    const ruleW = gridW - ruleX - (count ? Math.ceil(right.width) + 4 : 0);
    const rule = this.scene.add
      .rectangle(ruleX, 6, Math.max(0, ruleW), 1, paletteInt('night_3'))
      .setOrigin(0, 0);
    container.add([name, rule, right]);
    return { container, height: HEADER_H, cells: [] };
  }

  /** El marco de una celda: se ilumina al pasar por encima y abre la ficha del gato. */
  private frame(x: number, color: PaletteName, catId: string): Phaser.GameObjects.Container {
    const container = this.scene.add.container(x, 0);
    const frame = this.scene.add
      .rectangle(0, 0, CELL.frame, CELL.frame, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt(color))
      .setInteractive({ useHandCursor: true });
    frame.on('pointerover', () => frame.setStrokeStyle(1, paletteInt('white')));
    frame.on('pointerout', () => frame.setStrokeStyle(1, paletteInt(color)));
    frame.on('pointerdown', () => {
      sfx().play('click_pop', { pitch: 1.6, volume: 0.5, vary: false });
      this.openDetail(catId);
    });
    container.add(frame);
    return container;
  }

  private makeCell(card: CatdexCard, x: number): Phaser.GameObjects.Container {
    const s = this.scene;
    const rarity = getRarity(card.cat.rarity);
    const c = this.frame(x, rarity.color, card.cat.id);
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
    return c;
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

  // ---- Logros ---------------------------------------------------------------------------------

  private buildAchievements(): void {
    const page = this.page;
    if (!page) return;
    const s = this.scene;
    const state = this.session.core.state;
    const have = new Set(state.achievements);
    const list = new ScrollList<Line>(this.scene, page, VIEW, memory, () => this.registerPoints());
    this.list = list;

    // Encabezado: "7/21 · dinero +14%".
    const pct = Math.round((achievementMult(have.size) - 1) * 100);
    const header = s.add.container(0, 0, [
      pixelText(
        s,
        0,
        1,
        t('achievements.progress', { n: have.size, total: ACHIEVEMENTS.length, pct }),
        'gold_3',
      ),
    ]);
    list.add({ container: header, height: 14, cells: [] });

    for (const def of ACHIEVEMENTS) {
      const done = have.has(def.id) || conditionMet(state, def.condition);
      const soon = def.condition.kind === 'comingSoon';
      const row = s.add.container(0, 0);
      const icon = done
        ? s.add.image(0, 2, ATLAS.key, frameName('icon_trophy', 'default', 0))
        : s.add
            .image(0, 2, ATLAS.key, silhouetteName('icon_trophy'))
            .setTint(paletteInt('night_3'));
      icon.setOrigin(0, 0);
      const name = tKey(`achievement.${def.id}.name`);
      row.add([
        icon,
        pixelText(s, 20, 0, name, done ? 'cream' : soon ? 'grey_1' : 'grey_2'),
        pixelText(
          s,
          20,
          11,
          soon ? t('achievements.comingSoon') : tKey(`achievement.${def.id}.desc`),
          soon ? 'grey_1' : 'grey_2',
        ),
      ]);
      list.add({ container: row, height: ACHIEVEMENT_H, cells: [] });
    }
    list.finish();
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
    this.tabs.centers.forEach((c, i) => point(TAB_POINTS[i] ?? `tab_${i}`, 8 + c.x, 22 + c.y));
    if (this.detail) {
      for (const [name, p] of this.detail.points()) point(name, p.x, p.y);
      return;
    }
    const arrows = this.list?.arrows();
    if (arrows && SCROLLING_TABS.includes(memory.tab)) {
      point('scroll_up', VIEW.x + arrows.up.x, VIEW.y + arrows.up.y);
      point('scroll_down', VIEW.x + arrows.down.x, VIEW.y + arrows.down.y);
    }
    if (memory.tab !== TAB.cats) return;
    for (const line of this.list?.lines ?? []) {
      if (!line.container.visible) continue;
      for (const cell of line.cells) {
        point(`cell_${cell.id}`, VIEW.x + cell.x, VIEW.y + line.container.y + cell.y);
      }
    }
  }
}
