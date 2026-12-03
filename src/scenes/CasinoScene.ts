import { Animations, Math as PMath, Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, animKey, frameName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import {
  FRONT,
  PROGRESS_BAR,
  PROGRESS_FILL,
  SLOT_LIGHTS_OFFSET,
  STAGE_X,
  type Point,
} from '../../art/backgrounds/casinoLayout';
import type { GameEvents } from '../core/events';
import { createRng, randomSeed, type Rng } from '../core/rng';
import type { Egg } from '../core/state';
import { getRarity } from '../data/rarities';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { t } from '../i18n';
import { getSession, type Session } from '../session';
import { pixelText } from '../ui/pixel';
import { listen, restartOnLangChange } from './listen';

/**
 * El escenario: el casino, Mamá, su barra de progreso y los huevos en el fieltro.
 * Escucha los eventos del core y anima; el HUD y la tarjeta de revelación están en UIScene,
 * que corre encima al mismo tiempo (escena superpuesta).
 */

const MOM_CLICK = animKey('mom', 'click');
const MOM_IDLE = animKey('mom', 'idle');

/** Orden en que se ocupan los lugares de FRONT.eggSpots: fila de adelante desde el centro. */
const EGG_FILL_ORDER = [3, 4, 2, 5, 0, 1];
/** Desde qué altura (px sobre su lugar) cae un huevo nuevo. */
const EGG_DROP_HEIGHT = 150;
const EGG_DROP_MS = 650;
/** Máximo de textos "+1" a la vez (regla de rendimiento #9). */
const MAX_FLOATING = 40;
const BAR_TWEEN_MS = 120;
const BLINK_MS = 400;

/** Capas: el escenario se ordena por su "y"; esto va por encima de todo. */
const DEPTH = { floating: 900, hint: 950 } as const;

interface EggView {
  id: number;
  slot: number;
  spot: Point;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  crack: Phaser.GameObjects.Image;
}

export class CasinoScene extends Scene {
  private session!: Session;
  private fxRng!: Rng;
  private mom!: Phaser.GameObjects.Sprite;
  private barFill!: Phaser.GameObjects.Sprite;
  private barText!: Phaser.GameObjects.BitmapText;
  private barShown = 0;
  private barTween: Phaser.Tweens.Tween | null = null;
  /** Cayó un huevo: la barra se ve llegar al 100% antes de vaciarse. */
  private barWrapped = false;
  private blink: Phaser.Time.TimerEvent | null = null;
  private eggs = new Map<number, EggView>();
  private floating = 0;
  private lastClick = { x: STAGE_X, y: FRONT.mom.y - 98 };
  private hint: Phaser.GameObjects.BitmapText | null = null;

  constructor() {
    super('Casino');
  }

  create(): void {
    // Al reiniciar, Phaser reutiliza esta misma instancia: hay que dejar todo como nuevo.
    this.session = getSession();
    this.fxRng = createRng(randomSeed());
    this.eggs = new Map();
    this.floating = 0;
    this.barTween = null;
    this.barWrapped = false;
    this.blink = null;
    this.hint = null;

    this.add.image(0, 0, BACKGROUNDS.casino.key).setOrigin(0, 0);
    this.createSlotLights();
    this.createMom();
    this.createBar();
    for (const egg of this.session.core.state.eggs) this.addEgg(egg, false);
    this.updateEggSnapPoint();
    this.updateHint();

    const bus = this.session.core.events;
    listen(this, bus, 'mom:clicked', (e) => this.onMomClicked(e));
    listen(this, bus, 'bar:changed', (e) => this.onBarChanged(e));
    listen(this, bus, 'egg:dropped', (e) => this.onEggDropped(e));
    listen(this, bus, 'egg:cracked', (e) => this.onEggCracked(e));
    listen(this, bus, 'cat:revealed', (e) => this.onCatRevealed(e));
    listen(this, bus, 'state:replaced', () => this.scene.restart());
    restartOnLangChange(this);

    // El HUD corre encima, en paralelo. Si ya está corriendo (p. ej. al reiniciar), no se relanza.
    if (!this.scene.isActive('UI')) this.scene.launch('UI');
  }

  // ---- Escenario ------------------------------------------------------------------------------

  private createSlotLights(): void {
    FRONT.slotMachines.forEach((m, i) => {
      this.add
        .sprite(m.x + SLOT_LIGHTS_OFFSET.x, m.y + SLOT_LIGHTS_OFFSET.y, ATLAS.key)
        .setOrigin(0, 0)
        // Máquinas vecinas empiezan en frames distintos: las luces "corren" a lo largo de la fila.
        .play({ key: animKey('bg_slot_lights', 'blink'), startFrame: i % 2 });
    });
  }

  private createMom(): void {
    const { cushion, mom } = FRONT;
    this.add
      .image(cushion.x, cushion.y, ATLAS.key, frameName('mom_cushion', 'default', 0))
      .setOrigin(0.5, 0)
      .setDepth(mom.y - 1);

    // Origen abajo al centro: al aplastarse, Mamá se queda "sentada" en el cojín.
    this.mom = this.add
      .sprite(mom.x, mom.y, ATLAS.key)
      .setOrigin(0.5, 1)
      .setDepth(mom.y)
      .play(MOM_IDLE)
      .setInteractive({ useHandCursor: true, pixelPerfect: true });
    this.mom.on(Animations.Events.ANIMATION_COMPLETE_KEY + MOM_CLICK, () =>
      this.mom.play(MOM_IDLE),
    );
    this.mom.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.lastClick = { x: Math.round(pointer.worldX), y: FRONT.mom.y - 98 };
      this.squashMom();
      this.session.core.clickMom();
    });
    registerSnapPoint('mom', mom.x, mom.y - 40);
  }

  private squashMom(): void {
    this.mom.play(MOM_CLICK);
    // Squash & stretch: se aplasta de golpe y vuelve con un rebote.
    this.tweens.killTweensOf(this.mom);
    this.mom.setScale(1.12, 0.86);
    this.tweens.add({
      targets: this.mom,
      scaleX: 1,
      scaleY: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });
  }

  private onMomClicked({ gained }: GameEvents['mom:clicked']): void {
    if (gained > 0) this.floatText(`+${this.session.number(gained)}`, this.lastClick);
    this.updateHint();
  }

  /** Texto que sube y se desvanece (en el Hito 3 pasa a fx/ con pool y más juice). */
  private floatText(value: string, at: { x: number; y: number }): void {
    if (this.floating >= MAX_FLOATING) return;
    this.floating++;
    const text = pixelText(this, at.x + this.fxRng.int(-6, 6), at.y, value, 'gold_3', 2)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.floating);
    this.tweens.add({
      targets: text,
      y: text.y - 26,
      alpha: 0,
      duration: 650,
      ease: 'Quad.easeOut',
      onComplete: () => {
        text.destroy();
        this.floating--;
      },
    });
  }

  // ---- Barra de progreso ----------------------------------------------------------------------

  private createBar(): void {
    const { x, y, inset, h } = PROGRESS_BAR;
    this.add
      .image(x, y, ATLAS.key, frameName('ui_bar', 'default', 0))
      .setOrigin(0, 0)
      .setDepth(y);
    this.barFill = this.add
      .sprite(x + inset, y + inset, ATLAS.key)
      .setOrigin(0, 0)
      .setDepth(y + 1)
      .play(animKey('ui_bar_fill', 'default'));
    this.barText = pixelText(this, STAGE_X, y + h + 1, '', 'cream')
      .setOrigin(0.5, 0)
      .setDepth(y + 1);

    const core = this.session.core;
    this.barShown = PMath.Clamp(core.state.barProgress / core.clicksRequired(), 0, 1);
    this.applyBarFill();
    this.setBarText(core.state.barProgress, core.clicksRequired(), core.isBarBlocked());
  }

  private applyBarFill(): void {
    const w = Math.round(PROGRESS_FILL.w * this.barShown);
    this.barFill.setVisible(w > 0);
    if (w > 0) this.barFill.setCrop(0, 0, w, PROGRESS_FILL.h);
  }

  private tweenBar(to: number, ms: number, then?: () => void): void {
    this.barTween?.stop();
    this.barTween = this.tweens.addCounter({
      from: this.barShown,
      to,
      duration: ms,
      ease: 'Quad.easeOut',
      onUpdate: (tw) => {
        this.barShown = tw.getValue() ?? to;
        this.applyBarFill();
      },
      onComplete: () => {
        this.barTween = null;
        then?.();
      },
    });
  }

  private onBarChanged({ progress, required, blocked }: GameEvents['bar:changed']): void {
    const target = PMath.Clamp(progress / required, 0, 1);
    if (this.barWrapped) {
      // Llega al 100% (cae el huevo) y vuelve a empezar desde 0.
      this.barWrapped = false;
      this.tweenBar(1, BAR_TWEEN_MS / 2, () => {
        this.barShown = 0;
        this.tweenBar(target, BAR_TWEEN_MS);
      });
    } else {
      this.tweenBar(target, BAR_TWEEN_MS);
    }
    this.setBarText(progress, required, blocked);
  }

  private setBarText(progress: number, required: number, blocked: boolean): void {
    if (blocked) {
      this.barText.setText(t('bar.full')).setTint(paletteInt('gold_3'));
      this.blink ??= this.time.addEvent({
        delay: BLINK_MS,
        loop: true,
        callback: () => this.barText.setVisible(!this.barText.visible),
      });
      return;
    }
    this.blink?.remove();
    this.blink = null;
    const n = this.session.number(Math.floor(progress));
    this.barText
      .setText(`${n}/${this.session.number(required)}`)
      .setTint(paletteInt('cream'))
      .setVisible(true);
  }

  // ---- Huevos ---------------------------------------------------------------------------------

  private freeSlot(): number {
    const used = new Set([...this.eggs.values()].map((v) => v.slot));
    for (const slot of EGG_FILL_ORDER) if (!used.has(slot)) return slot;
    // Más huevos que lugares (llegará con "Canasta Grande"): se apilan corridos sobre los lugares.
    let slot = FRONT.eggSpots.length;
    while (used.has(slot)) slot++;
    return slot;
  }

  private spotFor(slot: number): Point {
    const spots = FRONT.eggSpots;
    if (slot < spots.length) return spots[slot] as Point;
    const base = spots[EGG_FILL_ORDER[slot % spots.length] as number] as Point;
    const layer = Math.floor(slot / spots.length);
    return { x: base.x + layer * 9, y: base.y - layer * 3 };
  }

  private addEgg(egg: Egg, animate: boolean): void {
    const slot = this.freeSlot();
    const spot = this.spotFor(slot);
    const shadow = this.add
      .image(spot.x, spot.y - 2, ATLAS.key, frameName('egg_shadow', 'default', 0))
      .setOrigin(0.5, 0)
      .setDepth(spot.y - 1);
    const sprite = this.add
      .sprite(spot.x, spot.y, ATLAS.key)
      .setOrigin(0.5, 1)
      .setDepth(spot.y)
      .play({ key: animKey(`egg_${egg.rarity}`, 'idle'), startFrame: this.fxRng.int(0, 1) });
    const crack = this.add
      .image(spot.x, spot.y, ATLAS.key, frameName('egg_crack', 'default', 0))
      .setOrigin(0.5, 1)
      .setDepth(spot.y + 0.5)
      .setVisible(false);
    const view: EggView = { id: egg.id, slot, spot, sprite, shadow, crack };
    this.eggs.set(egg.id, view);
    registerSnapPoint(`egg_${egg.id}`, spot.x, spot.y - 14);
    this.showCrack(view, egg);

    const enable = (): void => {
      sprite.setInteractive({ useHandCursor: true, pixelPerfect: true });
      sprite.on('pointerover', () => this.hoverEgg(view, true));
      sprite.on('pointerout', () => this.hoverEgg(view, false));
      sprite.on('pointerdown', () => this.session.core.tapEgg(egg.id));
    };

    if (!animate) {
      enable();
      return;
    }
    // Cae desde arriba con rebote; la sombra crece a medida que el huevo se acerca al piso.
    sprite.setY(spot.y - EGG_DROP_HEIGHT).setDepth(DEPTH.floating - 1);
    shadow.setScale(0.3);
    this.tweens.add({
      targets: shadow,
      scale: 1,
      duration: EGG_DROP_MS * 0.6,
      ease: 'Quad.easeIn',
    });
    this.tweens.add({
      targets: sprite,
      y: spot.y,
      duration: EGG_DROP_MS,
      ease: 'Bounce.easeOut',
      onComplete: () => {
        sprite.setDepth(spot.y);
        enable();
      },
    });
  }

  private hoverEgg(view: EggView, over: boolean): void {
    const s = over ? 1.08 : 1;
    view.sprite.setScale(s);
    view.crack.setScale(s);
  }

  private showCrack(view: EggView, egg: Egg): void {
    const done = getRarity(egg.rarity).taps - egg.tapsLeft;
    if (done <= 0) return;
    view.crack.setFrame(frameName('egg_crack', 'default', Math.min(done, 2) - 1)).setVisible(true);
  }

  private onEggDropped({ egg }: GameEvents['egg:dropped']): void {
    this.barWrapped = true;
    this.addEgg(egg, true);
    this.updateEggSnapPoint();
    this.updateHint();
  }

  private onEggCracked({ egg }: GameEvents['egg:cracked']): void {
    const view = this.eggs.get(egg.id);
    if (!view) return;
    this.showCrack(view, egg);
    // Temblor: unos saltitos de lado a lado.
    const targets = [view.sprite, view.crack];
    this.tweens.killTweensOf(targets);
    for (const obj of targets) obj.setX(view.spot.x);
    this.tweens.add({
      targets,
      x: view.spot.x + 2,
      duration: 35,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        for (const obj of targets) obj.setX(view.spot.x);
      },
    });
  }

  private onCatRevealed({ egg }: GameEvents['cat:revealed']): void {
    const view = this.eggs.get(egg.id);
    if (!view) return;
    this.eggs.delete(egg.id);
    removeSnapPoint(`egg_${egg.id}`);
    view.sprite.disableInteractive();
    view.crack.setVisible(false);
    // Se aplasta, se estira y desaparece (en el Hito 3: humo, partículas y sonido).
    this.tweens.chain({
      targets: view.sprite,
      tweens: [
        { scaleX: 1.35, scaleY: 0.7, duration: 70, ease: 'Quad.easeOut' },
        { scaleX: 0.4, scaleY: 1.6, alpha: 0, duration: 110, ease: 'Quad.easeIn' },
      ],
      onComplete: () => {
        view.sprite.destroy();
        view.crack.destroy();
      },
    });
    this.tweens.add({
      targets: view.shadow,
      scale: 0,
      duration: 160,
      onComplete: () => view.shadow.destroy(),
    });
    this.updateEggSnapPoint();
    this.updateHint();
  }

  /** El huevo que ocupa el primer lugar en el orden de llenado (al que apuntan pista y snap). */
  private firstEgg(): EggView | undefined {
    const rank = (v: EggView): number => {
      const i = EGG_FILL_ORDER.indexOf(v.slot);
      return i < 0 ? v.slot : i;
    };
    return [...this.eggs.values()].sort((a, b) => rank(a) - rank(b))[0];
  }

  private updateEggSnapPoint(): void {
    const first = this.firstEgg();
    if (first) registerSnapPoint('egg', first.spot.x, first.spot.y - 14);
    else removeSnapPoint('egg');
  }

  // ---- Pistas para empezar --------------------------------------------------------------------

  private updateHint(): void {
    const { stats } = this.session.core.state;
    // Sobre Mamá la pista se mece arriba-abajo; junto al huevo, de lado (apuntándolo con "<").
    let wanted: { text: string; x: number; y: number; originX: number; dx: number; dy: number };
    if (stats.momClicks === 0) {
      const text = t('hint.clickMom');
      wanted = { text, x: STAGE_X, y: FRONT.mom.y - 112, originX: 0.5, dx: 0, dy: -3 };
    } else if (stats.eggsOpened === 0 && this.eggs.size > 0) {
      const first = this.firstEgg() as EggView;
      const text = `< ${t('hint.openEgg')}`;
      wanted = { text, x: first.spot.x + 15, y: first.spot.y - 19, originX: 0, dx: 3, dy: 0 };
    } else {
      wanted = { text: '', x: 0, y: 0, originX: 0, dx: 0, dy: 0 };
    }

    if (this.hint && this.hint.text !== wanted.text) {
      this.tweens.killTweensOf(this.hint);
      this.hint.destroy();
      this.hint = null;
    }
    if (!wanted.text || this.hint) return;
    this.hint = pixelText(this, wanted.x, wanted.y, wanted.text, 'gold_3')
      .setOrigin(wanted.originX, 0)
      .setDepth(DEPTH.hint);
    this.tweens.add({
      targets: this.hint,
      x: wanted.x + wanted.dx,
      y: wanted.y + wanted.dy,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
