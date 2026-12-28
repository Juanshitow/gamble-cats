/**
 * La salida del casino en el escenario (docs/GDD.md §12b): cinco cadenas con su candado, una por pagaré. Un click
 * abre la ventana de la deuda (ui/debtDialog.ts).
 *
 * Cada pagaré pagado rompe el candado de arriba. Se rompe a la vista: si lo terminaste al renacer, espera a que
 * vuelvas del Árbol Cósmico. Después el Barón viene a verlo (GuideScene).
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey } from '../../art/assetKeys';
import { RAIL_Y } from '../../art/backgrounds/casinoLayout';
import {
  EXIT_CHAIN,
  EXIT_CHAIN_YS,
  EXIT_DOOR,
  EXIT_LOCK,
  EXIT_SIGN,
} from '../../art/backgrounds/exitLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { NOTE_LESSONS } from '../data/tutorial';
import { registerSnapPoint } from '../debug/snapHooks';
import { effectsReduced, shake } from '../fx/effects';
import type { FloatingTexts } from '../fx/floatingText';
import type { Particles } from '../fx/particles';
import { t } from '../i18n';
import type { Session } from '../session';
import { isDialogOpen } from '../ui/dialog';
import { panel, pixelText } from '../ui/pixel';
import { FX_EVENTS } from './fxEvents';
import type { Spot } from './guideLink';
import { pendingRebirthChips } from './rebirthCelebration';

/** Como la puerta de la Sala VIP: delante de las tragamonedas, detrás de Mamá y de los huevos. */
const DEPTH = 2;
const LABEL_DEPTH = 780;
const CENTER_X = EXIT_DOOR.x + EXIT_DOOR.w / 2;
/** El candado se abre, y un momento después cae con las dos mitades de su cadena. */
const BREAK = { openMs: 260, fallMs: 420, restMs: 350, delayMs: 350 } as const;
/** Desde qué candado roto se ve luz por la rendija. */
const LIGHT_FROM = 3;

interface LockView {
  chain: Phaser.GameObjects.Sprite;
  lock: Phaser.GameObjects.Sprite;
}

export class ExitDoor {
  private readonly door: Phaser.GameObjects.Sprite;
  private readonly locks: LockView[] = [];
  /** Los candados que ya se vieron romper (puede ir atrás de los pagados). */
  private broken: number;
  private breaking = false;
  private ready: Phaser.GameObjects.Container | null = null;
  private readyText = '';
  /** Ya se vio el final: la puerta quedó abierta de par en par. */
  private open: boolean;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly particles: Particles,
    private readonly floats: FloatingTexts,
    /** ¿La otra puerta está quieta? No se festejan dos cosas a la vez. */
    private readonly quiet: () => boolean,
  ) {
    const s = scene;
    const { debt, lessons, endingSeen } = session.core.state;
    this.open = endingSeen;
    // Cada candado roto trae su escena: si todavía no la viste, tampoco lo viste romperse.
    const seen = NOTE_LESSONS.filter((id) => lessons.includes(id)).length;
    this.broken = Math.min(debt.notes, seen);

    const sign = s.add.sprite(EXIT_SIGN.x, EXIT_SIGN.y, ATLAS.key).setOrigin(0, 0).setDepth(DEPTH);
    sign.play(animKey('exit_sign', 'default'));
    pixelText(s, CENTER_X, EXIT_SIGN.y + EXIT_SIGN.textY, t('debt.sign'), 'rare_uncommon', 2)
      .setOrigin(0.5, 0.5)
      .setDepth(DEPTH + 1);
    this.door = s.add.sprite(EXIT_DOOR.x, EXIT_DOOR.y, ATLAS.key).setOrigin(0, 0).setDepth(DEPTH);
    EXIT_CHAIN_YS.forEach((y) => {
      const at = { x: CENTER_X, y: EXIT_DOOR.y + y };
      const chain = s.add.sprite(at.x, at.y, ATLAS.key).setDepth(DEPTH + 1);
      const lock = s.add.sprite(at.x, at.y + 3, ATLAS.key).setDepth(DEPTH + 2);
      chain.play(animKey('exit_chain', 'whole'));
      this.locks.push({ chain, lock });
    });
    this.dress();

    const top = EXIT_SIGN.y;
    s.add
      .zone(EXIT_SIGN.x, top, EXIT_SIGN.w, RAIL_Y - top)
      .setOrigin(0, 0)
      .setDepth(DEPTH + 3)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        if (this.breaking) return;
        sfx().play('click_pop', { pitch: 1.1, vary: false });
        s.game.events.emit(FX_EVENTS.openDebt);
      });
    this.update();
    registerSnapPoint('exit_door', CENTER_X, EXIT_DOOR.y + 70);
  }

  /** Lo que se ilumina al hablar de la deuda. `null` mientras falte romper un candado: primero se ve eso. */
  light(): Spot | null {
    if (this.breaking || this.broken < this.session.core.state.debt.notes) return null;
    const { x, y, w } = EXIT_SIGN;
    return { x: x - 6, y: y - 6, w: w + 12, h: RAIL_Y - y + 12, shape: 'round' };
  }

  /** Cada frame: ¿falta romper un candado?, ¿te alcanza para terminar el pagaré?, ¿te esperan para la última mano? */
  update(): void {
    const { core } = this.session;
    const scenes = this.scene.scene;
    const covered =
      isDialogOpen() ||
      scenes.isActive('Vip') ||
      scenes.isActive('Rebirth') ||
      pendingRebirthChips() > 0;
    if (this.broken < core.state.debt.notes && !this.breaking && !covered && this.quiet())
      this.breakNext();
    const { clear, left } = core.debt();
    if (core.state.endingSeen !== this.open) {
      this.open = core.state.endingSeen;
      this.dress();
    }
    const quiet = !this.breaking && this.broken >= core.state.debt.notes;
    if (!clear) this.showReady(quiet && core.state.money.gte(left) ? t('debt.finish') : '');
    else this.showReady(quiet && !this.open ? t('debt.lastHand') : '');
  }

  /** El portón y los candados, según cuántos se rompieron. */
  private dress(): void {
    const n = this.broken;
    const light = this.open
      ? 'open'
      : n >= this.locks.length
        ? 'ajar'
        : n >= LIGHT_FROM
          ? 'thin'
          : 'shut';
    this.door.play(animKey('exit_door', light));
    this.locks.forEach(({ chain, lock }, i) => {
      chain.setVisible(i >= n);
      lock.setVisible(i >= n);
      lock.play(animKey('exit_lock', i === n ? 'next' : 'dull'));
    });
  }

  private breakNext(): void {
    const s = this.scene;
    const view = this.locks[this.broken];
    if (!view) return;
    this.breaking = true;
    s.time.delayedCall(BREAK.delayMs, () => {
      sfx().play('lock_break', { vary: false });
      view.lock.play(animKey('exit_lock', 'open'));
      shake(s, 2, 140);
      const tint = [paletteInt('gold_4'), paletteInt('gold_3'), paletteInt('white')];
      this.particles.burst('sparkle', view.lock.x, view.lock.y, 14, { tint });
      s.time.delayedCall(BREAK.openMs, () => this.drop(view));
    });
    s.time.delayedCall(BREAK.delayMs + BREAK.openMs + BREAK.fallMs + BREAK.restMs, () => {
      this.broken++;
      this.breaking = false;
      this.dress();
      s.game.events.emit(FX_EVENTS.lockBroken, { note: this.broken, x: CENTER_X, y: view.lock.y });
    });
  }

  /** Cae el candado, y cada mitad de la cadena por su lado. */
  private drop({ chain, lock }: LockView): void {
    const s = this.scene;
    // Nace sobre el cartel y sube: no se pisa con "SALIDA".
    this.floats.show(t('debt.broken'), CENTER_X, EXIT_SIGN.y - 6, { color: 'gold_4', scale: 1 });
    if (effectsReduced()) {
      chain.setVisible(false);
      lock.setVisible(false);
      return;
    }
    chain.play(animKey('exit_chain', 'left'));
    const other = s.add
      .sprite(chain.x, chain.y, ATLAS.key)
      .setDepth(DEPTH + 1)
      .play(animKey('exit_chain', 'right'));
    const floor = RAIL_Y - EXIT_CHAIN.h / 2;
    const fall = (obj: Phaser.GameObjects.Sprite, y: number, dx: number): void => {
      s.tweens.add({ targets: obj, y, duration: BREAK.fallMs, ease: 'Bounce.easeOut' });
      s.tweens.add({ targets: obj, x: obj.x + dx, duration: BREAK.fallMs, ease: 'Quad.easeOut' });
    };
    fall(chain, floor, -5);
    fall(other, floor, 5);
    fall(lock, RAIL_Y - EXIT_LOCK.h / 2, 0);
    s.time.delayedCall(BREAK.fallMs + BREAK.restMs, () => other.destroy());
  }

  /** Un cartelito saltando sobre la puerta: ya alcanza para el pagaré, o falta la última mano. Vacío, se va. */
  private showReady(label: string): void {
    if (label === this.readyText) return;
    this.readyText = label;
    const s = this.scene;
    if (this.ready) {
      s.tweens.killTweensOf(this.ready);
      this.ready.destroy();
      this.ready = null;
    }
    if (!label) return;
    const text = pixelText(s, 0, 0, label, 'gold_4').setOrigin(0.5, 0.5);
    const w = Math.ceil(text.width) + 14;
    const y = EXIT_SIGN.y - 7;
    this.ready = s.add
      .container(CENTER_X, y, [panel(s, -Math.round(w / 2), -9, w, 18), text])
      .setDepth(LABEL_DEPTH);
    s.tweens.add({
      targets: this.ready,
      y: y - 4,
      duration: 320,
      yoyo: true,
      repeat: -1,
      ease: 'Quad.easeOut',
    });
  }
}
