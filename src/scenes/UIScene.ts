import Decimal from 'break_eternity.js';
import { Scenes, Scene } from 'phaser';
import { ATLAS, PANEL_CORNER, animKey, frameName } from '../../art/assetKeys';
import { RIBBON } from '../../art/sprites/ui';
import { FRONT, SCREEN, STAGE_X } from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import { NEW_CAT_MULT } from '../core/economy';
import type { GameEvents } from '../core/events';
import { createRng, randomSeed, type Rng } from '../core/rng';
import { getCat } from '../data/cats';
import { getRarity } from '../data/rarities';
import { CARD_DESC, CARD_POP_MS, needsCard, revealTier } from '../data/reveal';
import { variantMoneyMult } from '../data/variants';
import {
  markSceneReady,
  registerDebugAction,
  registerSnapPoint,
  removeSnapPoint,
  setSnapClock,
  noteReveal,
} from '../debug/snapHooks';
import { CoinFlight } from '../fx/coinFlight';
import { effectsReduced, flash, shake } from '../fx/effects';
import { coinsForReveal } from '../fx/math';
import { MoneyInFlight } from '../fx/moneyInFlight';
import { Particles } from '../fx/particles';
import { RAINBOW_STEP_MS, rainbowInt, rainbowInts } from '../fx/rainbow';
import { RevealSequence } from '../fx/revealSequence';
import { RollingCounter } from '../fx/rollingCounter';
import { t, tKey, type I18nKey } from '../i18n';
import { getSession, type Session } from '../session';
import { CatdexDrawer } from '../ui/catdex';
import { dimLayer, panel, pixelText } from '../ui/pixel';
import { SettingsDrawer } from '../ui/settingsDrawer';
import { takeSaveNotice } from '../ui/saveDialogs';
import { AbilityBar } from '../ui/abilityBar';
import { AchievementPopups } from '../ui/achievementPopup';
import { BuffBanner } from '../ui/buffBanner';
import { GoldenChipView } from '../ui/goldenChip';
import { showPrize } from '../ui/prizePopup';
import { rewardName, rewardResult } from '../ui/rewardText';
import { Lounge } from '../minigames/lounge';
import { ScratchModal } from '../minigames/scratchModal';
import { DiceModal } from '../minigames/diceModal';
import { RouletteModal } from '../minigames/rouletteModal';
import { BlackjackModal } from '../minigames/blackjackModal';
import { SlotsModal } from '../minigames/slotsModal';
import type { TableModal, TableModalDeps } from '../minigames/tableModal';
import { WheelModal, type WheelClaim } from '../minigames/wheelModal';
import type { TableId } from '../data/minigames';
import { CHIP_PRIZES, WHEEL_SLICES } from '../data/events';
import type { Payment } from '../core/debt';
import { NOTES } from '../data/debt';
import { REBIRTH_GIFT_TABLE } from '../data/rebirth';
import { FIRST_UPGRADE, type Lesson, type LessonId } from '../data/tutorial';
import type { RewardOutcome } from '../core/rewards';
import { CatFeed } from '../ui/catFeed';
import { ShopDrawer } from '../ui/shopDrawer';
import { DebtDialog } from '../ui/debtDialog';
import { isDialogOpen } from '../ui/dialog';
import { isDrawerOpen } from '../ui/drawer';
import { ChipHud } from '../ui/chipHud';
import { RebirthButton } from '../ui/rebirthButton';
import { Tooltip } from '../ui/tooltip';
import { showToast } from '../ui/toast';
import { accessoryForLevel } from '../data/momAccessories';
import { FX_EVENTS } from './fxEvents';
import {
  endRebirthCelebration,
  loungePremierePending,
  pendingRebirthChips,
} from './rebirthCelebration';
import { isGuideTalking, provideStage, provideTarget, type Spot } from './guideLink';
import { listen, restartOnTextsChange } from './listen';

/**
 * HUD superpuesto: dinero, nivel de Mamá, Catdex (📖), Tienda (💰), ajustes (⚙) y la tarjeta de
 * revelación.
 * Corre encima de CasinoScene al mismo tiempo; como está arriba, cuando la tarjeta está abierta su
 * fondo oscurecido recibe los clicks y el escenario de abajo no.
 *
 * El dinero de un gato se "cobra" al cerrar su tarjeta: las monedas vuelan al contador y este sube
 * a medida que llegan. El core ya sumó el dinero al revelarse el gato; el contador muestra
 * `dinero − pendiente` (lo que todavía no llegó volando). Es solo presentación.
 */

const DEPTH = {
  hud: 100,
  chip: 110,
  drawer: 150,
  prize: 160,
  // La Sala VIP tapa el HUD; las ventanas de sus mesas van encima, y por debajo de la revelación: un
  // gato nuevo se ve igual.
  lounge: 1800,
  table: 1900,
  debt: 1950,
  // La revelación: fondo, rayos y el huevo que sube; encima la tarjeta y el banner.
  backdrop: 1990,
  rays: 1994,
  egg: 1997,
  modal: 2000,
  banner: 2050,
  particles: 2100,
  coins: 2200,
  notice: 2300,
  // Guardar, cargar o borrar la partida: su campo de texto es HTML y tapa todo el juego.
  dialog: 2400,
} as const;
const MONEY_PANEL = { x: 4, y: 4, w: 112, h: 22 } as const;
const CARD = { w: 184, h: 216 } as const;
/** Dónde está el "+$X" dentro de la tarjeta (de ahí salen las monedas) y dónde llegan. */
const CARD_MONEY_Y = 81;
const COIN_TARGET = { x: MONEY_PANEL.x + 12, y: MONEY_PANEL.y + 11 } as const;
/** Gatos repetidos (sin tarjeta): pocas monedas, que si barres 20 huevos no tapen la pantalla. */
const QUICK_COINS = 3;
/** Fichas que vuelan de Mamá al contador al renacer: una cada ~10 fichas, entre 1 y 30. */
const REBIRTH_CHIPS = {
  perSprite: 10,
  max: 30,
  reduced: 10,
  fromAboveMom: 92,
  vipDelayMs: 450,
} as const;
/** Monedas que vuelan del contador a la Tienda al comprar. */
const SHOP_COINS = 5;
/** Desde cuántas monedas suena la "lluvia de monedas" en vez de solo los cling sueltos. */
const COINS_MANY = 10;
/** Cada moneda que llega suena un poco más aguda (hasta un tope). */
const COIN_PITCH_STEP = 0.04;
const COIN_PITCH_STEPS = 10;
/** Colores del confeti de la subida de nivel. */
const CONFETTI: readonly PaletteName[] = [
  'gold_3',
  'rare_mythic',
  'rare_special',
  'rare_uncommon',
  'neon_orange',
  'cream',
];
/**
 * La tarjeta se queda hasta que hagas click (decidido 2026-12-05). Durante este rato los clicks no
 * la cierran: así, si venías clickeando rápido, no la cierras sin haberla visto.
 */
const CARD_CLOSE_GUARD_MS = 350;

type Reveal = GameEvents['cat:revealed'];

const WHEEL_SLICE_ICONS = WHEEL_SLICES.map((s) => s.icon);

/** Tras el "pop" de la tarjeta, el gato da un saltito; el brillo de la variante llega después. */
const CAT_HOP_AT_MS = 120;
const VARIANT_SHINE_AT_MS = 300;

/** Una tarjeta por mostrar; si ese gato hizo subir de nivel a Mamá, se festeja al cobrarlo. */
interface CardItem {
  reveal: Reveal;
  levelUp: number | null;
}

/** Monedas que vuelan de un Botín al contador. */
const LOOT_COINS = 12;
/** Monedas que vuelan a la deuda: al abonar una parte y al terminar un pagaré. */
const DEBT_COINS = { part: 6, done: 14 } as const;
const DEBT_CHIPS_MAX = 16;
/** Monedas de una apuesta, y cuántas vuelven según lo que paga la jugada. */
const BET_COINS = 5;
const TABLE_COINS = { base: 5, perMult: 1.5, max: 30 } as const;
/** Pausa antes de abrir la Rueda tras ganar un giro (para ver el estallido de la ficha). */
const WHEEL_OPEN_DELAY_MS = 650;
/** Cada cuántos niveles (los que ve el jugador) hay cartel de hito de Mamá. */
const MOM_MILESTONE_EVERY = 10;

/** Avisos que se muestran una sola vez por sesión, aunque la escena se reinicie. */
let loadProblemShown = false;
/** Avisos del guardado por mostrar. Esperan a que el Crupier termine de hablar: su cuadro los taparía. */
const saveWarnings: { text: I18nKey; color: PaletteName }[] = [];
const WARNING_CHECK_MS = 600;
/** Los avisos del guardado se quedan más que los demás: son para leerlos con calma. */
const WARNING_MS = 8000;
const LOAD_PROBLEM_TEXT = {
  mainCorrupt: 'save.backupLoaded',
  allCorrupt: 'save.allCorrupt',
  blocked: 'save.blocked',
} as const;
let saveFailHooked = false;

export class UIScene extends Scene {
  private session!: Session;
  private counter!: RollingCounter;
  private moneyText!: Phaser.GameObjects.BitmapText;
  private levelText!: Phaser.GameObjects.BitmapText;
  private fxRng!: Rng;
  private particles!: Particles;
  private coins!: CoinFlight;
  private coinIcon!: Phaser.GameObjects.Sprite;
  private queue: CardItem[] = [];
  private current: CardItem | null = null;
  private card: Phaser.GameObjects.GameObject[] = [];
  /** Dinero de gatos ya revelados cuyas monedas todavía no llegaron al contador. */
  private readonly pending = new MoneyInFlight();
  private sequence!: RevealSequence;
  /** Hay una revelación en curso (secuencia o tarjeta abierta): las demás esperan en la cola. */
  private busy = false;
  /** Dónde estaba cada huevo recién abierto (lo avisa CasinoScene): de ahí sube al centro. */
  private eggSpots = new Map<number, { x: number; y: number }>();
  private catdex!: CatdexDrawer;
  private shop!: ShopDrawer;
  private abilities!: AbilityBar;
  private feed!: CatFeed;
  private buffBanner!: BuffBanner;
  private chip!: GoldenChipView;
  private wheel!: WheelModal;
  private notices!: AchievementPopups;
  /** El Crupier tiene algo que explicar y solo falta que pase el cartel de ahora. */
  private guideWaitsNotice = false;
  private tables!: Record<TableId, TableModal>;
  private lounge!: Lounge;
  private debt!: DebtDialog;
  private moneyPanel!: ReturnType<typeof panel>;
  private wheelTimer: Phaser.Time.TimerEvent | null = null;
  private rebirth!: RebirthButton;
  private chipHud!: ChipHud;
  private chipFlight!: CoinFlight;

  constructor() {
    super('UI');
  }

  /** Cada frame: la pausa, la espera de las habilidades, la cuenta de los buffs y la Sala VIP. */
  override update(): void {
    // El reloj se congela desde que empieza una revelación hasta cobrar la tarjeta, y con la Rueda.
    // Mientras habla el Crupier del tutorial también, y los carteles esperan.
    this.session.core.freezeTime(this.busy || this.wheel.isOpen || isGuideTalking());
    this.notices.hold(isGuideTalking() || this.guideWaitsNotice);
    this.guideWaitsNotice = false;
    this.abilities.update();
    this.buffBanner.update(this.card.length > 0 || this.wheel.isOpen);
    this.chip.update();
    this.lounge.update();
    this.catdex.update();
  }

  create(): void {
    this.session = getSession();
    this.fxRng = createRng(randomSeed());
    this.queue = [];
    this.current = null;
    this.card = [];
    this.pending.reset();
    this.busy = false;
    this.eggSpots = new Map();
    this.wheelTimer = null;

    this.createMoneyHud();
    new SettingsDrawer(this, this.session, DEPTH.drawer, DEPTH.dialog, () => this.openMenu());
    this.catdex = new CatdexDrawer(this, this.session, DEPTH.drawer);
    this.particles = new Particles(this, this.fxRng, DEPTH.particles);
    this.coins = new CoinFlight(this, this.fxRng, DEPTH.coins);
    this.shop = new ShopDrawer(this, this.session, DEPTH.drawer, {
      onBought: (at) => this.onShopBought(at),
    });
    this.chipHud = new ChipHud(this, this.session, DEPTH.hud, pendingRebirthChips());
    this.chipFlight = new CoinFlight(this, this.fxRng, DEPTH.coins, animKey('lucky_chip', 'spin'));
    this.rebirth = new RebirthButton(
      this,
      this.session,
      DEPTH.drawer,
      () => this.openSalon(),
      (chips) => this.onRebirthReady(chips),
    );
    this.sequence = new RevealSequence(this, this.particles, this.fxRng, DEPTH);
    this.feed = new CatFeed(this, this.session, DEPTH.hud, this.particles);
    this.abilities = new AbilityBar(
      this,
      this.session,
      DEPTH.hud,
      this.particles,
      new Tooltip(this, DEPTH.hud + 1),
    );
    this.buffBanner = new BuffBanner(this, this.session, DEPTH.hud, DEPTH.banner);
    this.chip = new GoldenChipView(this, this.session, DEPTH.chip, this.particles, this.fxRng);
    this.wheel = new WheelModal(this, this.session, DEPTH.modal, this.particles, this.fxRng, (c) =>
      this.onWheelClaimed(c),
    );
    const tableDeps: TableModalDeps = {
      scene: this,
      session: this.session,
      depth: DEPTH.table,
      particles: this.particles,
      rng: this.fxRng,
      covered: () => this.busy,
      onToggle: (open) => {
        this.raiseMoney();
        // Si mientras tanto se ganó un giro, la Rueda espera a que cierres la mesa.
        if (!open) this.openWheelSoon(WHEEL_OPEN_DELAY_MS);
      },
      onBet: (at) => this.coins.fly(COIN_TARGET, at, BET_COINS, () => undefined),
      onPaid: (result, at, mult) => {
        const n = Math.round(TABLE_COINS.base + mult * TABLE_COINS.perMult);
        this.payOut(result.payout, at, Math.min(TABLE_COINS.max, n));
      },
    };
    this.tables = {
      scratch: new ScratchModal(tableDeps),
      slots: new SlotsModal(tableDeps),
      dice: new DiceModal(tableDeps),
      roulette: new RouletteModal(tableDeps),
      blackjack: new BlackjackModal(tableDeps),
    };
    this.lounge = new Lounge({
      scene: this,
      session: this.session,
      depth: DEPTH.lounge,
      particles: this.particles,
      rng: this.fxRng,
      onToggle: () => this.raiseMoney(),
      onPlay: (id) => this.openTable(id),
      onShop: () => this.openSalon(),
      newTable: loungePremierePending() ? REBIRTH_GIFT_TABLE : null,
      covered: () => this.tableOpen || this.wheel.isOpen || this.busy,
    });
    this.debt = new DebtDialog(
      this,
      this.session,
      DEPTH.debt,
      (payment, at) => this.onDebtPaid(payment, at),
      () => this.raiseMoney(),
    );
    this.notices = new AchievementPopups(this, DEPTH.notice, this.particles, (count) => ({
      icon: 'icon_trophy',
      title: t('achievements.unlocked'),
      name: t('achievements.many', { n: count }),
      detail: t('achievements.bonusTotal', { pct: this.achievementPct() }),
    }));

    const onEggOpened = (e: { eggId: number; x: number; y: number }): void => {
      this.eggSpots.set(e.eggId, { x: e.x, y: e.y });
    };
    const onRebirthRevealed = (e: { chips: number }): void => this.onRebirthRevealed(e.chips);
    const onOpenLounge = (): void => {
      if (!this.tableOpen && !this.wheel.isOpen && !this.busy) this.lounge.enter();
    };
    const onLoungeOpened = (): void => this.onLoungeOpened();
    const onOpenDebt = (): void => {
      if (!this.tableOpen && !this.wheel.isOpen && !this.busy && !isDialogOpen()) this.debt.show();
    };
    const onLockBroken = (e: { note: number; x: number; y: number }): void => this.onLockBroken(e);
    this.game.events.on(FX_EVENTS.openDebt, onOpenDebt);
    this.game.events.on(FX_EVENTS.lockBroken, onLockBroken);
    this.game.events.on(FX_EVENTS.openLounge, onOpenLounge);
    this.game.events.on(FX_EVENTS.loungeOpened, onLoungeOpened);
    this.game.events.on(FX_EVENTS.eggOpened, onEggOpened);
    this.game.events.on(FX_EVENTS.rebirthRevealed, onRebirthRevealed);
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      this.session.core.freezeTime(false);
      this.game.events.off(FX_EVENTS.openDebt, onOpenDebt);
      this.game.events.off(FX_EVENTS.lockBroken, onLockBroken);
      this.game.events.off(FX_EVENTS.openLounge, onOpenLounge);
      this.game.events.off(FX_EVENTS.loungeOpened, onLoungeOpened);
      this.game.events.off(FX_EVENTS.eggOpened, onEggOpened);
      this.game.events.off(FX_EVENTS.rebirthRevealed, onRebirthRevealed);
    });

    const bus = this.session.core.events;
    listen(this, bus, 'money:changed', (e) => {
      this.onMoneyChanged(e);
      this.shop.refresh();
      this.debt.refresh();
    });
    for (const name of ['upgrade:bought', 'ability:bought', 'ability:ready'] as const) {
      listen(this, bus, name, () => this.shop.refresh());
    }
    listen(this, bus, 'ability:bought', (e) => this.abilities.onBought(e));
    listen(this, bus, 'ability:ready', (e) => this.abilities.onReady(e));
    listen(this, bus, 'mom:levelUp', (e) => this.onLevelUp(e));
    listen(this, bus, 'cat:revealed', (e) => {
      this.onCatRevealed(e);
      this.catdex.refresh();
      // Con una tarjeta por delante, el avance (y el aviso de renacer) espera a que la cierres.
      if (!this.busy) this.rebirth.refresh();
    });
    listen(this, bus, 'vip:bought', () => {
      this.rebirth.refresh();
      this.chipHud.refresh();
      this.shop.refresh();
    });
    listen(this, bus, 'chip:spawned', (e) => this.chip.onSpawned(e));
    listen(this, bus, 'chip:expired', (e) => this.chip.onExpired(e));
    listen(this, bus, 'chip:collected', (e) => this.onChipCollected(e));
    listen(this, bus, 'wheel:spinGranted', () => this.openWheelSoon(WHEEL_OPEN_DELAY_MS));
    // El Crupier regaló una jugada: se abre su mesa, como la Rueda con los giros.
    listen(this, bus, 'table:freePlay', (e) =>
      this.time.delayedCall(WHEEL_OPEN_DELAY_MS, () => this.openTable(e.table)),
    );
    // El core avisa del pago antes de sumarlo: el contador lo muestra cuando llegan las monedas.
    listen(this, bus, 'table:paid', (e) => {
      this.pending.add(e.payout);
    });
    listen(this, bus, 'buff:started', (e) => {
      if (e.refreshed) this.buffBanner.bump(e.buff.source);
    });
    listen(this, bus, 'achievement:unlocked', (e) => this.onAchievement(e));
    listen(this, bus, 'state:replaced', () => this.scene.restart());
    // Después del final hay un gato nuevo en el Catdex y un botón más en Ajustes.
    listen(this, bus, 'ending:seen', () => this.scene.restart());
    restartOnTextsChange(this);

    this.provideGuide();
    this.showStartupWarnings();
    // Un giro sin usar de antes de recargar: la Rueda vuelve a abrirse (no en medio del renacer).
    if (pendingRebirthChips() === 0) {
      this.openWheelSoon(900);
      // Una jugada pagada y sin cobrar (una tarjeta, una tirada, un doble): se sigue donde quedó.
      const { state } = this.session.core;
      const pending = (['scratch', 'slots', 'dice', 'roulette', 'blackjack'] as const).find(
        (id) => state[id] !== null,
      );
      if (pending) this.time.delayedCall(600, () => this.openTable(pending));
    }
    // El reloj del juego entero, no el de esta escena: durante la intro ella duerme.
    setSnapClock(() => this.game.loop.now);
    registerDebugAction('menu', () => this.openMenu());
    markSceneReady(this.scene.key);
  }

  /** El menú se pone encima, pausa el juego y lo cierra; al volver, se arma otra vez con la partida guardada. */
  private openMenu(): void {
    this.session.save();
    if (!this.scene.isActive('Menu')) this.scene.launch('Menu');
  }

  // ---- El Crupier del tutorial ------------------------------------------------------------------

  /** Le dice al tutorial dónde está cada cosa y cuándo la pantalla está libre (guideLink.ts). */
  private provideGuide(): void {
    const around = (r: Omit<Spot, 'shape'>, m = 4): Spot => ({
      x: r.x - m,
      y: r.y - m,
      w: r.w + m * 2,
      h: r.h + m * 2,
      shape: 'box',
    });
    // Con monedas en el aire, el contador todavía no muestra lo que ganaste.
    const settled = (): boolean => this.pending.settled;
    provideTarget(this, 'money', () => (settled() ? around(MONEY_PANEL) : null));
    provideTarget(this, 'shop', () => (settled() ? around(this.shop.buttonRect()) : null));
    provideTarget(this, 'firstUpgrade', () => {
      const row = this.shop.rowRect(FIRST_UPGRADE);
      return row && around(row);
    });
    provideTarget(this, 'rebirth', () => around(this.rebirth.rect()));
    provideStage(this, (lesson) => this.isStageFree(lesson));
  }

  /** ¿El Crupier puede aparecer? Nada encima del escenario ni nadie de visita. */
  private isStageFree(lesson: Lesson): boolean {
    const { core } = this.session;
    const { freeSpins, wheelResult } = core.state;
    const drawer = lesson.overShop
      ? isDrawerOpen('catdex') || isDrawerOpen('settings')
      : isDrawerOpen();
    // La intro y el final cuentan aunque ya se estén esfumando: el Crupier espera a que se vea el casino.
    const covered =
      this.busy ||
      this.wheel.isOpen ||
      this.tableOpen ||
      this.lounge.isOpen ||
      this.scene.isActive('Menu') ||
      this.scene.isActive('Intro') ||
      this.scene.isActive('Ending');
    const wheelComing = freeSpins > 0 || wheelResult !== null;
    const visitor = core.activeChip() !== null || core.activeDealer() !== null;
    const clear =
      !covered &&
      !drawer &&
      !wheelComing &&
      !visitor &&
      !isDialogOpen() &&
      pendingRebirthChips() === 0;
    // Espera a que pase el cartel que está en pantalla, pero no toda la fila: esa va después de él.
    this.guideWaitsNotice = clear;
    return clear && !this.notices.isShowing;
  }

  /** ¿Lo va a explicar el Crupier? Entonces sobra el cartel. */
  private guideWillTell(id: LessonId): boolean {
    return !this.session.core.state.lessons.includes(id);
  }

  // ---- Dinero y nivel -------------------------------------------------------------------------

  private createMoneyHud(): void {
    const { x, y, w, h } = MONEY_PANEL;
    this.moneyPanel = panel(this, x, y, w, h).setDepth(DEPTH.hud);
    this.coinIcon = this.add
      .sprite(x + 12, y + 11, ATLAS.key)
      .setDepth(DEPTH.hud)
      .play(animKey('coin', 'spin'));
    this.moneyText = pixelText(this, x + 20, y + 5, '', 'gold_3').setDepth(DEPTH.hud);
    const state = this.session.core.state;
    this.counter = new RollingCounter(
      this,
      this.moneyText,
      (v) => this.session.money(v),
      state.money,
    );

    this.levelText = pixelText(this, x + 4, y + h + 3, '', 'cream').setDepth(DEPTH.hud);
    this.setLevel(state.momLevel);
  }

  /**
   * Compra en la Tienda: unas monedas salen del contador y vuelan a la fila de lo comprado (el
   * contador ya bajó solo, con el evento de dinero), y ahí estallan unos destellos.
   */
  private onShopBought(at: { x: number; y: number }): void {
    this.coins.fly(COIN_TARGET, at, SHOP_COINS, (_i, last) => {
      if (!last) return;
      this.particles.burst('sparkle', at.x, at.y, 6, { tint: paletteInt('gold_4') });
    });
  }

  // ---- La deuda --------------------------------------------------------------------------------

  /** Se abonó: las monedas van del contador a la barra. Las fichas del premio llegan al caer el candado. */
  private onDebtPaid({ completed }: Payment, at: { x: number; y: number }): void {
    const n = completed.length > 0 ? DEBT_COINS.done : DEBT_COINS.part;
    this.coins.fly(COIN_TARGET, at, n, (i) => {
      sfx().play('coin', { pitch: 0.8 + i * COIN_PITCH_STEP, volume: 0.7, vary: false });
    });
    this.chipHud.expect(completed.reduce((sum, c) => sum + c.chips, 0));
  }

  /** Cayó un candado de la salida: de ahí salen volando las fichas de su pagaré. */
  private onLockBroken({ note, x, y }: { note: number; x: number; y: number }): void {
    const chips = NOTES[note - 1]?.chips ?? 0;
    if (chips === 0) return;
    const count = Math.min(
      DEBT_CHIPS_MAX,
      Math.max(1, Math.round(chips / REBIRTH_CHIPS.perSprite)),
    );
    let landed = 0;
    this.chipFlight.fly({ x, y }, this.chipHud.target, count, (_i, last) => {
      landed++;
      sfx().play('chip_drop', { pitch: 1 + landed * COIN_PITCH_STEP, vary: false });
      const per = chips / count;
      if (last) this.chipHud.settle();
      else this.chipHud.land(Math.floor(per * landed) - Math.floor(per * (landed - 1)));
    });
  }

  // ---- Renacer -------------------------------------------------------------------------------

  /** El botón ♻: el Árbol Cósmico se abre encima de todo (el juego sigue corriendo atrás). */
  private openSalon(): void {
    if (this.scene.isActive('Vip')) return;
    sfx().play('click_pop', { pitch: 1.4, vary: false });
    this.scene.launch('Vip');
  }

  /** El canje llegó al mínimo: un cartel lo cuenta (el botón ya soltó su candado y late). */
  private onRebirthReady(chips: number): void {
    const first = this.session.core.state.stats.rebirths === 0;
    if (first && this.guideWillTell('rebirth')) return;
    this.notices.push({
      icon: 'icon_rebirth',
      title: t('rebirth.ready'),
      name: t('rebirth.readyChips', { n: this.session.number(chips) }),
      detail: first ? t('rebirth.readyFirst') : t('rebirth.readyAgain'),
      first: true,
    });
  }

  /** La puerta de la Sala VIP se abrió por primera vez: qué hay adentro. */
  private onLoungeOpened(): void {
    if (this.session.core.tableStatus(REBIRTH_GIFT_TABLE).freePlays <= 0) return;
    if (this.guideWillTell('lounge')) return;
    this.notices.push({
      icon: 'vip_scratch_table',
      title: t('lounge.gift'),
      name: t('vip.scratch_table.name'),
      detail: t('lounge.giftDetail'),
      first: true,
    });
  }

  /**
   * El oro se retiró: las fichas del canje vuelan de Mamá al contador (cada una suma y hace
   * "clac", cada vez más agudo) y después se abre el Árbol Cósmico.
   */
  private onRebirthRevealed(chips: number): void {
    const from = { x: FRONT.mom.x, y: FRONT.mom.y - REBIRTH_CHIPS.fromAboveMom };
    const max = effectsReduced() ? REBIRTH_CHIPS.reduced : REBIRTH_CHIPS.max;
    const count = Math.max(1, Math.min(max, Math.round(chips / REBIRTH_CHIPS.perSprite)));
    const per = chips / count;
    let landed = 0;
    this.chipFlight.fly(from, this.chipHud.target, count, (_i, last) => {
      landed++;
      sfx().play('chip_drop', {
        pitch: 1 + Math.min(landed, COIN_PITCH_STEPS) * COIN_PITCH_STEP,
        vary: false,
      });
      if (!last) {
        this.chipHud.land(Math.floor(per * landed) - Math.floor(per * (landed - 1)));
        return;
      }
      endRebirthCelebration();
      this.chipHud.settle();
      const at = this.chipHud.target;
      this.particles.burst('sparkle', at.x, at.y, 8, { tint: paletteInt('gold_4') });
      this.time.delayedCall(REBIRTH_CHIPS.vipDelayMs, () => this.openSalon());
    });
  }

  /** En el core el nivel empieza en 0 (así lo usan las fórmulas); al jugador se le muestra desde 1. */
  private setLevel(level: number): void {
    this.levelText.setText(t('hud.momLevel', { level: this.session.number(level + 1) }));
  }

  /** Lo que muestra el contador: el dinero menos lo que todavía viene volando. */
  private shownMoney(): Decimal {
    return this.session.core.state.money.sub(this.pending.amount);
  }

  private onMoneyChanged(_: GameEvents['money:changed']): void {
    this.counter.setValue(this.shownMoney());
  }

  /** La subida de nivel se festeja al cobrar el gato que la causó (no debajo de la tarjeta). */
  private onLevelUp({ level }: GameEvents['mom:levelUp']): void {
    const owner = this.queue[this.queue.length - 1] ?? this.current;
    if (owner) owner.levelUp = level;
    else this.celebrateLevel(level);
  }

  private celebrateLevel(level: number): void {
    this.setLevel(level);
    this.levelText.setTint(paletteInt('gold_3'));
    this.pop(this.levelText, 1.4, () => this.levelText.setTint(paletteInt('cream')));
    sfx().play('level_up', { vary: false });
    flash(this, 160, 'gold_4');
    this.particles.burst('confetti', STAGE_X, FRONT.mom.y - 90, 24, {
      tint: CONFETTI.map((c) => paletteInt(c)),
    });
    this.game.events.emit(FX_EVENTS.momLevelUp, { level });
    // Hito: "¡Nivel de Mamá 10!" (y 20, 30...).
    if ((level + 1) % MOM_MILESTONE_EVERY === 0) {
      this.notices.push({
        icon: 'reward_frenzy',
        title: t('milestone.title'),
        name: t('milestone.momLevel', { level: this.session.number(level + 1) }),
        detail: t('milestone.momLevelDetail'),
      });
    }
    // Cada 5 niveles Mamá estrena accesorio (CasinoScene se lo pone): aquí, el aviso.
    const accessory = accessoryForLevel(level + 1);
    if (accessory && accessory.level === level + 1) {
      const name = tKey(`momAccessory.${accessory.id}`);
      showToast(this, t('fx.newAccessory', { name }), 'gold_3');
    }
  }

  private pop(
    obj: Phaser.GameObjects.BitmapText | Phaser.GameObjects.Sprite,
    scale = 1.25,
    then?: () => void,
  ): void {
    this.tweens.killTweensOf(obj);
    obj.setScale(1);
    this.tweens.add({
      targets: obj,
      scale,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        obj.setScale(1);
        then?.();
      },
    });
  }

  /** Cobrar la tarjeta: las monedas salen del "+$X" de la tarjeta. */
  private collect(item: CardItem): void {
    const { rarity, variant, money } = item.reveal;
    const from = { x: SCREEN.width / 2, y: SCREEN.height / 2 + CARD_MONEY_Y };
    const blast = revealTier(rarity).counterBlast;
    this.payOut(money, from, coinsForReveal(rarity, variant), blast, () => {
      if (item.levelUp !== null) this.celebrateLevel(item.levelUp);
    });
  }

  /**
   * Las monedas vuelan de `from` al contador. Cada una suma su parte y suena "cling" (un poco más
   * agudo cada vez); la última suma lo que falte.
   */
  private payOut(
    money: Decimal,
    from: { x: number; y: number },
    n: number,
    blast = false,
    then?: () => void,
  ) {
    const before = this.shownMoney();
    const share = money.div(n);
    let released = new Decimal(0);
    if (n >= COINS_MANY) sfx().play('coins_many');
    this.coins.fly(from, COIN_TARGET, n, (i, last) => {
      const part = last ? money.sub(released) : share;
      released = released.add(part);
      this.pending.land(part);
      this.counter.setValue(this.shownMoney());
      sfx().play('coin', {
        pitch: 1 + Math.min(i, COIN_PITCH_STEPS) * COIN_PITCH_STEP,
        volume: 0.8,
      });
      this.pop(this.coinIcon, 1.3);
      if (!last) return;
      // Un salto grande (más de la mitad de lo que tenías) se nota: escala y brillo.
      if (money.gt(before.mul(0.5))) {
        this.moneyText.setTint(paletteInt('gold_4'));
        this.pop(this.moneyText, 1.35, () => this.moneyText.setTint(paletteInt('gold_3')));
        this.particles.burst('sparkle', COIN_TARGET.x, COIN_TARGET.y, 5, {
          tint: paletteInt('gold_4'),
        });
      }
      if (blast) this.blastCounter();
      then?.();
    });
  }

  /** Cósmico: el contador de dinero "explota" (crece mucho, brilla y suelta destellos). */
  private blastCounter(): void {
    const text = this.moneyText;
    this.tweens.killTweensOf(text);
    text.setScale(1).setTint(paletteInt('white'));
    this.tweens.add({
      targets: text,
      scale: 2,
      duration: 140,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => text.setScale(1).setTint(paletteInt('gold_3')),
    });
    this.particles.burst('sparkle', COIN_TARGET.x + 30, COIN_TARGET.y, 24, {
      tint: rainbowInts(),
    });
    this.particles.burst('confetti', COIN_TARGET.x + 30, COIN_TARGET.y, 20, {
      tint: rainbowInts(),
    });
    flash(this, 120, 'gold_4');
    shake(this, 3, 220);
  }

  // ---- Revelación y tarjeta -------------------------------------------------------------------

  private onCatRevealed(reveal: Reveal): void {
    this.pending.add(reveal.money);
    noteReveal(needsCard(reveal));
    if (!needsCard(reveal)) {
      // Repetido: sin tarjeta, a la columna de últimos gatos (al próximo frame, cuando CasinoScene
      // ya avisó dónde estaba el huevo).
      this.time.delayedCall(0, () => this.quickReveal(reveal));
      return;
    }
    this.queue.push({ reveal, levelUp: null });
    if (this.busy) return;
    this.busy = true;
    // Al próximo frame: así CasinoScene ya avisó dónde estaba el huevo.
    this.time.delayedCall(0, () => this.startNext());
  }

  /** Gato repetido: entra en la columna y las monedas vuelan desde el huevo, sin parar el juego. */
  private quickReveal(reveal: Reveal): void {
    const from = this.eggSpots.get(reveal.egg.id) ?? { x: STAGE_X, y: FRONT.mom.y };
    this.eggSpots.delete(reveal.egg.id);
    this.feed.add(reveal);
    // El Común ya suena con el "pop" del huevo; de ahí para arriba, su sonido, más bajito.
    if (reveal.rarity !== 'common') sfx().play(revealTier(reveal.rarity).sound, { volume: 0.6 });
    const n = Math.min(QUICK_COINS, coinsForReveal(reveal.rarity, reveal.variant));
    this.payOut(reveal.money, { x: from.x, y: from.y - 14 }, n);
  }

  /** Arranca la secuencia del próximo gato de la cola (o se queda libre si no hay). */
  private startNext(): void {
    const item = this.queue.shift();
    if (!item) {
      this.busy = false;
      this.rebirth.refresh();
      // Si se ganó un giro mientras había tarjetas, la Rueda se abre ahora.
      this.openWheelSoon(300);
      return;
    }
    this.busy = true;
    this.current = item;
    const { egg, rarity } = item.reveal;
    const from = this.eggSpots.get(egg.id) ?? null;
    this.eggSpots.delete(egg.id);
    this.sequence.play(rarity, item.reveal.egg.fat, from, () => this.showCard(item));
    this.game.events.emit(FX_EVENTS.eggLifted, { eggId: egg.id });
  }

  private showCard(item: CardItem): void {
    const { reveal } = item;
    const rarity = getRarity(reveal.rarity);
    const tier = revealTier(reveal.rarity);
    const cat = getCat(reveal.catId);
    const cx = SCREEN.width / 2;
    const cy = SCREEN.height / 2;
    const { w, h } = CARD;
    const top = -h / 2;

    // Lo que recibe el click para cobrar: el tramado oscuro o, si la secuencia ya puso su fondo
    // (negro, galaxia...), una capa invisible para no oscurecerlo otra vez.
    const catcher: Phaser.GameObjects.Zone | Phaser.GameObjects.Rectangle = this.sequence
      .hasBackdrop
      ? this.add.zone(0, 0, SCREEN.width, SCREEN.height).setOrigin(0, 0)
      : dimLayer(this);
    catcher.setDepth(DEPTH.modal).setInteractive();

    const box = this.add.container(cx, cy).setDepth(DEPTH.modal + 1);
    // Marco interior del color de la rareza.
    const border = this.add
      .rectangle(-w / 2 + PANEL_CORNER - 1, top + PANEL_CORNER - 1, w - 10, h - 10)
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt(rarity.color));
    const title = pixelText(
      this,
      0,
      top + 8,
      t(`rarityShout.${reveal.rarity}`),
      rarity.color,
      2,
    ).setOrigin(0.5, 0);
    box.add([panel(this, -w / 2, top, w, h), border, title]);

    // Línea bajo el título: la variante (si salió dorado u holo).
    if (reveal.variant !== 'normal') {
      const mult = variantMoneyMult(reveal.variant);
      const color: PaletteName = reveal.variant === 'golden' ? 'gold_3' : 'rare_special';
      box.add(
        pixelText(this, 0, top + 34, t(`variant.${reveal.variant}`, { mult }), color).setOrigin(
          0.5,
          0,
        ),
      );
    }

    // El gato, a 2× como "zoom" de premio. Dorado y holo son animaciones propias de cada gato
    // (las genera `npm run art`). Sin dibujo: la silueta "?" del color de su rareza.
    const sprite = this.add.sprite(0, -20, ATLAS.key).setScale(2);
    if (cat?.sprite) {
      sprite.play(animKey(cat.sprite, reveal.variant === 'normal' ? 'idle' : reveal.variant));
    } else {
      sprite.play(animKey('cat_unknown', 'idle')).setTint(paletteInt(rarity.color));
    }
    box.add(sprite);

    const name = pixelText(this, 0, 30, cat ? tKey(cat.nameKey) : reveal.catId, 'cream').setOrigin(
      0.5,
      0,
    );
    const desc = pixelText(this, 0, 45, cat ? tKey(cat.descKey) : '', 'grey_2')
      .setMaxWidth(CARD_DESC.width)
      .setCenterAlign()
      .setOrigin(0.5, 0);
    box.add([name, desc]);

    // "+$X" con la moneda, centrados juntos.
    const money = pixelText(this, 0, 75, `+${this.session.money(reveal.money)}`, 'gold_3');
    const coinW = 8;
    const left = -Math.round((coinW + 3 + money.width) / 2);
    money.setX(left + coinW + 3);
    const coin = this.add.sprite(left, 77, ATLAS.key).setOrigin(0, 0).play(animKey('coin', 'spin'));
    box.add([coin, money]);

    // Dentro de la tarjeta: debajo quedaría encima del texto de la barra.
    box.add(pixelText(this, 0, h / 2 - 18, t('reveal.close'), 'grey_1').setOrigin(0.5, 0));

    if (reveal.isNew) {
      // La cinta entra de golpe un instante después, con destellos.
      const ribbon = this.newRibbon(-w / 2 + 4, top - 6).setScale(0);
      box.add(ribbon);
      this.tweens.add({
        targets: ribbon,
        scale: 1,
        delay: 220,
        duration: 240,
        ease: 'Back.easeOut',
        onStart: () => {
          // En las rarezas altas la fanfarria ya sonó al romperse el huevo; aquí suma el "¡nuevo!".
          if (tier.center) sfx().play('reveal_new', { vary: false, volume: 0.8 });
          this.particles.burst('sparkle', cx - w / 2 + 24, cy + top + 2, 6, {
            tint: [paletteInt('gold_4'), paletteInt('white')],
          });
        },
      });
    }
    if (!tier.center) {
      sfx().play(reveal.isNew ? 'reveal_new' : tier.sound, { vary: false });
      const tints = rarity.rainbow
        ? rainbowInts()
        : [paletteInt(rarity.color), paletteInt('white')];
      this.particles.burst('sparkle', cx, cy - 20, 8, { tint: tints });
    }

    // Colores que ciclan: título y marco del Cósmico.
    let step = 0;
    const rainbow = this.time.addEvent({
      delay: RAINBOW_STEP_MS,
      loop: true,
      callback: () => {
        if (!rarity.rainbow) return;
        step++;
        title.setTint(rainbowInt(step));
        border.setStrokeStyle(1, rainbowInt(step + 3));
      },
    });

    // "Pop": la tarjeta aparece desde chica con un rebote (más grande en las rarezas altas).
    box.setScale(tier.center ? 0.2 : 0.5);
    this.tweens.add({
      targets: box,
      scale: 1,
      duration: CARD_POP_MS,
      ease: tier.center ? 'Back.easeOut(2.2)' : 'Back.easeOut',
    });
    this.time.delayedCall(CARD_POP_MS + CAT_HOP_AT_MS, () => this.hop(sprite, tier.center));
    if (reveal.variant !== 'normal') {
      this.time.delayedCall(VARIANT_SHINE_AT_MS, () => {
        sfx().play('variant_shine', { vary: false });
        const tint =
          reveal.variant === 'golden'
            ? [paletteInt('gold_3'), paletteInt('gold_4'), paletteInt('white')]
            : rainbowInts();
        this.particles.burst('sparkle', cx, cy - 20, 12, { tint });
      });
    }

    this.card = [catcher, box];
    const openedAt = this.time.now;
    catcher.on('pointerdown', () => {
      if (this.time.now - openedAt < CARD_CLOSE_GUARD_MS) return;
      rainbow.remove();
      for (const obj of this.card) obj.destroy();
      this.card = [];
      this.current = null;
      removeSnapPoint('card');
      this.collect(item);
      this.sequence.finish();
      this.startNext();
    });
    registerSnapPoint('card', cx, cy);
  }

  /** El gato reacciona al aparecer: un saltito con estirón (más alto si es una rareza alta). */
  private hop(sprite: Phaser.GameObjects.Sprite, big: boolean): void {
    if (!sprite.active) return;
    const y = sprite.y;
    this.tweens.chain({
      targets: sprite,
      tweens: [
        { y: y - (big ? 10 : 6), scaleX: 1.8, scaleY: 2.25, duration: 110, ease: 'Quad.easeOut' },
        { y, scaleX: 2, scaleY: 2, duration: 220, ease: 'Bounce.easeOut' },
      ],
    });
  }

  /** Cinta de terciopelo con "¡NUEVO!" en la esquina de la tarjeta (se estira al texto). */
  private newRibbon(x: number, y: number): Phaser.GameObjects.Container {
    const text = pixelText(this, RIBBON.end, 3, t('reveal.new', { mult: NEW_CAT_MULT }), 'gold_4');
    const w = Math.round(text.width) + RIBBON.end * 2;
    const bg = this.add
      .nineslice(
        0,
        0,
        ATLAS.key,
        frameName('ui_ribbon', 'default', 0),
        w,
        RIBBON.h,
        RIBBON.end,
        RIBBON.end,
        0,
        0,
      )
      .setOrigin(0, 0);
    return this.add.container(x, y, [bg, text]);
  }

  // ---- Eventos: Ficha Dorada, Rueda y logros --------------------------------------------------

  private onChipCollected(e: GameEvents['chip:collected']): void {
    const at = this.chip.position ?? { x: SCREEN.width / 2, y: 120 };
    this.chip.onCollected(e);
    const icon = CHIP_PRIZES.find((p) => p.id === e.prize)?.icon ?? 'reward_loot';
    this.giveReward(e.prize, icon, e.outcome, at);
  }

  private onWheelClaimed(c: WheelClaim): void {
    this.giveReward(c.prize, this.wheelIcon(c.slice), c.outcome, c.at);
    // ¿Quedan giros? La Rueda vuelve.
    this.openWheelSoon(WHEEL_OPEN_DELAY_MS);
  }

  private wheelIcon(slice: number): string {
    return WHEEL_SLICE_ICONS[slice] ?? 'reward_loot';
  }

  /** El cartel del premio y, si es un Botín, las monedas que vuelan al contador. */
  private giveReward(
    prize: string,
    icon: string,
    outcome: RewardOutcome,
    at: { x: number; y: number },
  ) {
    if (outcome.kind === 'freeSpin') return; // la Rueda que se abre ya es el aviso
    showPrize(this, at, icon, rewardName(prize), rewardResult(outcome, this.session), DEPTH.prize);
    if (outcome.kind === 'loot') {
      // El core ya sumó el dinero: el contador lo muestra a medida que llegan las monedas.
      this.pending.add(outcome.money);
      this.counter.setValue(this.shownMoney());
      this.payOut(outcome.money, at, LOOT_COINS);
    }
  }

  // ---- Mesas del casino -------------------------------------------------------------------------

  private get tableOpen(): boolean {
    return Object.values(this.tables).some((m) => m.isOpen);
  }

  private openTable(id: TableId): void {
    if (this.tableOpen || this.wheel.isOpen || this.busy || this.scene.isActive('Vip')) return;
    this.tables[id].open();
  }

  /** En la Sala VIP o con una mesa abierta, el contador de dinero queda a la vista, encima de todo. */
  private raiseMoney(): void {
    const front = this.tableOpen || this.lounge.isOpen || this.debt.isOpen;
    const depth = front ? DEPTH.debt + 5 : DEPTH.hud;
    for (const obj of [this.moneyPanel, this.coinIcon, this.moneyText]) obj.setDepth(depth);
  }

  /** Abre la Rueda si hay giros y nada más en pantalla (una tarjeta espera su turno). */
  private openWheelSoon(delayMs: number): void {
    this.wheelTimer?.remove();
    this.wheelTimer = this.time.delayedCall(delayMs, () => {
      this.wheelTimer = null;
      if (this.session.core.state.freeSpins <= 0 || this.wheel.isOpen || this.busy) return;
      if (this.tableOpen) return;
      this.wheel.open();
    });
  }

  private onAchievement({ id }: GameEvents['achievement:unlocked']): void {
    this.notices.push({
      icon: 'icon_trophy',
      title: t('achievements.unlocked'),
      name: tKey(`achievement.${id}.name`),
      detail: t('achievements.bonus', { pct: this.achievementPct() }),
    });
    this.catdex.refresh();
  }

  /** Lo que suman los logros al dinero, en % ("+24"). */
  private achievementPct(): string {
    return this.session.number(Math.round((this.session.core.achievementMult() - 1) * 100));
  }

  // ---- Avisos ---------------------------------------------------------------------------------

  private showStartupWarnings(): void {
    const problem = this.session.loadProblem;
    if (problem && !loadProblemShown) {
      loadProblemShown = true;
      saveWarnings.push({ text: LOAD_PROBLEM_TEXT[problem], color: 'gold_3' });
    }
    // Se cargó una copia o se borró la partida: se avisa cuando la escena ya se rehízo.
    this.time.delayedCall(500, () => {
      const notice = takeSaveNotice();
      if (notice) showToast(this, t(notice), 'gold_3');
    });
    if (!saveFailHooked) {
      saveFailHooked = true;
      this.session.onSaveFailed(() =>
        saveWarnings.push({ text: 'save.writeFailed', color: 'velvet_3' }),
      );
    }
    this.time.addEvent({
      delay: WARNING_CHECK_MS,
      loop: true,
      callback: () => {
        const next = isGuideTalking() ? undefined : saveWarnings.shift();
        if (next) showToast(this, t(next.text), next.color, WARNING_MS);
      },
    });
  }
}
