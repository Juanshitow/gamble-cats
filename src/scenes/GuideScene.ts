/**
 * El tutorial del Crupier (docs/GDD.md §12b): aparece abajo, el fondo se oscurece y solo queda iluminado lo
 * que explica. Corre encima de todas las escenas. En las escenas de la deuda también habla el Barón Zarpas, que entra
 * por la derecha.
 *
 * Qué lección toca lo dice core/tutorial.ts, mirando la partida; esta escena espera a que la pantalla
 * esté libre (guideLink.ts), la presenta y la da por vista al terminar. En los pasos donde tienes que
 * hacer algo, los clicks pasan solo por lo iluminado: haces la acción de verdad.
 */
import { Geom, Scene, Scenes } from 'phaser';
import { BACKGROUNDS } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { BARON_FRAME, baronFrame, type BaronBody } from '../../art/backgrounds/baronLayout';
import {
  GUIDE_FRAME,
  guideFrame,
  type GuideBody,
  type GuideFace,
} from '../../art/backgrounds/guideLayout';
import { music, sfx } from '../audio';
import { createRng, randomSeed, type Rng } from '../core/rng';
import { nextLesson, stepDone } from '../core/tutorial';
import type { Lesson, LessonPlace, LessonStep, StepEnd } from '../data/tutorial';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { effectsReduced, shake } from '../fx/effects';
import { t, tKey } from '../i18n';
import { getSession, type Session } from '../session';
import { isDrawerOpen } from '../ui/drawer';
import { GuideBubble, type GuideSide } from '../ui/guideBubble';
import { Spotlight } from '../ui/spotlight';
import { findTarget, isStageFree, setGuideTalking, type Spot } from './guideLink';
import { listen, restartOnTextsChange } from './listen';

const DEPTH = { light: 10, catcher: 11, bubble: 20, cat: 30 } as const;
/** Dónde se para el Crupier: a cuánto del borde, y cuánto sube desde abajo al entrar. */
const CAT = { edge: 10, y: SCREEN.height - GUIDE_FRAME.h, enterDy: 170 } as const;
/** El Barón: tan grande que se sale un poco por la derecha, de donde viene. */
const BARON = {
  x: SCREEN.width - BARON_FRAME.w + 12,
  y: SCREEN.height - BARON_FRAME.h,
  enterDx: BARON_FRAME.w,
} as const;
/** Cómo se mueve mientras habla: se sacude de risa o tiembla (px y cada cuántos ms). */
const ACTING: Partial<Record<BaronBody, { dx: number; dy: number; ms: number }>> = {
  laugh: { dx: 0, dy: 3, ms: 90 },
  angry: { dx: 1, dy: 0, ms: 45 },
  nervous: { dx: 1, dy: 0, ms: 80 },
};
/** La voz: el mismo "mip", más grave. */
const VOICE = { crupier: 1, baron: 0.5 } as const;
const ENTER_MS = 320;
const LEAVE_MS = 200;
/**
 * Recién llegado (o recién terminado de escribir) un click no avanza: si venías clickeando rápido a
 * Mamá, te saltarías lo que dice sin haberlo visto.
 */
const GUARD_MS = { enter: 600, read: 250 } as const;
/** Entre una lección y la siguiente se va un momento, aunque ya le toque: deja jugar. */
const REST_MS = 1500;
const BREATH_MS = 1100;
const BLINK = { every: [2200, 5000], ms: 130 } as const;
/** Se cambia de lado si lo que señala llega hasta abajo a la izquierda, donde se para él. */
const CROWDED = { x: 236, y: 218 } as const;
/** Lo que está de acá para arriba lo señala con la pata en alto. */
const HIGH_Y = 130;

type Actor = keyof typeof VOICE;
type CrupierStep = Exclude<LessonStep, { who: 'baron' }>;

interface Current {
  lesson: Lesson;
  step: number;
}

export class GuideScene extends Scene {
  private session!: Session;
  private rng!: Rng;
  private light!: Spotlight;
  private catcher!: Phaser.GameObjects.Zone;
  private bubble!: GuideBubble;
  private cat!: Phaser.GameObjects.Image;
  private baron!: Phaser.GameObjects.Image;
  /** Quién habla. */
  private actor: Actor = 'crupier';
  private current: Current | null = null;
  /** El paso que está en pantalla (`null` = el Crupier no está). */
  private shown: LessonStep | null = null;
  /** El cuadro de quien habla, según la cara. */
  private frameOf: (face: GuideFace) => string = (face) => guideFrame('talk', face);
  private side: GuideSide = 'left';
  /** Hasta cuándo descansa entre lecciones. */
  private restUntil = 0;
  /** Hasta cuándo no cuentan los clicks. */
  private guardUntil = 0;
  private nextBlink = 0;
  private blinkUntil = 0;

  constructor() {
    super('Guide');
  }

  create(): void {
    this.session = getSession();
    this.rng = createRng(randomSeed());
    this.current = null;
    this.shown = null;
    this.side = 'left';
    this.actor = 'crupier';
    this.restUntil = 0;
    setGuideTalking(false);

    this.light = new Spotlight(this, DEPTH.light);
    // Atrapa los clicks de toda la pantalla, menos en lo iluminado cuando hay que hacer algo ahí.
    this.catcher = this.add
      .zone(0, 0, SCREEN.width, SCREEN.height)
      .setOrigin(0, 0)
      .setDepth(DEPTH.catcher)
      .setInteractive(
        new Geom.Rectangle(0, 0, SCREEN.width, SCREEN.height),
        (_: unknown, x: number, y: number) => !this.isOpenAt(x, y),
      );
    this.catcher.on('pointerdown', () => this.onPress());
    this.catcher.disableInteractive();
    this.bubble = new GuideBubble(this, DEPTH.bubble, () => this.skip());
    this.bubble.root.setVisible(false);
    this.cat = this.add
      .image(CAT.edge, CAT.y, BACKGROUNDS.crupierGuide.key, guideFrame('talk', 'rest'))
      .setOrigin(0, 0)
      .setDepth(DEPTH.cat)
      .setVisible(false);
    this.baron = this.add
      .image(BARON.x, BARON.y, BACKGROUNDS.baron.key, baronFrame('calm', 'rest'))
      .setOrigin(0, 0)
      .setDepth(DEPTH.cat)
      .setVisible(false);

    listen(this, this.session.core.events, 'state:replaced', () => this.scene.restart());
    restartOnTextsChange(this);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      setGuideTalking(false);
      music().setGuest(null);
      this.bubble.removePoints();
    });
  }

  override update(time: number, delta: number): void {
    this.followLesson();
    if (!this.shown) return;
    const blips = this.bubble.update(delta);
    if (blips > 0) sfx().play('guide_talk', { volume: 0.8, pitch: VOICE[this.actor] });
    if (this.bubble.done && !this.wasDone) this.onSpoken();
    this.wasDone = this.bubble.done;
    this.animateCat(time);
  }

  private wasDone = true;

  // ---- Qué lección va ---------------------------------------------------------------------------

  /** Dónde está el jugador. En medio del renacer, en ningún lado. */
  private place(): LessonPlace | null {
    if (this.scene.isActive('Rebirth')) return null;
    return this.scene.isActive('Vip') ? 'tree' : 'stage';
  }

  /** Elige la lección, avanza los pasos que el jugador ya hizo y muestra (o guarda) al Crupier. */
  private followLesson(): void {
    const { core } = this.session;
    const place = this.place();
    // Hasta que aparece, la lección se vuelve a elegir: puede haber dejado de hacer falta.
    const started = this.shown !== null || (this.current?.step ?? 0) > 0;
    if (!started || this.current?.lesson.place !== place) this.current = null;
    if (!this.current && place && this.time.now >= this.restUntil) {
      const lesson = nextLesson(core.state, place);
      if (lesson) this.current = { lesson, step: 0 };
    }
    const cur = this.current;
    if (!cur) return this.leave();

    let step = cur.lesson.steps[cur.step];
    while (step && this.isDone(step.until)) {
      cur.step++;
      step = cur.lesson.steps[cur.step];
    }
    if (!step) return this.finish(cur.lesson);

    const spot = step.focus ? findTarget(step.focus) : null;
    if (step.focus && !spot) {
      // Cerró la Tienda a mitad de la explicación: otra vez desde "ábrela".
      if (cur.lesson.steps[0]?.until === 'shopOpen' && !isDrawerOpen('shop')) cur.step = 0;
      return this.leave();
    }
    // Recién con todo a la vista pide turno: mientras lo espera, UIScene retiene los otros carteles.
    if (place === 'stage' && !isStageFree(cur.lesson)) return this.leave();
    if (this.shown !== step) this.present(cur, step, spot);
    else if (spot) this.light.follow(spot);
  }

  private isDone(until: StepEnd): boolean {
    if (until === 'shopOpen') return isDrawerOpen('shop');
    return stepDone(this.session.core.state, until);
  }

  private finish(lesson: Lesson): void {
    this.session.core.finishLesson(lesson.id);
    this.session.save();
    this.current = null;
    music().setGuest(null);
    this.leave();
    // Tras el primer huevo no hace falta: la pausa es lo que tarda en caer.
    if (lesson.id !== 'mom') this.restUntil = this.time.now + REST_MS;
  }

  /** SALTAR: da por vista la lección que está explicando. Las siguientes llegan igual. */
  private skip(): void {
    if (!this.current || !this.shown) return;
    sfx().play('click_pop', { pitch: 1.6, volume: 0.5, vary: false });
    this.finish(this.current.lesson);
  }

  // ---- Clicks -----------------------------------------------------------------------------------

  /** ¿El click pasa de largo hacia el juego? Solo en lo iluminado, y solo si ahí hay algo que hacer. */
  private isOpenAt(x: number, y: number): boolean {
    return this.shown !== null && this.shown.until !== 'click' && this.light.contains(x, y);
  }

  private onPress(): void {
    if (!this.shown || !this.current || this.time.now < this.guardUntil) return;
    if (!this.bubble.done) {
      this.bubble.finish();
      return;
    }
    if (this.shown.until === 'click') {
      sfx().play('click_pop', { pitch: 1.4, volume: 0.5, vary: false });
      this.current.step++;
      return;
    }
    // Clickeó afuera: el foco late y él da un saltito ("es acá").
    this.light.pulse();
    this.hop();
  }

  /** Terminó de escribir: un ratito para leer antes de que un click pase al siguiente. */
  private onSpoken(): void {
    this.guardUntil = Math.max(this.guardUntil, this.time.now + GUARD_MS.read);
    registerSnapPoint('guide_ready', SCREEN.width / 2, SCREEN.height / 2);
  }

  // ---- Presentación -------------------------------------------------------------------------------

  private present(cur: Current, step: LessonStep, spot: Spot | null): void {
    const entering = this.shown === null;
    this.shown = step;
    setGuideTalking(true);
    this.catcher.setInteractive();

    const before = { side: this.side, actor: this.actor };
    this.actor = step.who ?? 'crupier';
    // El Barón trae su propia música, y se la lleva cuando se va.
    music().setGuest(this.actor === 'baron' ? 'baron' : null);
    const changed = !entering && before.actor !== this.actor;
    if (step.who === 'baron') {
      this.side = 'right';
      this.frameOf = (face) => baronFrame(step.pose, face);
    } else {
      if (spot) {
        const crowded = spot.x + spot.w / 2 < CROWDED.x && spot.y + spot.h > CROWDED.y;
        this.side = crowded ? 'right' : 'left';
      } else if (entering || changed) {
        this.side = 'left';
      }
      const body = this.bodyFor(step, spot);
      this.frameOf = (face) => guideFrame(body, face);
    }
    this.light.show(spot);

    const text = tKey(`guide.${cur.lesson.id}.${cur.step + 1}`);
    const place = step.boxOnTop ? 'top' : 'bottom';
    const name = this.actor === 'baron' ? t('guide.baron') : t('guide.name');
    const moved = this.bubble.say(name, text, place, this.side, step.until === 'click');
    this.wasDone = false;
    removeSnapPoint('guide_ready');
    this.bubble.registerPoints();

    // El otro se va mientras este entra.
    if (changed) this.exit(before.actor);
    if (entering || changed) this.guardUntil = this.time.now + GUARD_MS.enter;
    if (entering || changed || before.side !== this.side) this.enter();
    else this.hop();
    if (entering || moved) this.popBubble();
  }

  /** Hacia dónde estira la pata, según dónde está lo que señala. */
  private bodyFor(step: CrupierStep, spot: Spot | null): GuideBody {
    if (step.pose !== 'point') return step.pose;
    if (this.side === 'right') return 'left';
    return spot && spot.y + spot.h / 2 < HIGH_Y ? 'up' : 'right';
  }

  private get speaker(): Phaser.GameObjects.Image {
    return this.actor === 'baron' ? this.baron : this.cat;
  }

  /** Dónde se para quien habla. */
  private home(): { x: number; y: number } {
    if (this.actor === 'baron') return BARON;
    const x = this.side === 'left' ? CAT.edge : SCREEN.width - CAT.edge - GUIDE_FRAME.w;
    return { x, y: CAT.y };
  }

  /** El Crupier sube desde el borde de abajo, con un rebote; el Barón entra por la derecha y todo tiembla. */
  private enter(): void {
    const { x, y } = this.home();
    this.tweens.killTweensOf(this.speaker);
    this.speaker.setPosition(x, y).setVisible(true).setFrame(this.frameOf('rest'));
    this.nextBlink = this.time.now + BLINK.every[0];
    if (this.actor === 'baron') sfx().play('baron_enter', { vary: false });
    if (effectsReduced()) return;
    if (this.actor === 'baron') {
      this.baron.setX(BARON.x + BARON.enterDx);
      this.tweens.add({
        targets: this.baron,
        x: BARON.x,
        duration: ENTER_MS,
        ease: 'Cubic.easeOut',
        onComplete: () => shake(this, 2, 160),
      });
      return;
    }
    sfx().play('chip_appear', { pitch: 1.2, volume: 0.5, vary: false });
    this.cat.setY(CAT.y + CAT.enterDy);
    this.tweens.add({ targets: this.cat, y: CAT.y, duration: ENTER_MS, ease: 'Back.easeOut(1.1)' });
  }

  private popBubble(): void {
    const { root } = this.bubble;
    this.tweens.killTweensOf(root);
    root.setVisible(true).setY(0).setAlpha(1);
    if (effectsReduced()) return;
    root.setY(this.shown?.boxOnTop ? -12 : 12).setAlpha(0);
    this.tweens.add({
      targets: root,
      y: 0,
      alpha: 1,
      duration: ENTER_MS / 2,
      ease: 'Cubic.easeOut',
    });
  }

  private hop(): void {
    const { speaker } = this;
    const { x, y } = this.home();
    if (effectsReduced() || this.tweens.isTweening(speaker)) return;
    speaker.setPosition(x, y);
    this.tweens.add({
      targets: speaker,
      y: y + 5,
      duration: 80,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private leave(): void {
    if (!this.shown) return;
    this.shown = null;
    setGuideTalking(false);
    this.catcher.disableInteractive();
    this.light.hide();
    this.bubble.removePoints();
    this.bubble.root.setVisible(false);
    this.tweens.killTweensOf(this.bubble.root);
    this.exit(this.actor);
  }

  /** Se va por donde vino. */
  private exit(actor: Actor): void {
    const who = actor === 'baron' ? this.baron : this.cat;
    this.tweens.killTweensOf(who);
    if (effectsReduced()) {
      who.setVisible(false);
      return;
    }
    this.tweens.add({
      targets: who,
      ...(actor === 'baron' ? { x: BARON.x + BARON.enterDx } : { y: CAT.y + CAT.enterDy }),
      duration: LEAVE_MS,
      ease: 'Quad.easeIn',
      onComplete: () => who.setVisible(false),
    });
  }

  /** La boca sigue al texto; callado, respira y parpadea. */
  private animateCat(time: number): void {
    const { mouth } = this.bubble;
    let face: GuideFace = mouth;
    if (mouth === 'rest') {
      if (time >= this.nextBlink) {
        this.blinkUntil = time + BLINK.ms;
        this.nextBlink = time + this.rng.int(BLINK.every[0], BLINK.every[1]);
      }
      if (time < this.blinkUntil) face = 'blink';
    }
    const { speaker } = this;
    speaker.setFrame(this.frameOf(face));
    if (this.tweens.isTweening(speaker)) return;
    const { x, y } = this.home();
    const acting = this.acting(time);
    const breath = this.bubble.done && Math.floor(time / BREATH_MS) % 2 === 1 ? 1 : 0;
    speaker.setPosition(x + acting.x, y + acting.y + breath);
  }

  /** Mientras habla, el Barón se sacude de risa o tiembla de rabia. */
  private acting(time: number): { x: number; y: number } {
    const step = this.shown;
    const move = step?.who === 'baron' ? ACTING[step.pose] : undefined;
    if (!move || this.bubble.done || effectsReduced()) return { x: 0, y: 0 };
    const on = Math.floor(time / move.ms) % 2;
    return { x: move.dx * on, y: move.dy * on };
  }
}
