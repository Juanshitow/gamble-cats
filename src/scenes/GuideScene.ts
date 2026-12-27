/**
 * El tutorial del Crupier (docs/GDD.md §12b): aparece abajo, el fondo se oscurece y solo queda iluminado lo
 * que explica. Corre encima de todas las escenas.
 *
 * Qué lección toca lo dice core/tutorial.ts, mirando la partida; esta escena espera a que la pantalla
 * esté libre (guideLink.ts), la presenta y la da por vista al terminar. En los pasos donde tienes que
 * hacer algo, los clicks pasan solo por lo iluminado: haces la acción de verdad.
 */
import { Geom, Scene, Scenes } from 'phaser';
import { BACKGROUNDS } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import {
  GUIDE_FRAME,
  guideFrame,
  type GuideBody,
  type GuideFace,
} from '../../art/backgrounds/guideLayout';
import { sfx } from '../audio';
import { createRng, randomSeed, type Rng } from '../core/rng';
import { nextLesson, stepDone } from '../core/tutorial';
import type { Lesson, LessonPlace, LessonStep, StepEnd } from '../data/tutorial';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { effectsReduced } from '../fx/effects';
import { tKey } from '../i18n';
import { getSession, type Session } from '../session';
import { isDrawerOpen } from '../ui/drawer';
import { GuideBubble, type GuideSide } from '../ui/guideBubble';
import { Spotlight } from '../ui/spotlight';
import { findTarget, isStageFree, setGuideTalking, type Spot } from './guideLink';
import { listen, restartOnTextsChange } from './listen';

const DEPTH = { light: 10, catcher: 11, bubble: 20, cat: 30 } as const;
/** Dónde se para el Crupier: a cuánto del borde, y cuánto sube desde abajo al entrar. */
const CAT = { edge: 10, y: SCREEN.height - GUIDE_FRAME.h, enterDy: 170 } as const;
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
/** Se cambia de lado si lo que señala está abajo a la izquierda, donde se para él. */
const CROWDED = { x: 236, y: 180 } as const;
/** Lo que está de acá para arriba lo señala con la pata en alto. */
const HIGH_Y = 130;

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
  private current: Current | null = null;
  /** El paso que está en pantalla (`null` = el Crupier no está). */
  private shown: LessonStep | null = null;
  private body: GuideBody = 'talk';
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

    listen(this, this.session.core.events, 'state:replaced', () => this.scene.restart());
    restartOnTextsChange(this);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      setGuideTalking(false);
      this.bubble.removePoints();
    });
  }

  override update(time: number, delta: number): void {
    this.followLesson();
    if (!this.shown) return;
    const blips = this.bubble.update(delta);
    if (blips > 0) sfx().play('guide_talk', { volume: 0.8 });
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

    const before = this.side;
    if (spot) {
      const crowded = spot.x + spot.w / 2 < CROWDED.x && spot.y + spot.h / 2 > CROWDED.y;
      this.side = crowded ? 'right' : 'left';
    } else if (entering) {
      this.side = 'left';
    }
    this.body = this.bodyFor(step, spot);
    this.light.show(spot);

    const text = tKey(`guide.${cur.lesson.id}.${cur.step + 1}`);
    const place = step.boxOnTop ? 'top' : 'bottom';
    const moved = this.bubble.say(text, place, this.side, step.until === 'click');
    this.wasDone = false;
    removeSnapPoint('guide_ready');
    this.bubble.registerPoints();

    if (entering) this.guardUntil = this.time.now + GUARD_MS.enter;
    if (entering || before !== this.side) this.enter();
    else this.hop();
    if (entering || moved) this.popBubble();
  }

  /** Hacia dónde estira la pata, según dónde está lo que señala. */
  private bodyFor(step: LessonStep, spot: Spot | null): GuideBody {
    if (step.pose !== 'point') return step.pose;
    if (this.side === 'right') return 'left';
    return spot && spot.y + spot.h / 2 < HIGH_Y ? 'up' : 'right';
  }

  private catX(): number {
    return this.side === 'left' ? CAT.edge : SCREEN.width - CAT.edge - GUIDE_FRAME.w;
  }

  /** Sube desde el borde de abajo, con un rebote. */
  private enter(): void {
    this.tweens.killTweensOf(this.cat);
    this.cat.setPosition(this.catX(), CAT.y).setVisible(true);
    this.nextBlink = this.time.now + BLINK.every[0];
    if (effectsReduced()) return;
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
    if (effectsReduced() || this.tweens.isTweening(this.cat)) return;
    this.cat.setY(CAT.y);
    this.tweens.add({
      targets: this.cat,
      y: CAT.y + 5,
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
    this.tweens.killTweensOf([this.cat, this.bubble.root]);
    if (effectsReduced()) {
      this.cat.setVisible(false);
      return;
    }
    this.tweens.add({
      targets: this.cat,
      y: CAT.y + CAT.enterDy,
      duration: LEAVE_MS,
      ease: 'Quad.easeIn',
      onComplete: () => this.cat.setVisible(false),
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
    this.cat.setFrame(guideFrame(this.body, face));
    if (this.tweens.isTweening(this.cat)) return;
    const breath = this.bubble.done && Math.floor(time / BREATH_MS) % 2 === 1 ? 1 : 0;
    this.cat.setPosition(this.catX(), CAT.y + breath);
  }
}
