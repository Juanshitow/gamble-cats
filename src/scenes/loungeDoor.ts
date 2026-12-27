/**
 * La puerta de la Sala VIP en el escenario (docs/GDD.md §8): adentro están las mesas del casino.
 *
 * - Cerrada, con el cartel apagado, hasta tu primer renacer, que regala el Rasca y Gana. Al cerrar el
 *   Árbol Cósmico se prende el cartel y se corren las cortinas.
 * - Las cinco luces del arco son las cinco mesas: prendida = lista, reloj = esperando, apagada =
 *   todavía no es tuya. Si te regalaron una jugada, su luz titila y salta el cartel "¡GRATIS!".
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { DOOR, DOOR_LAMPS, DOOR_SIGN, signDrop } from '../../art/backgrounds/loungeLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { isLoungeOpen, stationStatus, type StationStatus } from '../core/minigames/stations';
import { LOUNGE_STATIONS, type StationId, type TableId } from '../data/minigames';
import { registerSnapPoint } from '../debug/snapHooks';
import { effectsReduced, shake } from '../fx/effects';
import type { Particles } from '../fx/particles';
import { t } from '../i18n';
import type { Session } from '../session';
import { curvedText, panel, pixelText } from '../ui/pixel';
import { FX_EVENTS } from './fxEvents';
import type { Spot } from './guideLink';
import {
  endLoungePremiere,
  loungePremierePending,
  pendingRebirthChips,
} from './rebirthCelebration';

/** Delante de las tragamonedas y sus luces; detrás del Crupier, de Mamá y de los huevos. */
const DEPTH = 2;
const LABEL_DEPTH = 780;
const CENTER_X = DOOR.x + DOOR.w / 2;
const LETTERS = { off: 'grey_1', on: 'gold_4' } as const;
/** Estreno: pausa al volver del árbol, y lo que tarda el cartel en prenderse (`lounge_sign/flicker`). */
const PREMIERE = { delayMs: 300, flickerMs: 900 } as const;
const RATTLE = { px: 2, ms: 45, times: 5 } as const;
const HINT = { w: 190, ms: 3200 } as const;

type LampAnim = 'off' | 'ready' | 'waiting' | 'free';

function lampAnim(status: StationStatus): LampAnim {
  if (status.kind === 'ready') return status.free ? 'free' : 'ready';
  return status.kind === 'waiting' ? 'waiting' : 'off';
}

export class LoungeDoor {
  private readonly door: Phaser.GameObjects.Sprite;
  private readonly sign: Phaser.GameObjects.Sprite;
  private readonly letters: Phaser.GameObjects.Container;
  private readonly lamps = new Map<
    StationId,
    { sprite: Phaser.GameObjects.Sprite; anim: LampAnim | null }
  >();
  private state: 'closed' | 'opening' | 'open';
  /** Recién renacido por primera vez: ya es tuya, pero se abre después de ver el Árbol. */
  private waitForTree = loungePremierePending();
  private free: Phaser.GameObjects.Container | null = null;
  private hint: Phaser.GameObjects.Container | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly particles: Particles,
  ) {
    const s = scene;
    this.state = isLoungeOpen(session.core) && !this.waitForTree ? 'open' : 'closed';
    this.sign = s.add.sprite(DOOR_SIGN.x, DOOR_SIGN.y, ATLAS.key).setOrigin(0, 0).setDepth(DEPTH);
    this.letters = curvedText(
      s,
      CENTER_X,
      DOOR_SIGN.y + DOOR_SIGN.textY,
      t('lounge.title'),
      LETTERS.off,
      2,
      signDrop,
    ).setDepth(DEPTH + 1);
    this.door = s.add.sprite(DOOR.x, DOOR.y, ATLAS.key).setOrigin(0, 0).setDepth(DEPTH);
    LOUNGE_STATIONS.forEach((id, i) => {
      const at = DOOR_LAMPS[i] ?? { x: 0, y: 0 };
      const sprite = s.add.sprite(DOOR.x + at.x + 0.5, DOOR.y + at.y + 0.5, ATLAS.key);
      this.lamps.set(id, { sprite: sprite.setDepth(DEPTH + 1), anim: null });
    });
    this.lightSign(this.state === 'open');
    this.door.play(animKey('lounge_door', this.state === 'open' ? 'open' : 'closed'));
    for (const obj of [this.door, this.sign]) {
      obj.setInteractive({ useHandCursor: true });
      obj.on('pointerdown', () => this.onClick());
    }
    this.update();
    registerSnapPoint('lounge_door', CENTER_X, DOOR.y + 84);
  }

  /** Lo que ilumina el Crupier al presentar la sala: el cartel y la puerta, cuando ya está abierta. */
  light(): Spot | null {
    if (this.state !== 'open') return null;
    const { x, y, w } = DOOR_SIGN;
    return { x: x - 6, y: y - 8, w: w + 12, h: DOOR.y + DOOR.h - y + 14, shape: 'round' };
  }

  /** ¿Está quieta? Recién ganada, le falta (o está haciendo) su estreno. */
  get settled(): boolean {
    return this.state === 'open' || !isLoungeOpen(this.session.core);
  }

  /** Cada frame: las luces de las mesas y, si acabas de recibir la primera, el estreno. */
  update(): void {
    const { core } = this.session;
    const inTree = this.scene.scene.isActive('Vip');
    // Se renace desde el Árbol mismo: el que cuenta es el que se abre después de volar las fichas.
    if (this.waitForTree && inTree && pendingRebirthChips() === 0) {
      this.waitForTree = false;
      endLoungePremiere();
    }
    if (this.state === 'closed' && isLoungeOpen(core) && !inTree && !this.waitForTree) {
      this.premiere();
    }
    let free = false;
    for (const [id, lamp] of this.lamps) {
      const anim = this.state === 'open' ? lampAnim(stationStatus(core, id)) : 'off';
      free ||= anim === 'free';
      if (anim === lamp.anim) continue;
      lamp.anim = anim;
      lamp.sprite.play(animKey('lounge_lamp', anim));
    }
    this.showFree(free);
  }

  /** La espera de una mesa terminó: su luz se prende con un destello. */
  onReady(table: TableId): void {
    sfx().play('ability_ready', { volume: 0.5, vary: false });
    const lamp = this.lamps.get(table)?.sprite;
    if (lamp) this.particles.burst('sparkle', lamp.x, lamp.y, 8, { tint: paletteInt('gold_4') });
  }

  private onClick(): void {
    if (this.state === 'open') {
      sfx().play('click_pop', { pitch: 1.4, vary: false });
      this.scene.game.events.emit(FX_EVENTS.openLounge);
      return;
    }
    if (this.state === 'closed' && !this.waitForTree) this.rattle();
  }

  private lightSign(on: boolean): void {
    this.sign.off('animationupdate');
    this.sign.play(animKey('lounge_sign', on ? 'on' : 'off'));
    this.tintLetters(on);
  }

  private tintLetters(on: boolean): void {
    const tint = paletteInt(on ? LETTERS.on : LETTERS.off);
    for (const letter of this.letters.list as Phaser.GameObjects.BitmapText[]) letter.setTint(tint);
  }

  /** La primera mesa ya es tuya: parpadea el cartel, se corren las cortinas y llueve confeti. */
  private premiere(): void {
    const s = this.scene;
    this.state = 'opening';
    this.hint?.destroy();
    this.hint = null;
    const reduced = effectsReduced();
    s.time.delayedCall(PREMIERE.delayMs, () => {
      if (reduced) return;
      // Los frames impares del parpadeo son los prendidos: las letras lo siguen.
      this.sign.on('animationupdate', (_: unknown, frame: { index: number }) =>
        this.tintLetters(frame.index % 2 === 1),
      );
      this.sign.play(animKey('lounge_sign', 'flicker'));
      sfx().play('wheel_tick', { vary: false });
    });
    s.time.delayedCall(PREMIERE.delayMs + (reduced ? 0 : PREMIERE.flickerMs), () => {
      this.lightSign(true);
      sfx().play('achievement', { vary: false, volume: 0.8 });
      sfx().play('curtain', { vary: false });
      this.door.play(animKey('lounge_door', 'opening'));
      this.door.once('animationcomplete', () => {
        this.door.play(animKey('lounge_door', 'open'));
        this.state = 'open';
        shake(s, 2, 160);
        const tint = [paletteInt('gold_3'), paletteInt('rare_mythic'), paletteInt('rare_special')];
        this.particles.burst('confetti', CENTER_X, DOOR.y + 30, 30, { tint });
        this.particles.burst('sparkle', CENTER_X, DOOR_SIGN.y + 20, 10, {
          tint: paletteInt('gold_4'),
        });
        s.game.events.emit(FX_EVENTS.loungeOpened);
      });
    });
  }

  /** Todavía cerrada: las cortinas se sacuden y un cartelito dice cómo abrirla. */
  private rattle(): void {
    const s = this.scene;
    sfx().play('cant_afford', { vary: false, volume: 0.6 });
    if (!effectsReduced()) {
      s.tweens.killTweensOf(this.door);
      this.door.setX(DOOR.x);
      s.tweens.add({
        targets: this.door,
        x: DOOR.x + RATTLE.px,
        duration: RATTLE.ms,
        yoyo: true,
        repeat: RATTLE.times - 1,
        onComplete: () => this.door.setX(DOOR.x),
      });
    }
    if (this.hint) return;
    const text = pixelText(s, 0, 0, t('lounge.closed'), 'cream')
      .setMaxWidth(HINT.w - 16)
      .setCenterAlign()
      .setOrigin(0.5, 0.5);
    const h = Math.ceil(text.height) + 12;
    const x = Math.min(CENTER_X, SCREEN.width - HINT.w / 2 - 4);
    const hint = s.add
      .container(x, DOOR.y + 62, [panel(s, -HINT.w / 2, -h / 2, HINT.w, h), text])
      .setDepth(LABEL_DEPTH)
      .setScale(0.6);
    this.hint = hint;
    s.tweens.add({ targets: hint, scale: 1, duration: 180, ease: 'Back.easeOut' });
    s.time.delayedCall(HINT.ms, () => {
      if (this.hint !== hint) return;
      this.hint = null;
      hint.destroy();
    });
  }

  /** "¡GRATIS!" saltando sobre el cartel mientras haya una jugada regalada. */
  private showFree(on: boolean): void {
    if (on === (this.free !== null)) return;
    const s = this.scene;
    if (this.free) {
      s.tweens.killTweensOf(this.free);
      this.free.destroy();
      this.free = null;
      return;
    }
    const text = pixelText(s, 0, 0, t('casino.free'), 'gold_4').setOrigin(0.5, 0.5);
    const w = Math.ceil(text.width) + 14;
    const y = DOOR_SIGN.y - 9;
    this.free = s.add
      .container(CENTER_X, y, [panel(s, -Math.round(w / 2), -9, w, 18), text])
      .setDepth(LABEL_DEPTH);
    s.tweens.add({
      targets: this.free,
      y: y - 4,
      duration: 320,
      yoyo: true,
      repeat: -1,
      ease: 'Quad.easeOut',
    });
  }
}
