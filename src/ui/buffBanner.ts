/**
 * Carteles de los buffs activos, arriba al centro, uno debajo del otro, con su cuenta regresiva:
 * "¡HORA FELIZ! ×5 · 0:27", "¡FRENESÍ! ×5 · 0:15", "¡CLICK FURIOSO! ×20 · 0:08" (GDD §5.1 y §6).
 * Cada uno entra con un "pop"; si el buff se reinicia (salió otro Frenesí), vuelve a hacer pop.
 *
 * Con una tarjeta o la Rueda abierta el tiempo está congelado: los carteles se mudan a un panel
 * "EN PAUSA" abajo a la derecha (arriba los taparían) y vuelven con un "pop" al seguir.
 */
import type { Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import type { PaletteName } from '../../art/palette';
import { formatClock } from '../core/format';
import type { Buff } from '../core/state';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { panel, pixelText } from './pixel';

const TOP_Y = 44;
const LINE_H = 20;
/** Panel "EN PAUSA": su esquina de abajo a la derecha, el margen y el alto de cada renglón. */
const PAUSE = { right: SCREEN.width - 6, bottom: SCREEN.height - 6, pad: 9, lineH: 13 } as const;
const PAUSE_BLINK_MS = 450;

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
  private pauseBox: Phaser.GameObjects.Container | null = null;
  private blink: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    /** Capa del panel "EN PAUSA": encima del velo de la tarjeta y de la Rueda. */
    private readonly pauseDepth: number,
  ) {}

  /** Cada frame: crea, actualiza o quita carteles según los buffs activos. */
  update(paused: boolean): void {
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
      line.text.setY(y).setVisible(!paused);
    });
    if (paused && !this.pauseBox && this.lines.length > 0) this.showPause();
    else if (!paused && this.pauseBox) this.hidePause();
  }

  /** El tiempo no corre, así que los textos del panel no cambian mientras está. */
  private showPause(): void {
    const s = this.scene;
    const { pad, lineH } = PAUSE;
    const icon = s.add
      .image(pad, pad, ATLAS.key, frameName('ui_pause', 'default', 0))
      .setOrigin(0, 0);
    const title = pixelText(s, pad + icon.width + 4, pad - 1, t('buff.paused'), 'cream');
    const rows = this.lines.map((line, i) => {
      const color = STYLES.find((st) => st.source === line.source)?.color ?? 'cream';
      return pixelText(s, pad, pad - 1 + (i + 1) * lineH, line.text.text, color);
    });
    const inner = Math.max(icon.width + 4 + title.width, ...rows.map((r) => r.width));
    const w = Math.ceil(inner) + pad * 2;
    const h = pad * 2 + (rows.length + 1) * lineH - 5;
    this.pauseBox = s.add
      .container(PAUSE.right - w, PAUSE.bottom - h, [panel(s, 0, 0, w, h), icon, title, ...rows])
      .setDepth(this.pauseDepth);
    this.blink = s.time.addEvent({
      delay: PAUSE_BLINK_MS,
      loop: true,
      callback: () => icon.setVisible(!icon.visible),
    });
  }

  private hidePause(): void {
    this.blink?.remove();
    this.blink = null;
    this.pauseBox?.destroy();
    this.pauseBox = null;
    for (const line of this.lines) this.pop(line.text);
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
