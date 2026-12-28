/**
 * Una parte contada de la historia (docs/GDD.md §12b): páginas ilustradas que se dan vuelta como cartas. Cada una avanza por
 * pasos: un click termina de escribir el texto y otro sigue; SALTAR la cierra. Se abre encima del juego, y las otras escenas
 * duermen: no avanza por detrás. La intro es IntroScene y el final, EndingScene.
 */
import { Scene, Scenes } from 'phaser';
import { ATLAS, GENERATED_DIR, INTRO_FRAME_SHEET, animKey } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { INTRO_FRAME } from '../../art/backgrounds/introLayout';
import { paletteInt } from '../../art/palette';
import { music, sfx } from '../audio';
import { cueAt } from '../audio/music';
import { createRng, randomSeed, type Rng } from '../core/rng';
import type { StoryPageId } from '../data/story';
import { registerSnapPoint, removeSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { effectsReduced } from '../fx/effects';
import { t, tKey } from '../i18n';
import { getSession } from '../session';
import { pixelText } from '../ui/pixel';
import { Typewriter } from '../ui/typewriter';
import type { StoryPage, StoryPageDef } from './intro/page';
import { forgetLayers, FrontCopy, loadLayers, Stage } from './intro/stage';

/** Las páginas, en orden: qué renglones muestra cada paso. */
type Pages = readonly {
  readonly id: StoryPageId;
  readonly steps: readonly (readonly number[])[];
}[];
/** Cómo se dibuja y se mueve cada una. */
type Defs<P extends Pages> = { readonly [Id in P[number]['id']]: StoryPageDef<Id> };

/** Media vuelta de carta: hasta quedar de canto, y lo mismo para abrirse. */
const FLIP_MS = 170;
/** Recién empezado un paso, un click no cuenta: si vienes clickeando rápido, no te lo saltas. */
const GUARD_MS = 350;
/** El final: el dibujo crece hasta tapar la pantalla y se esfuma sobre el juego, que ya está atrás. */
const GROW_MS = 700;
const DISSOLVE_MS = 1100;
const LINE_H = 15;
/** El narrador: el "mip" del Crupier, grave y bajito. */
const VOICE = { pitch: 0.62, volume: 0.35 } as const;

export abstract class StoryScene<P extends Pages = Pages> extends Scene {
  private rng!: Rng;
  /** La hoja: todo lo que se da vuelta junto. Su origen está en el medio, para angostarse hacia ahí. */
  private card!: Phaser.GameObjects.Container;
  private sheet!: Phaser.GameObjects.Container;
  private page: StoryPage | null = null;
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
  /** El botón SALTAR, copiado encima de la ilustración. */
  private skip!: FrontCopy;
  /** Dando vuelta la hoja: nada responde. */
  private turning = false;
  /** Las escenas que dormimos, para despertarlas al terminar. */
  private asleep: string[] = [];
  /** Se abrió desde la calle del menú, que espera atrás hasta que esta tenga sus dibujos. */
  private fromMenu = false;

  /** `story`: el nombre de esta parte, en sus textos y en los puntos para las capturas. */
  constructor(
    key: string,
    private readonly story: 'intro' | 'ending',
    private readonly pages: P,
    private readonly defs: Defs<P>,
  ) {
    super(key);
  }

  /** Se vio (o se saltó): anotarlo en la partida, que se guarda enseguida. */
  protected abstract onWatched(): void;

  /** Lo que se reemplaza en sus textos. */
  protected vars(): Record<string, string> {
    return {};
  }

  /** Todo lo suyo se carga recién aquí: solo hace falta la primera vez que se juega. */
  preload(): void {
    this.load.setPath(GENERATED_DIR);
    const { key, image } = INTRO_FRAME_SHEET;
    if (!this.textures.exists(key)) this.load.image(key, image);
  }

  create({ page = 1, fromMenu = false }: { page?: number; fromMenu?: boolean } = {}): void {
    this.rng = createRng(randomSeed());
    this.index = Math.min(this.pages.length, Math.max(1, page)) - 1;
    this.turning = false;
    this.fromMenu = fromMenu;
    this.asleep = this.game.scene
      .getScenes(true)
      .map((s) => s.scene.key)
      .filter((key) => key !== this.scene.key && !(fromMenu && key === 'Menu'));
    for (const key of this.asleep) this.scene.sleep(key);

    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, paletteInt('ink')).setOrigin(0, 0);
    this.card = this.add.container(SCREEN.width / 2, 0);
    this.add
      .zone(0, 0, SCREEN.width, SCREEN.height)
      .setOrigin(0, 0)
      .setInteractive()
      .on('pointerdown', () => this.onPress());
    this.addSkip();
    this.openPage();
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      removeSnapPoints(this.story);
      this.stage?.destroy();
      this.stage = null;
      this.skip.destroy();
      forgetLayers();
    });
  }

  override update(_time: number, delta: number): void {
    this.stage?.place();
    this.skip.place();
    if (!this.ready) return;
    const { now } = this.time;
    this.page?.update(now - this.openedAt, delta, this.step, now - this.stepAt);
    if (this.turning) return;
    if (!this.typing.done) {
      if (this.typing.advance(delta) > 0) sfx().play('guide_talk', VOICE);
      this.write(this.typing.visible);
    } else if (!this.next.visible && now - this.stepAt >= this.settle) {
      this.next.setVisible(true);
      registerSnapPoint(`${this.story}_ready`, SCREEN.width / 2, SCREEN.height - 20);
    }
  }

  // ---- La página --------------------------------------------------------------------------------

  private openPage(): void {
    const page = this.pages[this.index];
    if (!page) return;
    // Mientras miras una, se va bajando la que sigue.
    const following = this.pages[this.index + 1];
    if (following) void loadLayers(following.id);
    for (let step = 0; step < 4; step++) {
      const cue = cueAt(this.pages, this.index + 1, step);
      if (cue) void music().load(cue.track);
    }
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
    registerSnapPoint(this.story, SCREEN.width / 2, SCREEN.height - 20);
  }

  /** Un paso de la página: su texto, y desde cuándo corre lo que se mueve. */
  private openStep(step: number): void {
    const page = this.pages[this.index];
    if (!page) return;
    this.step = step;
    this.stepAt = this.time.now;
    music().setStory(cueAt(this.pages, this.index, step));
    this.next.setVisible(false);
    removeSnapPoint(`${this.story}_ready`);
    const { x, y, w, h } = INTRO_FRAME.caption;
    const lines = (page.steps[step] ?? []).map((n) =>
      tKey(`${this.story}.${page.id}.${n}`, this.vars()),
    );
    // Con dos renglones, el de arriba queda pegado al medallón: bajan un poquito.
    const top = y + Math.round((h - lines.length * LINE_H) / 2) + (lines.length > 1 ? 2 : 0);
    for (const old of this.caption) old.destroy();
    this.caption = lines.map((line, i) => {
      const text = pixelText(this, 0, top + i * LINE_H, line, 'cream');
      return text.setX(Math.round(x + (w - text.width) / 2)).setText('');
    });
    this.sheet.add(this.caption);
    this.typing = new Typewriter(lines.join('\n'));
  }

  /** La ilustración va sobre el canvas, en su lugar del marco. No arranca hasta que bajaron todas sus piezas. */
  private showPicture<Id extends P[number]['id']>(id: Id): void {
    const { cropTop, build } = this.defs[id];
    this.stage?.destroy();
    const frame = this.textures.get(INTRO_FRAME_SHEET.key).getSourceImage() as HTMLImageElement;
    const stage = new Stage<Id>(this, this.card, id, frame, cropTop);
    this.stage = stage;
    this.page = build(stage, this.rng);
    this.page.update(0, 0, 0, 0);
    this.ready = false;
    if (this.fromMenu) {
      stage.grow(1);
      stage.fade(0);
      this.skip.fade(0);
    }
    void loadLayers(id).then(() => {
      if (this.stage !== stage) return;
      this.openedAt = this.stepAt = this.time.now;
      this.ready = true;
      if (this.fromMenu) this.takeOver(stage);
    });
  }

  /** La calle del menú pasa a ser la primera página: el dibujo se achica hasta meterse en el marco. */
  private takeOver(stage: Stage): void {
    this.fromMenu = false;
    stage.fade(1);
    this.scene.stop('Menu');
    this.skip.refresh();
    this.tweens.addCounter({
      from: 1,
      to: 0,
      duration: effectsReduced() ? 0 : GROW_MS,
      ease: 'Cubic.easeInOut',
      onUpdate: (tween) => stage.grow(tween.getValue() ?? 0),
      onComplete: () => {
        stage.grow(0);
        this.skip.fade(1);
      },
    });
  }

  private write(text: string): void {
    const lines = text.split('\n');
    this.caption.forEach((line, i) => line.setText(lines[i] ?? ''));
  }

  /** Lo que dura el movimiento de este paso: la flechita sale recién cuando termina. */
  private get settle(): number {
    const page = this.pages[this.index];
    if (!page) return 0;
    const settle: readonly number[] = this.defs[page.id as P[number]['id']].settle;
    return settle[this.step] ?? 0;
  }

  private onPress(): void {
    if (!this.ready || this.turning || this.time.now - this.stepAt < GUARD_MS) return;
    if (!this.typing.done) {
      this.typing.finish();
      this.write(this.typing.text);
      return;
    }
    if (!this.next.visible) return;
    if (this.step + 1 < (this.pages[this.index]?.steps.length ?? 0)) {
      this.openStep(this.step + 1);
      return;
    }
    this.turning = true;
    this.next.setVisible(false);
    const last = this.index === this.pages.length - 1;
    this.time.delayedCall(this.page?.leave() ?? 0, () => (last ? this.dissolve() : this.turn()));
  }

  /** La vuelta de carta: se angosta hasta quedar de canto, ahí cambia de cara y se abre de nuevo. */
  private turn(): void {
    this.index++;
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

  private addSkip(): void {
    const label = pixelText(this, 4, 1, t('guide.skip'), 'grey_2');
    const w = Math.ceil(label.width) + 8;
    const ground = this.add
      .rectangle(0, 0, w, 14, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('night_3'))
      .setInteractive({ useHandCursor: true });
    const paint = (color: 'gold_3' | 'grey_2'): void => {
      label.setTint(paletteInt(color));
      this.skip.refresh();
    };
    ground.on('pointerover', () => paint('gold_3'));
    ground.on('pointerout', () => paint('grey_2'));
    ground.on('pointerdown', () => this.close());
    const x = SCREEN.width - 30 - w;
    this.add.container(x, 12, [ground, label]);
    registerSnapPoint(`${this.story}_skip`, x + w / 2, 19);
    this.skip = new FrontCopy(this, { x: x - 1, y: 11, w: w + 2, h: 16 });
  }

  /** SALTAR: directo al juego. */
  private close(): void {
    this.page = null;
    this.wakeGame();
    this.scene.stop();
  }

  /** La última página: el dibujo crece y se convierte en el casino. */
  private dissolve(): void {
    const { stage } = this;
    if (!stage) return this.close();
    this.skip.destroy();
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: effectsReduced() ? 0 : GROW_MS,
      ease: 'Cubic.easeInOut',
      onUpdate: (tween) => stage.grow(tween.getValue() ?? 1),
      onComplete: () => {
        stage.grow(1);
        // El dibujo ya tapa todo: atrás, el marco se va y el juego arranca.
        this.children.removeAll(true);
        this.wakeGame();
        this.tweens.addCounter({
          from: 1,
          to: 0,
          delay: 200,
          duration: DISSOLVE_MS,
          onUpdate: (tween) => stage.fade(tween.getValue() ?? 0),
          onComplete: () => this.scene.stop(),
        });
      },
    });
  }

  private wakeGame(): void {
    // En una partida nueva el casino todavía no existe.
    if (this.asleep.length === 0) this.scene.launch('Casino');
    for (const key of this.asleep) this.scene.wake(key);
    this.asleep = [];
    music().setStory(undefined);
    this.onWatched();
    getSession().save();
  }
}
