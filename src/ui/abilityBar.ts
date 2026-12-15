/**
 * Botones de las habilidades (GDD §5.1), abajo a la izquierda: uno por cada habilidad comprada.
 * Mientras se recarga, un "reloj" tramado tapa la parte de la espera que falta y se ve cuánto queda
 * (en minutos o segundos); lista, el botón late y suena "¡ding!". Click: la usa.
 *
 * También muestra arriba el cartel de la Hora Feliz con su cuenta regresiva mientras dura.
 */
import { Geom, type Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { ABILITY_BAR, SCREEN } from '../../art/backgrounds/casinoLayout';
import { COOLDOWN } from '../../art/sprites/ui';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { GameEvents } from '../core/events';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { ABILITIES, getAbility } from '../data/abilities';
import { effectsReduced } from '../fx/effects';
import type { Particles } from '../fx/particles';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { panel, pixelText } from './pixel';
import type { Tooltip } from './tooltip';

const BUTTON = ABILITY_BAR.size;
const BAR_Y = ABILITY_BAR.y;
/** Cartel de la Hora Feliz: centro arriba. */
const BANNER_Y = 44;
const SHAKE = { px: 2, ms: 40, times: 3 } as const;

interface AbilityButton {
  id: string;
  container: Phaser.GameObjects.Container;
  icon: Phaser.GameObjects.Image;
  cover: Phaser.GameObjects.Image;
  time: Phaser.GameObjects.BitmapText;
  pulse: Phaser.Tweens.Tween | null;
}

export class AbilityBar {
  private buttons: AbilityButton[] = [];
  private banner: Phaser.GameObjects.BitmapText | null = null;
  private bannerText = '';

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    private readonly particles: Particles,
    private readonly tooltip: Tooltip,
  ) {
    this.rebuild();
  }

  /** Arma un botón por habilidad comprada (al crear la escena o al comprar una). */
  rebuild(): void {
    for (const b of this.buttons) b.container.destroy();
    this.buttons = [];
    removeSnapPoints('ability_');
    const owned = ABILITIES.filter((a) => this.session.core.ownsAbility(a.id));
    owned.forEach((def, i) => this.buttons.push(this.makeButton(def.id, i)));
    this.update();
  }

  onBought(e: GameEvents['ability:bought']): void {
    this.rebuild();
    const b = this.buttons.find((x) => x.id === e.id);
    if (!b) return;
    b.container.setScale(0.2);
    this.scene.tweens.add({ targets: b.container, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  onReady(e: GameEvents['ability:ready']): void {
    const b = this.buttons.find((x) => x.id === e.id);
    if (!b) return;
    sfx().play('ability_ready', { vary: false });
    const c = this.center(b);
    this.particles.burst('sparkle', c.x, c.y, 6, { tint: paletteInt('gold_4') });
    this.update();
  }

  // ---- Botones --------------------------------------------------------------------------------

  private makeButton(id: string, index: number): AbilityButton {
    const s = this.scene;
    const x = ABILITY_BAR.x + index * (BUTTON + ABILITY_BAR.gap);
    const icon = s.add.image(
      BUTTON / 2,
      BUTTON / 2,
      ATLAS.key,
      frameName(`ability_${id}`, 'default', 0),
    );
    const cover = s.add.image(
      BUTTON / 2,
      BUTTON / 2,
      ATLAS.key,
      frameName('ui_cooldown', 'default', 0),
    );
    const time = pixelText(s, BUTTON / 2, 6, '', 'cream').setOrigin(0.5, 0);
    const container = s.add
      .container(x, BAR_Y, [panel(s, 0, 0, BUTTON, BUTTON), icon, cover, time])
      .setDepth(this.depth);
    container.setSize(BUTTON, BUTTON);
    container.setInteractive({
      hitArea: new Geom.Rectangle(BUTTON / 2, BUTTON / 2, BUTTON, BUTTON),
      hitAreaCallback: Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    const button: AbilityButton = { id, container, icon, cover, time, pulse: null };
    container.on('pointerover', () => this.showTooltip(button));
    container.on('pointerout', () => this.tooltip.hide());
    container.on('pointerdown', () => this.press(button));
    registerSnapPoint(`ability_${id}`, x + BUTTON / 2, BAR_Y + BUTTON / 2);
    return button;
  }

  private center(b: AbilityButton): { x: number; y: number } {
    return { x: b.container.x + BUTTON / 2, y: b.container.y + BUTTON / 2 };
  }

  private press(b: AbilityButton): void {
    if (!this.session.core.useAbility(b.id)) {
      sfx().play('cant_afford', { vary: false });
      this.shakeButton(b);
      return;
    }
    sfx().play('ability_use', { vary: false });
    const c = this.center(b);
    this.particles.burst('star', c.x, c.y, 4);
    this.particles.burst('sparkle', c.x, c.y, 6, { tint: paletteInt('gold_4') });
    this.tooltip.hide();
    this.update();
  }

  private shakeButton(b: AbilityButton): void {
    if (effectsReduced()) return;
    const c = b.container;
    const restX = c.x;
    this.scene.tweens.add({
      targets: c,
      x: restX + SHAKE.px,
      duration: SHAKE.ms,
      yoyo: true,
      repeat: SHAKE.times - 1,
      onComplete: () => c.setX(restX),
    });
  }

  private showTooltip(b: AbilityButton): void {
    const def = getAbility(b.id);
    if (!def) return;
    const ms = this.session.core.state.abilities[b.id]?.cooldownMs ?? 0;
    const status = ms > 0 ? t('abilities.cooling', { time: clock(ms) }) : t('abilities.ready');
    this.tooltip.show(
      [
        { text: tKey(`ability.${b.id}.name`), color: 'gold_3' },
        { text: status, color: ms > 0 ? 'grey_2' : 'rare_uncommon' },
      ],
      { x: b.container.x, y: b.container.y, w: BUTTON, h: BUTTON },
      'right',
    );
  }

  // ---- Cada frame -----------------------------------------------------------------------------

  /** Espera de cada botón y cartel de la Hora Feliz (llamar en cada frame). */
  update(): void {
    const core = this.session.core;
    for (const b of this.buttons) {
      const def = getAbility(b.id);
      const ms = core.state.abilities[b.id]?.cooldownMs ?? 0;
      const cooling = ms > 0 && def !== undefined;
      b.cover.setVisible(cooling);
      b.time.setVisible(cooling);
      if (cooling) {
        const elapsed = 1 - ms / def.cooldownMs;
        const frame = Math.min(COOLDOWN.frames - 1, Math.floor(elapsed * COOLDOWN.frames));
        b.cover.setFrame(frameName('ui_cooldown', 'default', frame));
        b.time.setText(short(ms));
        this.stopPulse(b);
      } else {
        this.startPulse(b);
      }
    }
    this.updateBanner();
  }

  private startPulse(b: AbilityButton): void {
    if (b.pulse) return;
    b.pulse = this.scene.tweens.add({
      targets: b.icon,
      scale: effectsReduced() ? 1.06 : 1.15,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private stopPulse(b: AbilityButton): void {
    if (!b.pulse) return;
    b.pulse.stop();
    b.pulse = null;
    b.icon.setScale(1);
  }

  /** Mientras dura la Hora Feliz: "¡HORA FELIZ! ×7 · 0:27" arriba al centro. */
  private updateBanner(): void {
    const buff = this.session.core.state.buffs.find((b) => b.source === 'happy_hour');
    const text = buff
      ? t('buff.happyHour', {
          mult: this.session.number(buff.mult),
          time: clock(buff.msLeft),
        })
      : '';
    if (text === this.bannerText) return;
    this.bannerText = text;
    if (!text) {
      this.banner?.destroy();
      this.banner = null;
      return;
    }
    if (!this.banner) {
      this.banner = pixelText(this.scene, SCREEN.width / 2, BANNER_Y, text, 'gold_3', 2)
        .setOrigin(0.5, 0)
        .setDepth(this.depth);
      this.banner.setScale(0.3);
      this.scene.tweens.add({
        targets: this.banner,
        scale: 1,
        duration: 300,
        ease: 'Back.easeOut',
      });
      return;
    }
    this.banner.setText(text);
  }
}

/** "4:07" para el cartel. */
function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Lo que cabe en el botón: minutos ("12m") o, en el último minuto, segundos ("42s"). */
function short(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return s >= 60
    ? t('abilities.minutes', { n: Math.ceil(s / 60) })
    : t('abilities.seconds', { n: s });
}
