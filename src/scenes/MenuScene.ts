/**
 * El menú principal (docs/GDD.md §10): la fachada del casino de noche, la misma calle donde empieza la intro. Jugar es empujar su
 * puerta. Una partida nueva sigue directo en la intro, y una empezada entra al casino. Cuando ya se vio el final, es de mañana y
 * la puerta quedó abierta.
 *
 * La ilustración es HTML y tapa el canvas (ver intro/stage.ts): los botones se dibujan en el juego, como siempre, y FrontCopy los
 * copia encima en cada cuadro.
 */
import { Scene, Scenes } from 'phaser';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import { music, sfx } from '../audio';
import { catdexProgress } from '../core/catdex';
import { createRng, randomSeed } from '../core/rng';
import { LANGS } from '../core/state';
import { NOTES } from '../data/debt';
import type { MusicCue } from '../data/music';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { effectsReduced } from '../fx/effects';
import { getLang, onTextsChange, t } from '../i18n';
import { getSession, type Session } from '../session';
import { makeButton, panelButton, textButton } from '../ui/button';
import { closeDrawers } from '../ui/drawer';
import { endLoading } from '../ui/loadingScreen';
import { panel, pixelText } from '../ui/pixel';
import { takeSaveNotice } from '../ui/saveDialogs';
import { SettingsDrawer } from '../ui/settingsDrawer';
import { morningFacade, nightFacade, type Facade, type Pose } from './intro/facade';
import { easeInOut, easeOut, progress } from './intro/page';
import { forgetLayers, FrontCopy, loadLayers, Stage, WHOLE, type Seen } from './intro/stage';
import { listen } from './listen';

const DEPTH = { drawer: 10, dialog: 20 } as const;
/** El botón grande, sobre la alfombra; se estira si su segundo renglón es largo. */
const MAIN = { y: 291, h: 43, minW: 150, pad: 14, labelY: 3, infoY: 27 } as const;
const ROW = { y: 338, w: 96, h: 18, gap: 8 } as const;
const LANG = { w: 50, h: 18, y: 7, right: 8 } as const;
/** Lo que dura "¡Copia cargada!" antes de volver a decir cómo va la partida. */
const NOTICE_MS = 3200;

/** Volver desde el casino: la calle aparece encima de a poco. */
const ARRIVE_MS = 450;
const UI_FADE_MS = 180;
/** Entrar de noche (ms desde el click): llegan las patitas, se abre la puerta y la cámara cruza. */
const PAWS_MS = 380;
const PUSH = { at: 330, ms: 750 } as const;
const WALK = { at: 480, ms: 1500, zoom: 2.4 } as const;
/** Recién ahí aparece el casino, mientras la cámara sigue entrando. */
const NIGHT_LEAVE_MS = 1350;
/** De mañana ya está abierta: es solo caminar. */
const MORNING_WALK_AT = 60;
const MORNING_LEAVE_MS = 900;
const DISSOLVE_MS = 520;
/** El mismo click que empieza a entrar no cuenta como apuro. */
const HURRY_AFTER_MS = 200;

/** Qué dibujo toca: el de noche, o el de la mañana si ya se vio el final. */
export function menuPicture(): 'street' | 'dawn' {
  return getSession().core.state.endingSeen ? 'dawn' : 'street';
}

type Phase = 'arriving' | 'idle' | 'entering' | 'gone';

export class MenuScene extends Scene {
  private session!: Session;
  private phase: Phase = 'arriving';
  /** Al cambiar el idioma se rehacen los botones, pero la calle sigue como estaba. */
  private rebuilding = false;
  private picture: 'street' | 'dawn' = 'street';
  private stage: Stage | null = null;
  private facade: Facade | null = null;
  private front: FrontCopy | null = null;
  private settings!: SettingsDrawer;
  private buttons: Phaser.GameObjects.Container[] = [];
  private clock = 0;
  private enteredAt = 0;
  /** Las escenas del juego, en pausa hasta que la calle las tape. */
  private behind: string[] = [];

  constructor() {
    super('Menu');
  }

  create(): void {
    this.session = getSession();
    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, paletteInt('ink')).setOrigin(0, 0);
    // Con los dibujos encima, el juego de atrás no tiene que recibir clicks.
    this.add.zone(0, 0, SCREEN.width, SCREEN.height).setOrigin(0, 0).setInteractive();
    if (this.rebuilding && this.picture !== menuPicture()) this.dropPicture();
    this.rebuilding = false;
    this.buildButtons();
    if (!this.stage) this.openPicture();
    else if (this.phase === 'idle') this.registerPoints();

    this.input.on('pointerdown', () => {
      if (this.phase === 'entering' && this.clock - this.enteredAt > HURRY_AFTER_MS)
        this.openCasino();
    });
    const offTexts = onTextsChange(() => this.rebuild());
    listen(this, this.session.core.events, 'state:replaced', () => this.onReplaced());
    // Mirando la intro desde Ajustes: la calle espera escondida.
    const hide = (): void => this.reveal(0);
    const show = (): void => this.fadeIn(ARRIVE_MS);
    this.events.on(Scenes.Events.SLEEP, hide);
    this.events.on(Scenes.Events.WAKE, show);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      offTexts();
      this.events.off(Scenes.Events.SLEEP, hide);
      this.events.off(Scenes.Events.WAKE, show);
      removeSnapPoints('menu');
      if (!this.rebuilding) this.dropPicture();
    });
  }

  override update(_time: number, delta: number): void {
    this.clock += delta;
    this.stage?.place();
    this.front?.place();
    if (this.phase === 'arriving') return;
    const since = this.phase === 'idle' ? -1 : this.clock - this.enteredAt;
    this.facade?.update(this.clock, delta, this.poseAt(since));
    if (this.phase !== 'gone') music().setStory(this.cue(since));
    if (this.phase === 'entering' && since >= this.leaveMs) this.openCasino();
  }

  // ---- La calle ---------------------------------------------------------------------------------

  private openPicture(): void {
    this.phase = 'arriving';
    this.clock = 0;
    this.picture = menuPicture();
    this.behind = this.game.scene
      .getScenes(true)
      .map((s) => s.scene.key)
      .filter((key) => key !== this.scene.key);
    for (const key of this.behind) this.scene.pause(key);

    const flat = { scaleX: 1 };
    const rng = createRng(randomSeed());
    if (this.picture === 'dawn') {
      const stage = new Stage<'dawn'>(this, flat, 'dawn', null);
      this.facade = morningFacade(stage, rng);
      this.stage = stage;
    } else {
      const stage = new Stage<'street'>(this, flat, 'street', null);
      this.facade = nightFacade(stage, rng);
      this.stage = stage;
    }
    this.facade.update(0, 0, this.poseAt(-1));
    this.front = new FrontCopy(this, WHOLE, () => this.seen());
    this.reveal(0);
    const { stage } = this;
    void loadLayers(this.picture).then(() => {
      if (this.stage === stage) this.arrive();
    });
  }

  /** Ya están los dibujos: se va la pantalla de carga, o la calle tapa al casino. */
  private arrive(): void {
    this.phase = 'idle';
    this.registerPoints();
    if (this.behind.length === 0) this.reveal(1);
    else this.fadeIn(ARRIVE_MS);
    endLoading();
  }

  private fadeIn(ms: number): void {
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      onUpdate: (tween) => this.reveal(tween.getValue() ?? 1),
      onComplete: () => {
        this.reveal(1);
        // El casino ya no se ve: se cierra. Al volver se arma otra vez con la partida, como al recargar.
        for (const key of this.behind) this.scene.stop(key);
        this.behind = [];
      },
    });
  }

  private reveal(opacity: number): void {
    this.stage?.fade(opacity);
    this.front?.fade(opacity);
  }

  private dropPicture(): void {
    this.stage?.destroy();
    this.front?.destroy();
    this.stage = this.front = this.facade = null;
  }

  private poseAt(since: number): Pose {
    const calm = effectsReduced();
    const walkAt = this.picture === 'dawn' ? MORNING_WALK_AT : WALK.at;
    const walk = calm ? 0 : easeInOut(progress(since, walkAt, WALK.ms));
    return {
      paws: since < 0 ? 0 : easeOut(progress(since, 0, PAWS_MS)),
      open: since < 0 ? 0 : easeOut(progress(since, PUSH.at, PUSH.ms)),
      zoom: 1 + (WALK.zoom - 1) * walk,
    };
  }

  /** De noche se oye el salón desde la calle, y se destapa cuando se abre la puerta. */
  private cue(since: number): MusicCue {
    if (this.picture === 'dawn') return { track: 'dawn' };
    return { track: 'lounge', muffled: since < PUSH.at };
  }

  private get leaveMs(): number {
    return this.picture === 'dawn' ? MORNING_LEAVE_MS : NIGHT_LEAVE_MS;
  }

  // ---- Los botones ------------------------------------------------------------------------------

  private buildButtons(): void {
    const started = this.session.core.state.introSeen;
    const notice = takeSaveNotice();
    this.settings = new SettingsDrawer(this, this.session, DEPTH.drawer, DEPTH.dialog);
    this.settings.hideButton();

    const info = started
      ? pixelText(this, 0, MAIN.infoY, notice ? t(notice) : '', 'rare_uncommon')
      : null;
    const noticeW = info?.width ?? 0;
    const sayHow = (): unknown => info?.setText(this.summary()).setTint(paletteInt('cream'));
    if (!notice) sayHow();
    else this.time.delayedCall(NOTICE_MS, sayHow);
    const label = pixelText(
      this,
      0,
      info ? MAIN.labelY : Math.round(MAIN.h / 2) - 11,
      started ? t('menu.continue') : t('menu.play'),
      'gold_3',
      2,
    ).setOrigin(0.5, 0);
    const textW = Math.max(noticeW, info?.width ?? 0);
    const w = Math.max(MAIN.minW, Math.ceil(textW / 2) * 2 + 2 * MAIN.pad);
    label.setX(w / 2);
    info?.setOrigin(0.5, 0).setX(w / 2);
    const main = panelButton(
      this,
      { x: (SCREEN.width - w) / 2, y: MAIN.y, w, h: MAIN.h },
      info ? [label, info] : [label],
      () => this.press(() => (started ? this.enter() : this.startStory())),
    );

    const row = [
      ...(started ? [{ label: t('menu.newGame'), run: () => this.settings.askErase() }] : []),
      { label: t('settings.title'), run: () => this.settings.toggleOpen() },
    ];
    const step = ROW.w + ROW.gap;
    const left = Math.round((SCREEN.width - row.length * step + ROW.gap) / 2);
    const small = row.map(({ label: text, run }, i) =>
      textButton(this, { x: left + i * step, y: ROW.y, w: ROW.w, h: ROW.h }, text, 'cream', () =>
        this.press(run),
      ),
    );
    this.buttons = [main, ...small, this.langSwitch()];
  }

  private langSwitch(): Phaser.GameObjects.Container {
    const { w, h, y, right } = LANG;
    const x = SCREEN.width - right - w;
    const box = this.add.container(x, y, [panel(this, 0, 0, w, h)]).setSize(w, h);
    LANGS.forEach((lang, i) => {
      const chosen = lang === getLang();
      const text = pixelText(this, 15 + i * 21, 3, t(`lang.${lang}`), chosen ? 'gold_3' : 'grey_2');
      box.add(text.setOrigin(0.5, 0));
      if (!chosen) makeButton(text, () => this.press(() => this.session.changeLang(lang)));
    });
    return box;
  }

  /** Cómo va la partida, en un renglón. */
  private summary(): string {
    const { state } = this.session.core;
    const { discovered, total } = catdexProgress(state);
    const { notes } = state.debt;
    const line = t('menu.summary', {
      money: this.session.money(state.money),
      level: this.session.number(state.momLevel + 1),
      cats: `${discovered}/${total}`,
    });
    const debt =
      notes < NOTES.length ? t('menu.debt', { n: notes, total: NOTES.length }) : t('menu.free');
    return `${line} · ${debt}`;
  }

  /** Lo que se ve encima de la calle en este cuadro. */
  private seen(): Seen {
    const { areas, veil } = this.settings.seen;
    return {
      areas: [...this.buttons.map((b) => ({ x: b.x, y: b.y, w: b.width, h: b.height })), ...areas],
      veil,
    };
  }

  /** Mientras la calle llega o ya estás entrando, los botones no hacen nada. */
  private press(run: () => void): void {
    if (this.phase === 'idle') run();
  }

  // ---- Irse -------------------------------------------------------------------------------------

  private hideButtons(): void {
    closeDrawers();
    removeSnapPoints('menu');
    for (const button of this.buttons) button.disableInteractive();
    this.tweens.addCounter({
      from: 1,
      to: 0,
      duration: UI_FADE_MS,
      onUpdate: (tween) => this.front?.fade(tween.getValue() ?? 0),
    });
  }

  /** Una partida nueva: esta misma calle es la primera página de la intro. */
  private startStory(): void {
    this.phase = 'gone';
    this.enteredAt = Infinity;
    this.hideButtons();
    this.time.delayedCall(UI_FADE_MS, () => this.scene.launch('Intro', { fromMenu: true }));
  }

  private enter(): void {
    this.phase = 'entering';
    this.enteredAt = this.clock;
    this.hideButtons();
    sfx().play('curtain', { pitch: 0.8, volume: 0.8 });
  }

  /** El casino arranca atrás, y la calle se esfuma encima. */
  private openCasino(): void {
    if (this.phase === 'gone') return;
    this.phase = 'gone';
    music().setStory(undefined);
    this.buttons = [];
    this.front?.destroy();
    this.front = null;
    this.children.removeAll(true);
    this.scene.launch('Casino');
    this.tweens.addCounter({
      from: 1,
      to: 0,
      delay: 60,
      duration: DISSOLVE_MS,
      onUpdate: (tween) => this.stage?.fade(tween.getValue() ?? 0),
      onComplete: () => {
        forgetLayers();
        this.scene.stop();
      },
    });
  }

  // ---- Cambios de afuera --------------------------------------------------------------------------

  private rebuild(): void {
    if (this.phase === 'gone') return;
    this.rebuilding = true;
    this.scene.restart();
  }

  /** Se cargó una copia, o se borró la partida: la nueva empieza por la intro. */
  private onReplaced(): void {
    if (this.phase === 'idle' && !this.session.core.state.introSeen) {
      takeSaveNotice();
      this.startStory();
    } else this.rebuild();
  }

  private registerPoints(): void {
    const [main, ...rest] = this.buttons;
    const small = rest.slice(0, -1);
    const middle = (name: string, b: Phaser.GameObjects.Container | undefined): void => {
      if (b) registerSnapPoint(name, b.x + b.width / 2, b.y + b.height / 2);
    };
    middle('menu_play', main);
    middle('menu_new', small.length > 1 ? small[0] : undefined);
    middle('menu_settings', small.at(-1));
    const x = SCREEN.width - LANG.right - LANG.w;
    LANGS.forEach((lang, i) => registerSnapPoint(`menu_lang_${lang}`, x + 15 + i * 21, LANG.y + 9));
  }
}
