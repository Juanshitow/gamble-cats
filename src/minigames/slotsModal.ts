/**
 * Tragamonedas (docs/GDD.md §8): al apostar baja la palanca, los tres rodillos giran y frenan de
 * izquierda a derecha. Paga la línea del medio; Mamá es comodín.
 *
 * Los rodillos son las tiras de verdad (SLOTS_REELS) y giran por detrás del gabinete, que tiene tres
 * huecos. Dónde frenan lo decidió el core al apostar: un click en la máquina solo los apura. Si los
 * dos primeros van para un premio bueno, el último frena de a poco.
 */
import type { Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, animKey, frameName } from '../../art/assetKeys';
import {
  SLOTS_BULBS,
  SLOTS_DISPLAY,
  SLOTS_LEVER,
  SLOTS_LINE_Y,
  SLOTS_MACHINE,
  SLOTS_MARQUEE,
  SLOTS_WINDOW,
  slotsReelX,
} from '../../art/backgrounds/slotsLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import type { BetChoice } from '../core/game';
import {
  slotsChance,
  slotsHope,
  slotsLine,
  slotsMatches,
  slotsPrize,
  slotsSymbol,
} from '../core/minigames/slots';
import type { SlotsSpin } from '../core/state';
import { SLOTS_PRIZES, SLOTS_REELS, SLOTS_WILD, type TableId } from '../data/minigames';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { effectsReduced, shake } from '../fx/effects';
import type { Pt } from '../fx/math';
import { ReelMotion } from '../fx/reel';
import { t, tKey } from '../i18n';
import { panel, pixelText } from '../ui/pixel';
import { BELOW_Y, CENTER_X, TableModal, type PayRow } from './tableModal';

const MACHINE = { x: CENTER_X - SLOTS_MACHINE.w / 2 - 4, y: 44 } as const;
const PITCH = SLOTS_WINDOW.pitch;
/** Los símbolos que se ven de cada rodillo: dos arriba de la línea, el de la línea y uno abajo. */
const SLOT_ROWS = [-2, -1, 0, 1] as const;
const LINE_ROW = SLOT_ROWS.indexOf(0);
/** La palanca tarda esto en bajar; después, cuándo empieza a frenar cada rodillo (ms). */
const LEVER_MS = 170;
const STOP_AT = [760, 1180, 1600] as const;
/** Frenada normal, con suspenso y apurada por un click: últimos símbolos y cuánto tardan. */
const STOP = { lead: 4, ms: 560 } as const;
const SUSPENSE = { lead: 17, ms: 2000, mult: 12, beatMs: 420 } as const;
const HURRY = { stepMs: 90, ms: 180 } as const;
/** Por encima de esta velocidad (símbolos/s) se dibujan borrosos. */
const BLUR_SPEED = 13;
const SPIN_SOUND_MS = 210;
/** Cada cuánto cambian las bombitas: quieta, girando y festejando. */
const BULB_MS = { idle: 420, spin: 70, win: 110 } as const;
const BULB_REDUCED_MS = 900;
const WIN_LIGHTS_MS = 2600;
/** Lo que se ve la primera vez que la abres. */
const FIRST_STOPS = [0, 1, 3] as const;
/** La pista de abajo: centro y alto de su panel. */
const HINT = { y: BELOW_Y - 10, h: 20, pad: 9 } as const;

type Phase = 'idle' | 'spinning' | 'done';
type Lights = keyof typeof BULB_MS;

interface Reel {
  motion: ReelMotion;
  images: Phaser.GameObjects.Image[];
  /** Fondo dorado del símbolo premiado. */
  glow: Phaser.GameObjects.Rectangle;
  started: boolean;
}

export class SlotsModal extends TableModal {
  protected readonly table: TableId = 'slots';
  private phase: Phase = 'idle';
  private spin: SlotsSpin | null = null;
  /** Dónde quedaron los rodillos: al volver a abrir la ventana siguen ahí. */
  private rest: number[] = [...FIRST_STOPS];
  private reels: Reel[] = [];
  private stopAt: number[] = [];
  private elapsed = 0;
  private hurried = false;
  /** El último rodillo está frenando con suspenso. */
  private suspense = false;
  private nextBeat = 0;
  private nextSpinSound = 0;
  private lastTick = 0;
  private lever: Phaser.GameObjects.Sprite | null = null;
  private marquee: Phaser.GameObjects.BitmapText | null = null;
  private display: Phaser.GameObjects.BitmapText | null = null;
  private hint: Phaser.GameObjects.Container | null = null;
  private bulbs: Phaser.GameObjects.Image[] = [];
  private lights: Lights = 'idle';
  private bulbStep = 0;
  private nextBulb = 0;
  private winUntil = 0;

  protected title(): string {
    return t('slots.title');
  }

  protected goal(): string {
    return t('slots.goal');
  }

  protected payRows(): readonly PayRow[] {
    return SLOTS_PRIZES.map((p) => ({
      icon: `sym_${p.symbol}`,
      mult: p.mult,
      chance: slotsChance(p),
      note: p.count === 2 ? t('slots.pair') : undefined,
    }));
  }

  protected loseChance(): number {
    return slotsChance(null);
  }

  // ---- Armado ------------------------------------------------------------------------------------

  protected build(): void {
    const s = this.scene;
    const root = this.own(s.add.container(MACHINE.x, MACHINE.y).setDepth(this.depth + 1));
    this.reels = SLOTS_REELS.map((strip, i) => this.buildReel(s, root, strip.length, i));

    this.lever = s.add
      .sprite(SLOTS_LEVER.x, SLOTS_LEVER.y, ATLAS.key, frameName('slots_lever', 'idle', 0))
      .setOrigin(0, 0);
    const cabinet = s.add.image(0, 0, BACKGROUNDS.slotsMachine.key).setOrigin(0, 0);
    for (const part of [this.lever, cabinet]) {
      part.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.onMachine());
    }
    this.bulbs = SLOTS_BULBS.map((p) =>
      s.add.image(p.x, p.y, ATLAS.key, frameName('slots_bulb', 'off', 0)).setOrigin(0, 0),
    );
    const label = (
      box: { x: number; y: number; w: number; h: number },
      color: PaletteName,
      scale: number,
    ) =>
      this.tracks(
        pixelText(s, box.x + box.w / 2, box.y + box.h / 2, '', color, scale).setOrigin(0.5, 0.5),
      );
    this.marquee = label(SLOTS_MARQUEE, 'gold_3', 2);
    this.display = label(SLOTS_DISPLAY, 'rare_special', 1);
    root.add([this.lever, cabinet, ...this.bulbs, this.marquee, this.display]);
    this.hint = this.own(s.add.container(CENTER_X, HINT.y).setDepth(this.depth + 1));

    s.events.on('update', this.onUpdate);
    this.reels.forEach((reel, i) => this.drawReel(reel, i));
    this.lights = 'idle';
    this.setPhase('idle');
    root.setY(-SLOTS_MACHINE.h);
    s.tweens.add({ targets: root, y: MACHINE.y, duration: 320, ease: 'Back.easeOut' });
    // Una tirada pagada y sin cobrar (recargaste a mitad de camino): vuelve a girar y cae igual.
    const pending = this.session.core.state.slots;
    if (pending) this.start(pending);
  }

  private buildReel(s: Scene, root: Phaser.GameObjects.Container, size: number, i: number): Reel {
    const x = slotsReelX(i);
    const { reelW, h, y } = SLOTS_WINDOW;
    const paper = s.add.rectangle(x, y + h / 2, reelW, h, paletteInt('cream'));
    const glow = s.add
      .rectangle(x, SLOTS_LINE_Y, reelW, PITCH, paletteInt('gold_3'))
      .setVisible(false);
    const images = SLOT_ROWS.map(() =>
      this.tracks(s.add.image(x, 0, ATLAS.key, frameName('sym_fish', 'default', 0))),
    );
    root.add([paper, glow, ...images]);
    return { motion: new ReelMotion(size, this.rest[i] ?? 0), images, glow, started: false };
  }

  protected teardown(): void {
    this.scene.events.off('update', this.onUpdate);
    this.lever = null;
    this.marquee = null;
    this.display = null;
    this.hint = null;
    this.reels = [];
    this.bulbs = [];
    this.spin = null;
    this.phase = 'idle';
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.playing = phase === 'spinning';
    const best = Math.max(...SLOTS_PRIZES.map((p) => p.mult));
    if (phase !== 'done') this.marquee?.setText(t('casino.upTo', { mult: best }));
    if (phase === 'idle') this.say(t('casino.pick'));
    if (phase === 'spinning') this.say(t('slots.spinning'));
    this.showHint(
      phase === 'idle' ? t('slots.wild') : phase === 'spinning' ? t('slots.hurry') : '',
    );
    if (phase === 'spinning') {
      registerSnapPoint('table_ui_machine', CENTER_X, MACHINE.y + SLOTS_LINE_Y);
    } else {
      removeSnapPoint('table_ui_machine');
    }
  }

  /** La pista debajo de la máquina, en su panel (o nada: ahí va el cartel del premio). */
  private showHint(text: string): void {
    this.hint?.removeAll(true);
    if (!text) return;
    const label = pixelText(this.scene, 0, 0, text, 'cream').setOrigin(0.5, 0.5);
    const w = Math.ceil(label.width) + HINT.pad * 2;
    this.hint?.add([panel(this.scene, -Math.round(w / 2), -HINT.h / 2, w, HINT.h), label]);
  }

  /** Escribe en la pantallita. */
  private say(text: string, color: PaletteName = 'rare_special'): void {
    this.display?.setText(text).setTint(paletteInt(color));
  }

  // ---- Jugar -------------------------------------------------------------------------------------

  protected play(choice: BetChoice): boolean {
    const spin = this.session.core.playSlots(choice);
    if (!spin) return false;
    if (choice !== 'free') this.deps.onBet({ x: CENTER_X, y: MACHINE.y + SLOTS_DISPLAY.y });
    this.start(spin);
    return true;
  }

  /** Baja la palanca; los rodillos arrancan apenas llega abajo. */
  private start(spin: SlotsSpin): void {
    this.spin = spin;
    this.elapsed = 0;
    this.hurried = false;
    this.suspense = false;
    this.stopAt = [...STOP_AT];
    this.nextSpinSound = LEVER_MS;
    this.clearResult();
    for (const reel of this.reels) reel.started = false;
    this.lever?.play(animKey('slots_lever', 'pull'));
    sfx().play('slots_lever', { vary: false });
    this.setLights('spin');
    this.setPhase('spinning');
  }

  /** Click en la máquina: girando, frena ya; si no, recuerda que primero se apuesta. */
  private onMachine(): void {
    if (this.deps.covered()) return;
    if (this.phase === 'spinning') {
      this.hurry();
      return;
    }
    sfx().play('click_pop', { pitch: 1.2, volume: 0.5, vary: false });
    this.say(t('casino.pick'));
    const { display } = this;
    if (!display || effectsReduced()) return;
    this.scene.tweens.killTweensOf(display);
    display.setScale(1);
    this.scene.tweens.add({ targets: display, scale: 1.15, duration: 90, yoyo: true, repeat: 1 });
  }

  /** Frena ya los rodillos que falten, uno atrás del otro. */
  private hurry(): void {
    if (this.elapsed < LEVER_MS) return;
    this.hurried = true;
    this.suspense = false;
    let n = 0;
    this.reels.forEach(({ motion }, i) => {
      if (motion.stopping) motion.hurry(HURRY.ms);
      else if (motion.moving) {
        this.stopAt[i] = Math.min(this.stopAt[i] ?? 0, this.elapsed + n++ * HURRY.stepMs);
      }
    });
  }

  private readonly onUpdate = (_time: number, delta: number): void => {
    this.runBulbs();
    if (this.phase !== 'spinning' || !this.spin) return;
    const { stops } = this.spin;
    this.elapsed += delta;
    if (this.elapsed < LEVER_MS) return;
    this.reels.forEach((reel, i) => {
      const { motion } = reel;
      if (!reel.started) {
        reel.started = true;
        motion.start();
      } else if (motion.moving && !motion.stopping && this.elapsed >= (this.stopAt[i] ?? 0)) {
        this.brake(motion, i, stops);
      }
      if (!motion.moving) return;
      const landed = motion.update(delta);
      this.drawReel(reel, i);
      if (landed) this.onLanded(i, stops[i] ?? 0);
    });
    this.spinSounds();
    if (this.reels.every((r) => r.started && !r.motion.moving)) this.finish();
  };

  private brake(motion: ReelMotion, i: number, stops: readonly number[]): void {
    const stop = stops[i] ?? 0;
    const hope = slotsHope(slotsLine(stops).slice(0, i));
    if (hope && hope.mult >= SUSPENSE.mult && !this.hurried) {
      this.suspense = true;
      this.nextBeat = this.elapsed + SUSPENSE.beatMs / 2;
      motion.stopAt(stop, SUSPENSE.lead, SUSPENSE.ms, true);
      return;
    }
    motion.stopAt(stop, STOP.lead, STOP.ms);
  }

  /** Pone los símbolos de un rodillo donde van según cuánto giró. */
  private drawReel({ motion, images }: Reel, i: number): void {
    const { stop, drop } = motion.view;
    const anim = motion.speed > BLUR_SPEED ? 'blur' : 'default';
    SLOT_ROWS.forEach((row, k) => {
      images[k]
        ?.setFrame(frameName(`sym_${slotsSymbol(i, stop + row)}`, anim, 0))
        .setY(SLOTS_LINE_Y + Math.round((row + drop) * PITCH));
    });
  }

  private onLanded(i: number, stop: number): void {
    sfx().play('reel_stop', { pitch: 1 + i * 0.07, vary: false });
    shake(this.scene, 1, 70);
    if (slotsSymbol(i, stop) !== SLOTS_WILD) return;
    const at = this.reelCenter(i);
    this.particles.burst('sparkle', at.x, at.y, 5, { tint: paletteInt('rare_mythic') });
  }

  /** El zumbido mientras giran; en el suspenso, el corazón y un "tic" por símbolo que pasa. */
  private spinSounds(): void {
    const fast = this.reels.some((r) => r.motion.speed > BLUR_SPEED);
    if (fast && this.elapsed >= this.nextSpinSound) {
      this.nextSpinSound = this.elapsed + SPIN_SOUND_MS;
      sfx().play('slots_spin', { volume: 0.55 });
    }
    const last = this.reels[this.reels.length - 1]?.motion;
    if (!this.suspense || !last?.moving) return;
    const tick = Math.floor(last.pos);
    if (last.speed <= BLUR_SPEED && tick !== this.lastTick) {
      sfx().play('wheel_tick', { pitch: 1.2, vary: false });
    }
    this.lastTick = tick;
    if (this.elapsed < this.nextBeat) return;
    this.nextBeat = this.elapsed + SUSPENSE.beatMs;
    sfx().play('heartbeat', { vary: false });
    for (let i = 0; i < this.reels.length - 1; i++) this.beat(i);
  }

  /** Centro de la línea en el rodillo `i`, en la pantalla. */
  private reelCenter(i: number): Pt {
    return { x: MACHINE.x + slotsReelX(i), y: MACHINE.y + SLOTS_LINE_Y };
  }

  /** El símbolo de la línea late. */
  private beat(i: number): void {
    const image = this.reels[i]?.images[LINE_ROW];
    if (!image || effectsReduced()) return;
    this.scene.tweens.killTweensOf(image);
    image.setScale(1);
    this.scene.tweens.add({ targets: image, scale: 1.2, duration: 110, yoyo: true });
  }

  // ---- El resultado --------------------------------------------------------------------------------

  private clearResult(): void {
    this.highlightRow(null);
    this.clearBanner();
    for (const { images, glow } of this.reels) {
      glow.setVisible(false);
      for (const image of images) {
        this.scene.tweens.killTweensOf(image);
        image.setScale(1).clearTint();
      }
    }
  }

  /** Todos quietos: cobrar y festejar (o no). */
  private finish(): void {
    const stops = this.spin?.stops ?? this.rest;
    this.rest = [...stops];
    this.spin = null;
    const result = this.session.core.claimSlots();
    this.setPhase('done');
    if (!result) return;
    const line = slotsLine(stops);
    const prize = slotsPrize(line);
    const wins = prize ? slotsMatches(line, prize) : [];
    this.reels.forEach((reel, i) => {
      reel.images.forEach((image, k) => {
        if (k !== LINE_ROW || !wins[i]) image.setTint(paletteInt('grey_2'));
      });
      if (wins[i]) this.markWin(reel, i);
    });
    if (!prize) {
      sfx().play('table_lose', { vary: false });
      this.say(t('casino.lose'), 'grey_2');
      this.setLights('idle');
      this.refresh();
      return;
    }
    this.highlightRow(SLOTS_PRIZES.indexOf(prize));
    this.say(prize.mult === 1 ? t('casino.betBack') : `×${prize.mult}`, 'gold_3');
    this.setLights(prize.mult > 1 ? 'win' : 'idle');
    this.showBanner(
      tKey(`slots.win.${prize.id}`),
      `+${this.session.money(result.payout)}`,
      prize.mult,
    );
    this.celebrate(prize.mult, {
      x: CENTER_X,
      y: MACHINE.y + SLOTS_LINE_Y,
      top: MACHINE.y + 10,
      sound: prize.jackpot ? 'slots_jackpot' : undefined,
    });
    if (prize.jackpot) {
      this.marquee?.setText(t('slots.jackpot'));
      this.spillCoins();
    }
    this.deps.onPaid(result, { x: CENTER_X, y: BELOW_Y + 12 }, prize.mult);
    this.refresh();
  }

  /** Un símbolo del premio: fondo dorado, destellos y saltitos. */
  private markWin({ glow, images }: Reel, i: number): void {
    const at = this.reelCenter(i);
    this.particles.burst('sparkle', at.x, at.y, 6, { tint: paletteInt('gold_4') });
    glow.setVisible(true);
    const image = images[LINE_ROW];
    if (!image) return;
    // Pudo quedar a mitad de un latido del suspenso.
    this.scene.tweens.killTweensOf(image);
    image.setScale(1);
    this.scene.tweens.add({
      targets: image,
      y: SLOTS_LINE_Y - 3,
      duration: 200,
      delay: i * 60,
      yoyo: true,
      repeat: effectsReduced() ? 1 : -1,
      ease: 'Quad.easeOut',
    });
  }

  /** Jackpot: la bandeja escupe monedas. */
  private spillCoins(): void {
    const x = MACHINE.x + SLOTS_MACHINE.w / 2;
    const y = MACHINE.y + SLOTS_MACHINE.h - 14;
    for (let i = 0; i < 10; i++) {
      this.after(i * 130, () => this.particles.burst('coin', x + this.rng.int(-30, 30), y, 4));
    }
  }

  protected settle(): void {
    const stops = this.spin?.stops ?? this.rest;
    this.rest = [...stops];
    const prize = slotsPrize(slotsLine(stops));
    const result = this.session.core.claimSlots();
    if (result && prize) this.deps.onPaid(result, { x: CENTER_X, y: 160 }, prize.mult);
  }

  // ---- Luces ---------------------------------------------------------------------------------------

  private setLights(lights: Lights): void {
    this.lights = lights;
    this.nextBulb = 0;
    if (lights === 'win') this.winUntil = this.scene.time.now + WIN_LIGHTS_MS;
  }

  /** Quieta, alternan despacio; girando, corren; ganando, titilan. Con Reducir efectos, casi fijas. */
  private runBulbs(): void {
    const { now } = this.scene.time;
    if (now < this.nextBulb) return;
    if (this.lights === 'win' && now > this.winUntil) this.lights = 'idle';
    const lights = effectsReduced() ? 'idle' : this.lights;
    this.nextBulb = now + (effectsReduced() ? BULB_REDUCED_MS : BULB_MS[lights]);
    this.bulbStep = (this.bulbStep + 1) % 4;
    this.bulbs.forEach((bulb, i) => {
      const chase = (i + 4 - this.bulbStep) % 4 < 2;
      const blink = (i + this.bulbStep) % 2 === 0;
      const on = lights === 'spin' ? chase : blink;
      bulb.setFrame(frameName('slots_bulb', on ? 'on' : 'off', 0));
    });
  }
}
