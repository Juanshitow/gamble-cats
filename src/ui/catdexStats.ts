/**
 * La página de Estadísticas del Catdex (GDD §12): lo que hiciste desde el primer click. Sobrevive a
 * los renaceres. Los números se actualizan solos mientras la miras (el tiempo jugado corre).
 */
import type { Scene } from 'phaser';
import { paletteInt } from '../../art/palette';
import { splitDuration } from '../core/format';
import type { Stats } from '../core/state';
import { DICE_MAX_DOUBLES } from '../data/minigames';
import { t, type I18nKey } from '../i18n';
import type { Session } from '../session';
import { pixelText } from './pixel';

/** Borde derecho de los números, y altos de cada línea. */
const RIGHT = 212;
const ROW_H = 13;
const HEADER_H = 15;
const SECTION_GAP = 7;
/** Cada cuánto se vuelven a leer los números. */
const REFRESH_MS = 250;

/** Tiempo jugado: "3 h 12 min", y con menos de una hora "12 min 5 s". */
export function playedText(ms: number): string {
  const { h, m, s } = splitDuration(ms);
  return h > 0 ? t('stats.hours', { h, m }) : t('stats.minutes', { m, s });
}

type Value = (stats: Stats, session: Session) => string;

const SECTIONS: readonly { title: I18nKey; rows: readonly [I18nKey, Value][] }[] = [
  {
    title: 'stats.general',
    rows: [
      ['stats.played', (s) => playedText(s.playedMs)],
      ['stats.clicks', (s, session) => session.number(s.momClicks)],
      ['stats.crits', (s, session) => session.number(s.crits)],
      ['stats.combo', (s, session) => session.number(s.maxCombo)],
      ['stats.eggs', (s, session) => session.number(s.eggsOpened)],
      ['stats.money', (s, session) => session.money(s.moneyEarned)],
    ],
  },
  {
    title: 'stats.rebirth',
    rows: [
      ['stats.rebirths', (s, session) => session.number(s.rebirths)],
      ['stats.chips', (s, session) => session.number(s.chipsEarned)],
    ],
  },
  {
    title: 'stats.lounge',
    rows: [
      ['stats.jackpots', (s, session) => session.number(s.jackpots)],
      ['stats.doubles', (s) => t('catdex.progress', { n: s.diceDoubles, total: DICE_MAX_DOUBLES })],
      ['stats.numbers', (s, session) => session.number(s.rouletteNumbers)],
      ['stats.naturals', (s, session) => session.number(s.blackjackNaturals)],
    ],
  },
];

export class CatdexStats {
  private readonly cells: { text: Phaser.GameObjects.BitmapText; value: Value }[] = [];
  private nextAt = 0;

  /** Dibuja la página en `page` (su (0,0) es la esquina de la vista). */
  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    page: Phaser.GameObjects.Container,
  ) {
    let y = 0;
    for (const section of SECTIONS) {
      const title = pixelText(scene, 0, y, t(section.title), 'gold_3');
      const ruleX = Math.ceil(title.width) + 4;
      const rule = scene.add
        .rectangle(ruleX, y + 4, RIGHT - ruleX, 1, paletteInt('night_3'))
        .setOrigin(0, 0);
      page.add([title, rule]);
      y += HEADER_H;
      for (const [label, value] of section.rows) {
        const text = pixelText(scene, RIGHT, y, '', 'cream').setOrigin(1, 0);
        this.cells.push({ text, value });
        page.add([pixelText(scene, 6, y, t(label), 'grey_2'), text]);
        y += ROW_H;
      }
      y += SECTION_GAP;
    }
    this.update();
  }

  /** Cada frame: vuelve a leer los números, pero solo unas pocas veces por segundo. */
  update(): void {
    if (this.scene.time.now < this.nextAt) return;
    this.nextAt = this.scene.time.now + REFRESH_MS;
    const { stats } = this.session.core.state;
    for (const { text, value } of this.cells) text.setText(value(stats, this.session));
  }
}
