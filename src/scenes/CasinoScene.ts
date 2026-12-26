import { Animations, Math as PMath, Scene, Scenes, TintModes } from 'phaser';
import { ATLAS, BACKGROUNDS, animKey, frameName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import {
  FAT_COUNTER,
  FRONT,
  PROGRESS_BAR,
  PROGRESS_FILL,
  SCREEN,
  SLOT_LIGHTS_OFFSET,
  STAGE_X,
  type Point,
} from '../../art/backgrounds/casinoLayout';
import { sfx } from '../audio';
import { comboPitch } from '../audio/sfx';
import type { GameEvents } from '../core/events';
import { createRng, randomSeed, type Rng } from '../core/rng';
import { FAT_EGG_EVERY, FAT_EGG_MULT, eggMoneyMult } from '../core/economy';
import type { Egg } from '../core/state';
import { getRarity } from '../data/rarities';
import { needsCard, revealTier } from '../data/reveal';
import { registerSnapPoint, removeSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { flash, shake } from '../fx/effects';
import { eggLook, type EggLook } from '../fx/eggLook';
import { FloatingTexts } from '../fx/floatingText';
import { floatStyle } from '../fx/math';
import { Particles } from '../fx/particles';
import { RAINBOW_STEP_MS, rainbowInt } from '../fx/rainbow';
import { t } from '../i18n';
import { getSession, type Session } from '../session';
import { pixelText } from '../ui/pixel';
import { ComboMeter } from './comboMeter';
import { DealerVisit } from './dealerVisit';
import { pickEggSpot } from './eggFloor';
import { MomAccessoryView } from './momAccessory';
import { RoboPawView } from './roboPaw';
import { LoungeDoor } from './loungeDoor';
import { FX_EVENTS } from './fxEvents';
import { listen, restartOnTextsChange } from './listen';

/**
 * El escenario: el casino, Mamá, su barra de progreso y los huevos en el fieltro.
 * Escucha los eventos del core y anima (con partículas, textos y sonido); el HUD y la tarjeta de
 * revelación están en UIScene, que corre encima al mismo tiempo (escena superpuesta).
 */

const MOM_CLICK = animKey('mom', 'click');
const MOM_IDLE = animKey('mom', 'idle');

/** Desde qué altura (px sobre su lugar) cae un huevo nuevo. */
const EGG_DROP_HEIGHT = 150;
const EGG_DROP_MS = 650;
const BAR_TWEEN_MS = 120;
const BLINK_MS = 400;
/** Lo que tarda el brillo en recorrer la barra. */
const SHINE_MS = 200;
/** Con la canasta llena, cada cuánto pasa el brillo (la barra "late"). */
const SHINE_LOOP_MS = 700;
/** A partir de qué combo (clicks rápidos seguidos) salen estrellas además de corazones. */
const COMBO_STARS = 5;
const COMBO_MORE_STARS = 12;
/** Con muchos críticos seguidos, el cartel "¡CRÍTICO!" sale como mucho cada tanto (no se amontona). */
const CRIT_TEXT_GAP_MS = 350;
/**
 * Patita Barredora: huevos abiertos pasando el mouse a menos de esto uno del otro son una "barrida"
 * y el pop de cada uno suena un poco más agudo (como el combo), hasta un tope.
 */
const SWEEP_STREAK_MS = 450;
const SWEEP_PITCH_STEP = 0.05;
const SWEEP_PITCH_STEPS = 12;
/** Lluvia de Huevos: cada huevo cae un poco después del anterior. */
const RAIN_STAGGER_MS = 110;
/** Huevo con multiplicador (gordo o de un buff): su cartelito "×5" flota a esto sobre su punta. */
const BOOST_LABEL_GAP = 3;
/** "¡2 huevos de regalo!" sale del fieltro, debajo de la barra (arriba lo taparía el letrero). */
const GIFT_TEXT_Y = PROGRESS_BAR.y + 74;
/** "¡HUEVO GORDO! ×5" (al doble) mide unos 200 px: su centro queda a esto o más de los bordes. */
const FAT_TEXT_MARGIN = 108;
/** Con muchos huevos por click caen gordos seguidos: el golpe y el cartel, como mucho cada tanto. */
const FAT_THUMP_GAP_MS = 1200;
/** Hora Feliz: las luces de las tragamonedas corren más rápido. */
const HAPPY_LIGHTS_SPEED = 3;

/** Capas: el escenario se ordena por su "y"; esto va por encima de todo. */
const DEPTH = { particles: 850, floating: 900, hint: 950 } as const;

interface EggView {
  id: number;
  spot: Point;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  crack: Phaser.GameObjects.Image;
  /** Aura que late detrás de los huevos más raros, los gordos y los que cayeron con un buff. */
  aura: Phaser.GameObjects.Sprite | null;
  look: EggLook;
  fat: boolean;
  /** "×5": lo que multiplica este huevo, por gordo o por el buff que había al caer (null si nada). */
  boost: Phaser.GameObjects.BitmapText | null;
}

export class CasinoScene extends Scene {
  private session!: Session;
  private fxRng!: Rng;
  private particles!: Particles;
  private floats!: FloatingTexts;
  private mom!: Phaser.GameObjects.Sprite;
  private accessory!: MomAccessoryView;
  private comboMeter!: ComboMeter;
  private robo!: RoboPawView;
  private dealer!: DealerVisit;
  private door!: LoungeDoor;
  private slotLights: Phaser.GameObjects.Sprite[] = [];
  /** Ficha de "Todo al Rojo": se ve junto a la barra hasta que cae el huevo mínimo Épico. */
  private redChip!: Phaser.GameObjects.Image;
  /** Lluvia de Huevos en curso (durante el mismo evento) y cuántos huevos van. */
  private raining = false;
  private lastCritText = -Infinity;
  /** Contador del huevo gordo, junto a la barra. */
  private fatIcon!: Phaser.GameObjects.Image;
  private fatText!: Phaser.GameObjects.BitmapText;
  private fatShown = -1;
  private lastFatThump = -Infinity;
  /** Barrida en curso (Patita Barredora): cuántos huevos seguidos y cuál se está abriendo ahora. */
  private sweep = { streak: 0, last: -Infinity, eggId: -1 };
  private rainIndex = 0;
  private barFill!: Phaser.GameObjects.Sprite;
  private barShine!: Phaser.GameObjects.Image;
  private barText!: Phaser.GameObjects.BitmapText;
  private barShown = 0;
  private barTween: Phaser.Tweens.Tween | null = null;
  /** Cayó un huevo: la barra se ve llegar al 100% antes de vaciarse. */
  private barWrapped = false;
  private blink: Phaser.Time.TimerEvent | null = null;
  private shineLoop: Phaser.Time.TimerEvent | null = null;
  private eggs = new Map<number, EggView>();
  private lastClick = { x: STAGE_X, y: FRONT.mom.y - 60 };
  private hint: Phaser.GameObjects.BitmapText | null = null;
  /** Auras de huevos cósmicos: cambian de color todas juntas. */
  private rainbowAuras = new Set<Phaser.GameObjects.Sprite>();
  /**
   * Huevos de rareza alta ya abiertos que esperan su turno: se quedan en el piso hasta que UIScene
   * empieza su secuencia (si había otra tarjeta abierta) y entonces "suben" al centro.
   */
  private waiting = new Map<number, EggView>();
  /** Regalo de Mamá al subir de nivel: ya cayó en el core y se suelta cuando ella festeja. */
  private gifts: Egg[] = [];
  private gifting = false;

  constructor() {
    super('Casino');
  }

  /**
   * El bucle del juego: Phaser llama a esto en cada frame con el tiempo que pasó (`delta`, en ms) y
   * el core avanza su reloj (clicks automáticos, combo, buffs y esperas de las habilidades).
   */
  override update(_time: number, delta: number): void {
    this.session.core.tick(delta);
    this.accessory.update();
    this.dealer.update();
    this.door.update();
  }

  create(): void {
    // Al reiniciar, Phaser reutiliza esta misma instancia: hay que dejar todo como nuevo.
    this.session = getSession();
    this.fxRng = createRng(randomSeed());
    this.eggs = new Map();
    this.slotLights = [];
    this.raining = false;
    this.rainIndex = 0;
    this.lastCritText = -Infinity;
    this.lastFatThump = -Infinity;
    this.sweep = { streak: 0, last: -Infinity, eggId: -1 };
    this.barTween = null;
    this.barWrapped = false;
    this.blink = null;
    this.shineLoop = null;
    this.hint = null;
    this.rainbowAuras = new Set();
    this.waiting = new Map();
    this.gifts = [];
    this.gifting = false;
    removeSnapPoints('egg');

    this.add.image(0, 0, BACKGROUNDS.casino.key).setOrigin(0, 0);
    this.createSlotLights();
    this.createMom();
    this.createBar();
    this.createFatCounter();
    this.particles = new Particles(this, this.fxRng, DEPTH.particles);
    this.floats = new FloatingTexts(this, this.fxRng, DEPTH.floating);
    const state = this.session.core.state;
    this.accessory = new MomAccessoryView(this, this.mom, this.particles);
    this.accessory.wear(state.momLevel + 1);
    this.comboMeter = new ComboMeter(this, this.session, this.particles, PROGRESS_BAR.y + 2);
    this.robo = new RoboPawView(
      this,
      this.session,
      this.particles,
      this.floats,
      FRONT.mom.y + 1,
      () => this.nudgeMom(),
    );
    this.createRedChip();
    this.door = new LoungeDoor(this, this.session, this.particles);
    this.dealer = new DealerVisit(this, this.session, this.particles, this.fxRng);
    this.setHappyLights(state.buffs.some((b) => b.stat === 'money'));
    for (const egg of this.session.core.state.eggs) this.addEgg(egg, false);
    let rainbowStep = 0;
    this.time.addEvent({
      delay: RAINBOW_STEP_MS,
      loop: true,
      callback: () => {
        rainbowStep++;
        for (const aura of this.rainbowAuras) aura.setTint(rainbowInt(rainbowStep));
      },
    });
    this.updateEggSnapPoint();
    this.updateHint();

    const bus = this.session.core.events;
    listen(this, bus, 'mom:clicked', (e) => this.onMomClicked(e));
    listen(this, bus, 'mom:autoClicked', (e) => this.robo.onAutoClicked(e));
    listen(this, bus, 'combo:changed', (e) => this.comboMeter.onChanged(e));
    listen(this, bus, 'upgrade:bought', (e) => this.robo.onBought(e));
    listen(this, bus, 'ability:used', (e) => this.onAbilityUsed(e));
    listen(this, bus, 'buff:started', (e) => this.onBuff(e.buff, true));
    listen(this, bus, 'buff:ended', (e) => this.onBuff(e.buff, false));
    listen(this, bus, 'bar:changed', (e) => this.onBarChanged(e));
    listen(this, bus, 'egg:dropped', (e) => this.onEggDropped(e));
    listen(this, bus, 'eggs:incoming', (e) => {
      if (e.source === 'level') this.gifting = true;
      else this.startRain();
    });
    // El aviso del nivel llega justo después de sus huevos: lo que caiga luego ya no es regalo.
    listen(this, bus, 'mom:levelUp', () => (this.gifting = false));
    listen(this, bus, 'dealer:arrived', (e) => this.dealer.onArrived(e));
    listen(this, bus, 'dealer:left', (e) => this.dealer.onLeft(e));
    listen(this, bus, 'table:ready', (e) => this.door.onReady(e.table));
    listen(this, bus, 'egg:cracked', (e) => this.onEggCracked(e));
    listen(this, bus, 'cat:revealed', (e) => this.onCatRevealed(e));
    listen(this, bus, 'state:replaced', () => this.scene.restart());
    restartOnTextsChange(this);
    // La subida de nivel la anuncia UIScene cuando cierras la tarjeta: entonces Mamá festeja.
    const celebrate = ({ level }: { level: number }): void => this.celebrateMom(level);
    const lift = ({ eggId }: { eggId: number }): void => this.liftEgg(eggId);
    // Al renacer, cuando se retira el oro, Mamá (la de la partida nueva) salta y brilla.
    const reborn = (): void => this.shineMom();
    this.game.events.on(FX_EVENTS.momLevelUp, celebrate);
    this.game.events.on(FX_EVENTS.eggLifted, lift);
    this.game.events.on(FX_EVENTS.rebirthRevealed, reborn);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(FX_EVENTS.momLevelUp, celebrate);
      this.game.events.off(FX_EVENTS.eggLifted, lift);
      this.game.events.off(FX_EVENTS.rebirthRevealed, reborn);
    });

    // El HUD corre encima, en paralelo. Si ya está corriendo (p. ej. al reiniciar), no se relanza.
    if (!this.scene.isActive('UI')) this.scene.launch('UI');
  }

  // ---- Escenario ------------------------------------------------------------------------------

  private createSlotLights(): void {
    FRONT.slotMachines.forEach((m, i) => {
      const lights = this.add
        .sprite(m.x + SLOT_LIGHTS_OFFSET.x, m.y + SLOT_LIGHTS_OFFSET.y, ATLAS.key)
        .setOrigin(0, 0)
        // Cada máquina empieza en un frame distinto: las luces "corren" por la fila y no
        // parpadean todas a la vez.
        .play({ key: animKey('bg_slot_lights', 'blink'), startFrame: (i * 5) % 14 });
      this.slotLights.push(lights);
    });
  }

  private setHappyLights(on: boolean): void {
    for (const lights of this.slotLights) lights.anims.timeScale = on ? HAPPY_LIGHTS_SPEED : 1;
  }

  /** Hora Feliz: las luces corren más rápido mientras dura, y al empezar destella el casino. */
  private onBuff(buff: GameEvents['buff:started']['buff'], started: boolean): void {
    if (buff.stat === 'clickPower') {
      // Clic Furioso: Mamá se electriza (estrellas celestes y un temblor corto).
      if (!started) return;
      flash(this, 140, 'rare_special');
      shake(this, 2, 160);
      this.particles.burst('star', STAGE_X, FRONT.mom.y - 60, 16, {
        tint: [paletteInt('rare_special'), paletteInt('white')],
      });
      return;
    }
    if (buff.stat !== 'money') return;
    // Varios buffs de dinero juntos (Hora Feliz + Frenesí): las luces siguen rápidas hasta el último.
    if (!started && this.session.core.state.buffs.some((b) => b.stat === 'money')) return;
    this.setHappyLights(started);
    if (!started) return;
    flash(this, 220, 'gold_4');
    this.particles.burst('confetti', STAGE_X, FRONT.mom.y - 110, 24, {
      tint: [paletteInt('gold_3'), paletteInt('rare_mythic'), paletteInt('neon_orange')],
    });
  }

  private onAbilityUsed({ id }: GameEvents['ability:used']): void {
    if (id === 'egg_rain') {
      this.startRain();
      shake(this, 2, 200);
    } else if (id === 'all_on_red') {
      this.showRedChip(true);
    }
  }

  /** Van a caer muchos huevos de golpe (en este mismo evento): se escalonan al dibujarlos. */
  private startRain(): void {
    this.raining = true;
    this.rainIndex = 0;
    this.time.delayedCall(0, () => (this.raining = false));
  }

  // ---- Todo al Rojo -----------------------------------------------------------------------------

  private createRedChip(): void {
    const { x, y, w, h } = PROGRESS_BAR;
    this.redChip = this.add
      .image(x + w + 12, y + h / 2, ATLAS.key, frameName('ability_all_on_red', 'default', 0))
      .setDepth(y + 2)
      .setVisible(false);
    if (this.session.core.state.nextEggMinRarity) this.showRedChip(false);
  }

  private showRedChip(animate: boolean): void {
    const chip = this.redChip;
    this.tweens.killTweensOf(chip);
    chip
      .setVisible(true)
      .setScale(animate ? 0.2 : 1)
      .setAlpha(1);
    if (animate) {
      this.particles.burst('sparkle', chip.x, chip.y, 6, { tint: paletteInt('velvet_3') });
    }
    this.tweens.add({
      targets: chip,
      scale: { from: animate ? 0.2 : 1, to: 1 },
      duration: 240,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: chip,
          scale: 1.2,
          duration: 380,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      },
    });
  }

  /** Cayó el huevo de "Todo al Rojo": la ficha salta y se va en destellos rojos. */
  private spendRedChip(): void {
    const chip = this.redChip;
    if (!chip.visible) return;
    this.tweens.killTweensOf(chip);
    this.particles.burst('sparkle', chip.x, chip.y, 8, {
      tint: [paletteInt('velvet_3'), paletteInt('gold_4')],
    });
    this.tweens.add({
      targets: chip,
      y: chip.y - 12,
      scale: 1.6,
      alpha: 0,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => chip.setVisible(false).setY(PROGRESS_BAR.y + PROGRESS_BAR.h / 2),
    });
  }

  // ---- Mamá -----------------------------------------------------------------------------------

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
      this.lastClick = { x: Math.round(pointer.worldX), y: Math.round(pointer.worldY) };
      this.squashMom();
      this.session.core.clickMom();
    });
    registerSnapPoint('mom', mom.x, mom.y - 40);
  }

  /**
   * Squash & stretch: se aplasta de golpe (80 ms), se estira hacia arriba y vuelve con un rebote.
   * Exagerar la forma un instante hace que el click "se sienta" (GDD §9.1).
   */
  private squashMom(): void {
    this.mom.play(MOM_CLICK);
    this.tweens.killTweensOf(this.mom);
    this.mom.setScale(1.16, 0.82).setY(FRONT.mom.y);
    this.tweens.chain({
      targets: this.mom,
      tweens: [
        { scaleX: 0.94, scaleY: 1.08, duration: 80, ease: 'Quad.easeOut' },
        { scaleX: 1, scaleY: 1, duration: 200, ease: 'Back.easeOut' },
      ],
    });
  }

  private onMomClicked({ gained, crit, combo }: GameEvents['mom:clicked']): void {
    sfx().play('click_pop', { pitch: comboPitch(combo) });
    const { x, y } = this.lastClick;
    if (gained > 0) {
      const power = this.session.core.clickPower();
      this.floats.show(`+${this.session.number(gained)}`, x, y - 6, floatStyle(gained, power));
      this.particles.burst('heart', x, y, 2);
      if (combo >= COMBO_STARS)
        this.particles.burst('star', x, y, combo >= COMBO_MORE_STARS ? 2 : 1);
      if (crit) this.critBurst(x, y);
    } else {
      // Canasta llena: Mamá reacciona igual, pero sin "+1".
      this.particles.burst('heart', x, y, 1);
    }
    this.updateHint();
  }

  /** Crítico (×10): "¡CRÍTICO!", chispazo y un temblor cortito. */
  private critBurst(x: number, y: number): void {
    sfx().play('crit');
    if (this.time.now - this.lastCritText >= CRIT_TEXT_GAP_MS) {
      this.lastCritText = this.time.now;
      this.floats.show(t('fx.crit'), x, y - 26, { color: 'gold_4', scale: 2 });
    }
    this.particles.burst('star', x, y, 4);
    this.particles.burst('sparkle', x, y, 6, {
      tint: [paletteInt('neon_orange'), paletteInt('gold_4'), paletteInt('white')],
    });
    shake(this, 2, 90);
  }

  /** Toquecito de la Patita Mecánica: Mamá se aplasta apenas (si no está ya animándose). */
  private nudgeMom(): void {
    if (this.tweens.isTweening(this.mom)) return;
    this.mom.setScale(1.05, 0.95);
    this.tweens.add({
      targets: this.mom,
      scaleX: 1,
      scaleY: 1,
      duration: 140,
      ease: 'Back.easeOut',
    });
  }

  /** Mamá sube de nivel: salta de alegría entre estrellas. */
  private celebrateMom(level: number): void {
    this.shineMom();
    // Cada 5 niveles, un accesorio nuevo (el nivel que ve el jugador empieza en 1).
    this.accessory.levelUp(level + 1);
    this.dropGifts();
  }

  /** Los huevos de regalo del nivel caen uno detrás del otro mientras Mamá festeja. */
  private dropGifts(): void {
    const eggs = this.gifts.splice(0);
    if (eggs.length === 0) return;
    this.floats.show(t('fx.levelGift', { n: eggs.length }), STAGE_X, GIFT_TEXT_Y, {
      color: 'gold_4',
      scale: 1,
    });
    eggs.forEach((egg, i) => {
      this.time.delayedCall((i + 1) * RAIN_STAGGER_MS, () => this.showNewEgg(egg));
    });
  }

  /** Mamá salta y suelta estrellas y destellos (subida de nivel, renacer). */
  private shineMom(): void {
    const { x, y } = FRONT.mom;
    this.tweens.killTweensOf(this.mom);
    this.mom.setScale(1);
    this.tweens.chain({
      targets: this.mom,
      tweens: [
        { scaleX: 1.12, scaleY: 0.86, duration: 80, ease: 'Quad.easeOut' },
        { y: y - 14, scaleX: 0.92, scaleY: 1.1, duration: 160, ease: 'Quad.easeOut' },
        { y, scaleX: 1, scaleY: 1, duration: 260, ease: 'Bounce.easeOut' },
      ],
    });
    this.particles.burst('star', x, y - 60, 8);
    this.particles.burst('sparkle', x, y - 50, 10, { tint: paletteInt('gold_4') });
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
    this.barShine = this.add
      .image(x + inset, y + inset, ATLAS.key, frameName('ui_bar_shine', 'default', 0))
      .setOrigin(0, 0)
      .setDepth(y + 2)
      .setVisible(false);
    this.barText = pixelText(this, STAGE_X, y + h + 1, '', 'cream')
      .setOrigin(0.5, 0)
      .setDepth(y + 1);

    const core = this.session.core;
    this.barShown = PMath.Clamp(core.state.barProgress / core.clicksRequired(), 0, 1);
    this.applyBarFill();
    this.setBarText(core.state.barProgress, core.clicksRequired(), core.isBarBlocked());
  }

  // ---- Contador del huevo gordo -----------------------------------------------------------------

  private createFatCounter(): void {
    const { x, iconY, textY } = FAT_COUNTER;
    this.fatIcon = this.add
      .image(x, iconY, ATLAS.key, frameName('egg_fat_icon', 'default', 0))
      .setDepth(PROGRESS_BAR.y + 2);
    this.fatText = pixelText(this, x, textY, '', 'cream')
      .setOrigin(0.5, 0)
      .setDepth(PROGRESS_BAR.y + 1);
    this.fatShown = -1;
    this.updateFatCounter();
  }

  /** "7/10": el ícono salta con cada huevo de la barra, y late cuando el próximo es el gordo. */
  private updateFatCounter(): void {
    const n = this.session.core.state.fatProgress;
    if (n === this.fatShown) return;
    const first = this.fatShown < 0;
    this.fatShown = n;
    const next = n === FAT_EGG_EVERY - 1;
    this.fatText.setText(`${n}/${FAT_EGG_EVERY}`).setTint(paletteInt(next ? 'gold_4' : 'cream'));
    this.tweens.killTweensOf(this.fatIcon);
    this.fatIcon.setScale(first ? 1 : 1.4);
    this.tweens.add({
      targets: this.fatIcon,
      scale: 1,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!next) return;
        this.tweens.add({
          targets: this.fatIcon,
          scale: 1.25,
          duration: 300,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      },
    });
  }

  private fillWidth(): number {
    return Math.round(PROGRESS_FILL.w * this.barShown);
  }

  private applyBarFill(): void {
    const w = this.fillWidth();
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

  /** Un brillo diagonal recorre la parte llena de la barra (de izquierda a derecha). */
  private shineBar(): void {
    const start = PROGRESS_BAR.x + PROGRESS_BAR.inset;
    const end = start + this.fillWidth() - this.barShine.width;
    if (end <= start) return;
    this.tweens.killTweensOf(this.barShine);
    this.barShine.setX(start).setVisible(true);
    this.tweens.add({
      targets: this.barShine,
      x: end,
      duration: SHINE_MS,
      ease: 'Quad.easeIn',
      onUpdate: () => this.barShine.setX(Math.round(this.barShine.x)),
      onComplete: () => this.barShine.setVisible(false),
    });
  }

  /** La barra se llenó: el relleno destella, saltan chispas y suena el arpegio. */
  private flashBarFull(): void {
    const { x, y, w, h } = PROGRESS_BAR;
    sfx().play('bar_full', { vary: false });
    this.barFill.setTint(paletteInt('white')).setTintMode(TintModes.FILL);
    this.time.delayedCall(90, () => this.barFill.clearTint().setTintMode(TintModes.MULTIPLY));
    for (let i = 0; i < 4; i++) {
      this.particles.burst('sparkle', x + 12 + (i * (w - 24)) / 3, y + h / 2, 2, {
        tint: [paletteInt('gold_4'), paletteInt('rare_mythic'), paletteInt('white')],
      });
    }
  }

  private onBarChanged({ progress, required, blocked }: GameEvents['bar:changed']): void {
    const target = PMath.Clamp(progress / required, 0, 1);
    if (this.barWrapped) {
      // Llega al 100% (cae el huevo) y vuelve a empezar desde 0.
      this.barWrapped = false;
      this.tweenBar(1, BAR_TWEEN_MS / 2, () => {
        this.flashBarFull();
        this.barShown = 0;
        this.tweenBar(target, BAR_TWEEN_MS);
      });
    } else if (target > this.barShown) {
      this.tweenBar(target, BAR_TWEEN_MS, () => this.shineBar());
    } else {
      this.tweenBar(target, BAR_TWEEN_MS);
    }
    this.setBarText(progress, required, blocked);
    this.updateFatCounter();
  }

  private setBarText(progress: number, required: number, blocked: boolean): void {
    if (blocked) {
      this.barText.setText(t('bar.full')).setTint(paletteInt('gold_3'));
      // Canasta llena: el texto parpadea y el brillo pasa una y otra vez (la barra "late").
      if (!this.blink) {
        this.blink = this.time.addEvent({
          delay: BLINK_MS,
          loop: true,
          callback: () => this.barText.setVisible(!this.barText.visible),
        });
        this.shineLoop = this.time.addEvent({
          delay: SHINE_LOOP_MS,
          loop: true,
          callback: () => this.shineBar(),
        });
      }
      return;
    }
    this.blink?.remove();
    this.blink = null;
    this.shineLoop?.remove();
    this.shineLoop = null;
    const n = this.session.number(Math.floor(progress));
    this.barText
      .setText(`${n}/${this.session.number(required)}`)
      .setTint(paletteInt('cream'))
      .setVisible(true);
  }

  // ---- Huevos ---------------------------------------------------------------------------------

  private addEgg(egg: Egg, animate: boolean): void {
    // Un lugar al azar del fieltro, separado de los otros huevos mientras haya espacio.
    const taken = [...this.eggs.values(), ...this.waiting.values()].map((v) => v.spot);
    const look = eggLook(egg.rarity, egg.fat);
    const spot = pickEggSpot(this.fxRng, taken, FRONT.eggFloor, look.size);
    const shadow = this.add
      .image(spot.x, spot.y - 2, ATLAS.key, frameName(look.shadow, 'default', 0))
      .setOrigin(0.5, 0)
      .setDepth(spot.y - 1);
    const sprite = this.add
      .sprite(spot.x, spot.y, ATLAS.key)
      .setOrigin(0.5, 1)
      .setDepth(spot.y)
      .play({ key: animKey(look.sprite, 'idle'), startFrame: this.fxRng.int(0, 1) });
    const crack = this.add
      .image(spot.x, spot.y, ATLAS.key, frameName(look.crack, 'default', 0))
      .setOrigin(0.5, 1)
      .setDepth(spot.y + 0.5)
      .setVisible(false);
    const aura = this.createAura(egg, spot, look);
    // Mientras cae no se ve: aparece al tocar el fieltro.
    aura?.setVisible(!animate);
    const boost = this.createBoost(egg, spot, look)?.setVisible(!animate) ?? null;
    const view: EggView = {
      id: egg.id,
      spot,
      sprite,
      shadow,
      crack,
      aura,
      look,
      fat: egg.fat,
      boost,
    };
    this.eggs.set(egg.id, view);
    registerSnapPoint(`egg_${egg.id}`, spot.x, spot.y - 14);
    this.showCrack(view, egg);

    const enable = (): void => {
      sprite.setInteractive({ useHandCursor: true, pixelPerfect: true });
      sprite.on('pointerover', () => {
        this.hoverEgg(view, true);
        // Patita Barredora: pasar el mouse (o arrastrar el dedo) por encima lo abre.
        if (this.session.core.canSweep(egg.id)) this.sweepEgg(egg.id);
      });
      sprite.on('pointerout', () => this.hoverEgg(view, false));
      sprite.on('pointerdown', () => this.session.core.tapEgg(egg.id));
    };

    if (!animate) {
      enable();
      return;
    }
    // Cae desde arriba con rebote; la sombra crece a medida que el huevo se acerca al piso.
    sfx().play('egg_drop', { volume: 0.8 });
    sprite.setY(spot.y - EGG_DROP_HEIGHT).setDepth(DEPTH.floating - 1);
    shadow.setScale(0.3);
    this.tweens.add({
      targets: shadow,
      scale: 1,
      duration: EGG_DROP_MS * 0.6,
      ease: 'Quad.easeIn',
    });
    let landed = false;
    this.tweens.add({
      targets: sprite,
      y: spot.y,
      duration: EGG_DROP_MS,
      ease: 'Bounce.easeOut',
      onUpdate: () => {
        // Primer contacto con el fieltro: "toc", polvo y un aplastón del huevo.
        if (landed || sprite.y < spot.y - 0.5) return;
        landed = true;
        this.landEgg(view);
      },
      onComplete: () => {
        sprite.setDepth(spot.y);
        enable();
      },
    });
  }

  /** El aura va detrás del huevo, con el huevo en el mismo lugar dentro de ella. */
  private createAura(egg: Egg, spot: Point, look: EggLook): Phaser.GameObjects.Sprite | null {
    const rarity = getRarity(egg.rarity);
    if (!rarity.aura && eggMoneyMult(egg) <= 1) return null;
    const aura = this.add
      .sprite(spot.x, spot.y, ATLAS.key)
      .setOrigin(0.5, look.auraOriginY)
      .setDepth(spot.y - 0.75)
      .setTint(paletteInt(rarity.aura ? rarity.color : 'gold_3'))
      .play({ key: animKey(look.aura, 'pulse'), startFrame: this.fxRng.int(0, 5) });
    if (rarity.rainbow) this.rainbowAuras.add(aura);
    return aura;
  }

  /** "×5" sobre el huevo gordo y el que cayó durante un Frenesí o una Hora Feliz (juntos, ×25). */
  private createBoost(egg: Egg, spot: Point, look: EggLook): Phaser.GameObjects.BitmapText | null {
    const mult = eggMoneyMult(egg);
    if (mult <= 1) return null;
    const y = spot.y - look.size.h - BOOST_LABEL_GAP;
    return pixelText(this, spot.x, y, `×${mult}`, 'gold_4')
      .setOrigin(0.5, 1)
      .setDepth(spot.y + 0.6);
  }

  private removeAura(view: EggView): void {
    view.boost?.destroy();
    view.boost = null;
    if (!view.aura) return;
    this.rainbowAuras.delete(view.aura);
    view.aura.destroy();
    view.aura = null;
  }

  private landEgg(view: EggView): void {
    view.aura?.setVisible(true);
    view.boost?.setVisible(true);
    sfx().play('egg_bounce');
    this.particles.burst('dust', view.spot.x, view.spot.y - 3, view.fat ? 12 : 4);
    if (view.fat) this.thumpFatEgg(view);
    view.sprite.setScale(view.fat ? 1.35 : 1.2, view.fat ? 0.65 : 0.8);
    this.tweens.add({
      targets: view.sprite,
      scaleX: 1,
      scaleY: 1,
      duration: view.fat ? 320 : 180,
      ease: 'Back.easeOut',
    });
  }

  /** El huevo gordo cae pesado: golpe en la mesa, temblor, estrellas y su cartel. */
  private thumpFatEgg(view: EggView): void {
    const { x, y } = this.eggCenter(view);
    this.particles.burst('star', x, y, 6);
    this.particles.burst('sparkle', x, y, 10, {
      tint: [paletteInt('gold_4'), paletteInt('white')],
    });
    if (this.time.now - this.lastFatThump < FAT_THUMP_GAP_MS) return;
    this.lastFatThump = this.time.now;
    sfx().play('table_thump');
    sfx().play('crit', { volume: 0.7 });
    shake(this, 2, 140);
    const text = t('fx.fatEgg', { mult: FAT_EGG_MULT });
    // Cerca de los bordes el cartel se corre para que entre entero.
    const cx = PMath.Clamp(x, FAT_TEXT_MARGIN, SCREEN.width - FAT_TEXT_MARGIN);
    this.floats.show(text, cx, view.spot.y - view.look.size.h - 14, { color: 'gold_4', scale: 2 });
  }

  private sweepEgg(eggId: number): void {
    const now = this.time.now;
    const s = this.sweep;
    s.streak = now - s.last <= SWEEP_STREAK_MS ? s.streak + 1 : 0;
    s.last = now;
    s.eggId = eggId;
    this.session.core.sweepEgg(eggId);
    s.eggId = -1;
  }

  private hoverEgg(view: EggView, over: boolean): void {
    const s = over ? 1.08 : 1;
    view.sprite.setScale(s);
    view.crack.setScale(s);
  }

  private showCrack(view: EggView, egg: Egg): void {
    const done = getRarity(egg.rarity).taps - egg.tapsLeft;
    if (done <= 0) return;
    view.crack
      .setFrame(frameName(view.look.crack, 'default', Math.min(done, 2) - 1))
      .setVisible(true);
  }

  private onEggDropped({ egg }: GameEvents['egg:dropped']): void {
    if (!this.session.core.state.nextEggMinRarity) this.spendRedChip();
    if (this.gifting) {
      this.gifts.push(egg);
      return;
    }
    if (this.raining) {
      // Lluvia de Huevos: la barra no se llenó; los huevos caen de a uno, escalonados.
      this.time.delayedCall(this.rainIndex++ * RAIN_STAGGER_MS, () => this.showNewEgg(egg));
      return;
    }
    this.barWrapped = true;
    this.showNewEgg(egg);
  }

  /** Dibuja un huevo que acaba de caer (si esperó su turno, puede que el Abrelatas ya lo abriera). */
  private showNewEgg(egg: Egg): void {
    if (!this.session.core.state.eggs.some((e) => e.id === egg.id)) return;
    this.addEgg(egg, true);
    this.updateEggSnapPoint();
    this.updateHint();
  }

  /** Centro del huevo (para soltar partículas desde ahí). */
  private eggCenter(view: EggView): Point {
    return { x: view.spot.x, y: view.spot.y - Math.round(view.look.size.h / 2) + 1 };
  }

  private onEggCracked({ egg }: GameEvents['egg:cracked']): void {
    const view = this.eggs.get(egg.id);
    if (!view) return;
    this.showCrack(view, egg);
    const done = getRarity(egg.rarity).taps - egg.tapsLeft;
    sfx().play(done >= 2 ? 'egg_crack_2' : 'egg_crack_1');
    const color = paletteInt(getRarity(egg.rarity).color);
    const c = this.eggCenter(view);
    this.particles.burst('shell', c.x, c.y, 3, { tint: color });
    this.particles.burst('sparkle', c.x, c.y, 2, { tint: color });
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

  private onCatRevealed(reveal: GameEvents['cat:revealed']): void {
    const { egg } = reveal;
    const view = this.eggs.get(egg.id);
    if (!view) return;
    this.eggs.delete(egg.id);
    removeSnapPoint(`egg_${egg.id}`);
    view.sprite.disableInteractive();
    this.game.events.emit(FX_EVENTS.eggOpened, { eggId: egg.id, x: view.spot.x, y: view.spot.y });
    this.updateEggSnapPoint();
    this.updateHint();

    const tier = revealTier(egg.rarity);
    if (tier.center && needsCard(reveal)) {
      // Se rompe en el centro de la pantalla (UIScene): aquí espera quieto hasta que suba.
      this.waiting.set(egg.id, view);
      return;
    }
    view.crack.setVisible(false);
    this.removeAura(view);

    // El huevo se abre: "pop", humo, cascarón del color de su rareza, destellos y un anillo. Si se
    // abrió barriendo, el pop sube de tono con cada huevo de la barrida.
    const swept = egg.id === this.sweep.eggId;
    const step = Math.min(this.sweep.streak, SWEEP_PITCH_STEPS);
    sfx().play('egg_crack_3', swept ? { pitch: 1 + step * SWEEP_PITCH_STEP } : {});
    if (swept) this.particles.burst('star', view.spot.x, view.spot.y - 20, 1);
    const color = paletteInt(getRarity(egg.rarity).color);
    const c = this.eggCenter(view);
    this.particles.burst('puff', c.x, c.y, 3);
    this.particles.burst('shell', c.x, c.y, 7, { tint: color });
    this.particles.burst('sparkle', c.x, c.y, tier.sparkles, {
      tint: [color, paletteInt('white')],
    });
    this.particles.burst('ring', c.x, c.y, 1, { tint: color });
    // Épico repetido (sin tarjeta): se rompe aquí mismo, con la mitad de su confeti.
    if (tier.confetti > 0)
      this.particles.burst('confetti', c.x, c.y, Math.round(tier.confetti / 2), {
        tint: [color, paletteInt('white')],
      });
    if (tier.shakePx > 0) shake(this, tier.shakePx, 150);

    // Se aplasta, se estira y desaparece.
    this.tweens.killTweensOf(view.sprite);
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
    this.shrinkShadow(view);
  }

  /** Empezó la secuencia de este huevo: su copia ya vuela al centro, así que este desaparece. */
  private liftEgg(eggId: number): void {
    const view = this.waiting.get(eggId);
    if (!view) return;
    this.waiting.delete(eggId);
    this.removeAura(view);
    this.tweens.killTweensOf([view.sprite, view.crack]);
    view.sprite.destroy();
    view.crack.destroy();
    this.shrinkShadow(view);
  }

  private shrinkShadow(view: EggView): void {
    this.tweens.add({
      targets: view.shadow,
      scale: 0,
      duration: 160,
      onComplete: () => view.shadow.destroy(),
    });
  }

  /** El huevo más viejo del piso (al que apuntan la pista y `npm run snap`). */
  private firstEgg(): EggView | undefined {
    let first: EggView | undefined;
    for (const v of this.eggs.values()) if (!first || v.id < first.id) first = v;
    return first;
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
      // A la derecha del huevo apuntándolo con "<", o a la izquierda con ">" si no cabe.
      const first = this.firstEgg() as EggView;
      const right = first.spot.x < SCREEN.width - 140;
      wanted = right
        ? { text: `< ${t('hint.openEgg')}`, x: first.spot.x + 15, originX: 0, dx: 3, dy: 0, y: 0 }
        : { text: `${t('hint.openEgg')} >`, x: first.spot.x - 15, originX: 1, dx: -3, dy: 0, y: 0 };
      wanted.y = first.spot.y - 19;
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
