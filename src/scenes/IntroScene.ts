/**
 * La intro (docs/GDD.md §12b): páginas ilustradas que se dan vuelta como cartas. Cada una avanza por pasos: un click
 * termina de escribir el texto y otro sigue; SALTAR la cierra. En una partida nueva sale sola, antes del casino; desde Ajustes se abre
 * encima, y las otras escenas duermen: el juego no avanza por detrás.
 */
import { Scene, Scenes } from 'phaser';
import { ATLAS, GENERATED_DIR, INTRO_FRAME_SHEET, animKey } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { INTRO_FRAME } from '../../art/backgrounds/introLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { createRng, randomSeed, type Rng } from '../core/rng';
import { INTRO_PAGES, type IntroPageId } from '../data/intro';
import { registerSnapPoint, removeSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { effectsReduced } from '../fx/effects';
import { t, tKey } from '../i18n';
import { getSession } from '../session';
import { pixelText } from '../ui/pixel';
import { Typewriter } from '../ui/typewriter';
import { blackjack } from './intro/blackjack';
import type { IntroPage, IntroPageDef } from './intro/page';
import { forgetLayers, loadLayers, Stage, type Rect } from './intro/stage';
import { street } from './intro/street';

const PAGES: { readonly [Id in IntroPageId]: IntroPageDef<Id> } = { street, blackjack };

/** Media vuelta de carta: hasta quedar de canto, y lo mismo para abrirse. */
const FLIP_MS = 170;
/** Recién empezado un paso, un click no cuenta: si vienes clickeando rápido, no te lo saltas. */
const GUARD_MS = 350;
const LINE_H = 15;
/** El narrador: el "mip" del Crupier, grave y bajito. */
const VOICE = { pitch: 0.62, volume: 0.35 } as const;

export class IntroScene extends Scene {
  private rng!: Rng;
  /** La hoja: todo lo que se da vuelta junto. Su origen está en el medio, para angostarse hacia ahí. */
  private card!: Phaser.GameObjects.Container;
  private sheet!: Phaser.GameObjects.Container;
  private page: IntroPage | null = null;
  private stage: Stage | null = null;
  /** Sus dibujos ya están: puede empezar a moverse y a escribirse. */
  private ready = false;
  private index = 0;
  private openedAt = 0;
  private step = 0;
  private stepAt = 0;
  private typing = new Typewriter('');
  /** Un texto por renglón: así cada uno queda centrado y no se mueve al escribirse. */
  private caption: Phaser.GameObjects.BitmapText[] = [];
  private next!: Phaser.GameObjects.Sprite;
  /** Dónde está el botón SALTAR: la ilustración le deja un hueco. */
  private skip: Rect = { x: 0, y: 0, w: 0, h: 0 };
  /** Dando vuelta la hoja: nada responde. */
  private turning = false;
  /** Las escenas que dormimos, para despertarlas al terminar. */
  private asleep: string[] = [];

  constructor() {
    super('Intro');
  }

  /** Todo lo suyo se carga recién aquí: solo hace falta la primera vez que se juega. */
  preload(): void {
    this.load.setPath(GENERATED_DIR);
    const { key, image } = INTRO_FRAME_SHEET;
    if (!this.textures.exists(key)) this.load.image(key, image);
  }

  create(): void {
    this.rng = createRng(randomSeed());
    this.index = 0;
    this.turning = false;
    this.asleep = this.game.scene
      .getScenes(true)
      .map((s) => s.scene.key)
      .filter((key) => key !== 'Intro');
    for (const key of this.asleep) this.scene.sleep(key);

    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, paletteInt('ink')).setOrigin(0, 0);
    this.card = this.add.container(SCREEN.width / 2, 0);
    this.add
      .zone(0, 0, SCREEN.width, SCREEN.height)
      .setOrigin(0, 0)
      .setInteractive()
      .on('pointerdown', () => this.onPress());
    this.skip = this.addSkip();
    this.openPage();
    // Mientras miras la primera, se van bajando las que siguen.
    for (const { id } of INTRO_PAGES) void loadLayers(id);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      removeSnapPoints('intro');
      this.stage?.destroy();
      this.stage = null;
      forgetLayers();
    });
  }

  override update(_time: number, delta: number): void {
    this.stage?.place();
    if (!this.ready) return;
    const { now } = this.time;
    this.page?.update(now - this.openedAt, delta, this.step, now - this.stepAt);
    if (this.turning) return;
    if (!this.typing.done) {
      if (this.typing.advance(delta) > 0) sfx().play('guide_talk', VOICE);
      this.write(this.typing.visible);
    } else if (!this.next.visible && now - this.stepAt >= this.settle) {
      this.next.setVisible(true);
      registerSnapPoint('intro_ready', SCREEN.width / 2, SCREEN.height - 20);
    }
  }

  // ---- La página --------------------------------------------------------------------------------

  private openPage(): void {
    const page = INTRO_PAGES[this.index];
    if (!page) return this.close();
    this.card.removeAll(true);
    this.caption = [];
    // Adentro de la hoja se dibuja en coordenadas de pantalla; ella corre todo para girar por el medio.
    this.sheet = this.add.container(-SCREEN.width / 2, 0);
    this.card.add(this.sheet);
    const { x, y, w, h } = INTRO_FRAME.caption;
    this.next = this.add.sprite(x + w - 14, y + h - 10, ATLAS.key);
    this.next.play(animKey('ui_guide_next', 'default'));
    this.sheet.add([this.add.image(0, 0, INTRO_FRAME_SHEET.key).setOrigin(0, 0), this.next]);
    this.showPicture(page.id);
    this.openStep(0);
    registerSnapPoint('intro', SCREEN.width / 2, SCREEN.height - 20);
  }

  /** Un paso de la página: su texto, y desde cuándo corre lo que se mueve. */
  private openStep(step: number): void {
    const page = INTRO_PAGES[this.index];
    if (!page) return;
    this.step = step;
    this.stepAt = this.time.now;
    this.next.setVisible(false);
    removeSnapPoint('intro_ready');
    const { x, y, w, h } = INTRO_FRAME.caption;
    const lines = (page.steps[step] ?? []).map((n) => tKey(`intro.${page.id}.${n}`));
    const top = y + Math.round((h - lines.length * LINE_H) / 2);
    for (const old of this.caption) old.destroy();
    this.caption = lines.map((line, i) => {
      const text = pixelText(this, 0, top + i * LINE_H, line, 'cream');
      return text.setX(Math.round(x + (w - text.width) / 2)).setText('');
    });
    this.sheet.add(this.caption);
    this.typing = new Typewriter(lines.join('\n'));
  }

  /** La ilustración va sobre el canvas, en su lugar del marco. No arranca hasta que bajaron todas sus piezas. */
  private showPicture<Id extends IntroPageId>(id: Id): void {
    const { cropTop, build } = PAGES[id];
    this.stage?.destroy();
    const stage = new Stage<Id>(this, this.card, id, this.skip, cropTop);
    this.stage = stage;
    this.page = build(stage, this.rng);
    this.page.update(0, 0, 0, 0);
    this.ready = false;
    void loadLayers(id).then(() => {
      if (this.stage !== stage) return;
      this.openedAt = this.stepAt = this.time.now;
      this.ready = true;
    });
  }

  private write(text: string): void {
    const lines = text.split('\n');
    this.caption.forEach((line, i) => line.setText(lines[i] ?? ''));
  }

  /** Lo que dura el movimiento de este paso: la flechita sale recién cuando termina. */
  private get settle(): number {
    const page = INTRO_PAGES[this.index];
    return (page && PAGES[page.id].settle[this.step]) ?? 0;
  }

  private onPress(): void {
    if (!this.ready || this.turning || this.time.now - this.stepAt < GUARD_MS) return;
    if (!this.typing.done) {
      this.typing.finish();
      this.write(this.typing.text);
      return;
    }
    if (!this.next.visible) return;
    if (this.step + 1 < (INTRO_PAGES[this.index]?.steps.length ?? 0)) {
      this.openStep(this.step + 1);
      return;
    }
    this.turning = true;
    this.next.setVisible(false);
    this.time.delayedCall(this.page?.leave() ?? 0, () => this.turn());
  }

  /** La vuelta de carta: se angosta hasta quedar de canto, ahí cambia de cara y se abre de nuevo. */
  private turn(): void {
    this.index++;
    const last = this.index >= INTRO_PAGES.length;
    sfx().play('card_flip', { pitch: 0.7, vary: false });
    if (effectsReduced()) {
      this.turning = false;
      this.openPage();
      return;
    }
    this.tweens.add({
      targets: this.card,
      scaleX: 0,
      duration: FLIP_MS,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.openPage();
        if (last) return;
        this.tweens.add({
          targets: this.card,
          scaleX: 1,
          duration: FLIP_MS,
          ease: 'Quad.easeOut',
          onComplete: () => (this.turning = false),
        });
      },
    });
  }

  // ---- Salir -------------------------------------------------------------------------------------

  private addSkip(): { x: number; y: number; w: number; h: number } {
    const label = pixelText(this, 4, 1, t('guide.skip'), 'grey_2');
    const w = Math.ceil(label.width) + 8;
    const ground = this.add
      .rectangle(0, 0, w, 14, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('night_3'))
      .setInteractive({ useHandCursor: true });
    ground.on('pointerover', () => label.setTint(paletteInt('gold_3')));
    ground.on('pointerout', () => label.setTint(paletteInt('grey_2')));
    ground.on('pointerdown', () => this.close());
    const x = SCREEN.width - 30 - w;
    this.add.container(x, 12, [ground, label]);
    registerSnapPoint('intro_skip', x + w / 2, 19);
    return { x: x - 1, y: 11, w: w + 2, h: 16 };
  }

  private close(): void {
    this.page = null;
    const session = getSession();
    session.core.finishIntro();
    session.save();
    if (this.asleep.length === 0) {
      this.scene.start('Casino');
      return;
    }
    for (const key of this.asleep) this.scene.wake(key);
    this.asleep = [];
    this.scene.stop();
  }
}
