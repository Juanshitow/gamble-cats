/**
 * Carteles de los buffs activos, arriba al centro, uno debajo del otro, con su cuenta regresiva:
 * "¡HORA FELIZ! ×7 · 0:27", "¡FRENESÍ! ×7 · 0:21", "¡CLIC FURIOSO! ×77 · 0:08" (GDD §5.1 y §6).
 * Cada uno entra con un "pop"; si el buff se reinicia (salió otro Frenesí), vuelve a hacer pop.
 */
import type { Scene } from 'phaser';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import type { PaletteName } from '../../art/palette';
import { formatClock } from '../core/format';
import type { Buff } from '../core/state';
import { tKey } from '../i18n';
import type { Session } from '../session';
import { pixelText } from './pixel';

const TOP_Y = 44;
const LINE_H = 20;

/** Orden y estilo de cada cartel, por la fuente del buff. */
const STYLES: readonly { source: string; key: string; color: PaletteName }[] = [
  { source: 'happy_hour', key: 'buff.happyHour', color: 'gold_3' },
  { source: 'frenzy', key: 'buff.frenzy', color: 'neon_orange' },
  { source: 'click_frenzy', key: 'buff.clickFrenzy', color: 'rare_special' },
];

interface Line {
  source: string;
  text: Phaser.GameObjects.BitmapText;
}

export class BuffBanner {
  private lines: Line[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
  ) {}

  /** Cada frame: crea, actualiza o quita carteles según los buffs activos. */
  update(): void {
    const buffs = this.session.core.state.buffs;
    const active = STYLES.filter((s) => buffs.some((b) => b.source === s.source));
    for (const line of [...this.lines]) {
      if (!active.some((s) => s.source === line.source)) this.remove(line);
    }
    active.forEach((style, i) => {
      const buff = buffs.find((b) => b.source === style.source) as Buff;
      const text = tKey(style.key, {
        mult: this.session.number(buff.mult),
        time: formatClock(buff.msLeft),
      });
      const y = TOP_Y + i * LINE_H;
      let line = this.lines.find((l) => l.source === style.source);
      if (!line) {
        line = {
          source: style.source,
          text: pixelText(this.scene, SCREEN.width / 2, y, text, style.color, 2)
            .setOrigin(0.5, 0)
            .setDepth(this.depth),
        };
        this.lines.push(line);
        this.pop(line.text);
      }
      if (line.text.text !== text) line.text.setText(text);
      line.text.setY(y);
    });
  }

  /** Se reinició un buff (otro Frenesí mientras duraba el primero): su cartel vuelve a saltar. */
  bump(source: string): void {
    const line = this.lines.find((l) => l.source === source);
    if (line) this.pop(line.text);
  }

  private pop(text: Phaser.GameObjects.BitmapText): void {
    this.scene.tweens.killTweensOf(text);
    text.setScale(0.3);
    this.scene.tweens.add({ targets: text, scale: 1, duration: 300, ease: 'Back.easeOut' });
  }

  private remove(line: Line): void {
    this.scene.tweens.killTweensOf(line.text);
    line.text.destroy();
    this.lines = this.lines.filter((l) => l !== line);
  }
}
