/**
 * Las acciones del jugador sobre el estado (click a Mamá, tocar un huevo, comprar, usar una
 * habilidad) y el paso del tiempo (`tick`). Cambian el estado al instante y emiten eventos para
 * que la presentación anime (docs/GDD.md §2 y §5).
 */
import Decimal from 'break_eternity.js';
import { getAbility } from '../data/abilities.ts';
import {
  ACTIVE_PLAY_MS,
  CHIP_PRIZES,
  DEALER,
  DEALER_WHEEL_SHARE,
  GOLDEN_CHIP,
  WHEEL_SLICES,
  type DealerOffer,
  type Reward,
} from '../data/events.ts';
import {
  BLACKJACK_RULES,
  FREE_PLAY_MINUTES,
  TABLES,
  type RouletteBet,
  type TableId,
} from '../data/minigames.ts';
import { getRarity, rarityIndex, type RarityId } from '../data/rarities.ts';
import type { LessonId } from '../data/tutorial.ts';
import { getUpgrade } from '../data/upgrades.ts';
import { AUTO_OPEN_MAX_RARITY, AUTO_OPEN_MS, getVip } from '../data/vip.ts';
import {
  AUTO_CLICK_CRIT_FACTOR,
  BASE_BASKET_CAPACITY,
  CRIT_MULT,
  FAT_EGG_EVERY,
  LEVEL_GIFT_EGGS,
  NEW_CAT_MULT,
  XP_PER_EGG,
  catMoney,
  clicksRequired,
  comboMult,
  eggMoneyMult,
  momXpToNext,
} from './economy.ts';
import { achievementMult, newAchievements } from './achievements.ts';
import {
  applyPayment,
  debtStatus,
  quotePayment,
  quoteSettle,
  type DebtStatus,
  type Payment,
} from './debt.ts';
import { EventBus, type GameEvents, type TableResult } from './events.ts';
import { createIncomeMeter } from './income.ts';
import {
  blackjackMult,
  blackjackOutcome,
  dealBlackjack,
  dealerPlay,
  drawCard,
  handTotal,
  isBust,
  isNatural,
  settledOnDeal,
} from './minigames/blackjack.ts';
import { canDouble, diceMult, diceWon, rollDice } from './minigames/dice.ts';
import {
  copyRouletteBet,
  mergeWagers,
  roulettePayout,
  rouletteWins,
  spinRoulette,
  wagersTotal,
} from './minigames/roulette.ts';
import { rollScratch, scratchPrize } from './minigames/scratch.ts';
import { rollSlots, slotsLine, slotsPrize } from './minigames/slots.ts';
import { betCap, betWait, quoteBet, tablePayout, type BetQuote } from './minigames/table.ts';
import { rollWheel } from './minigames/wheel.ts';
import type { RewardOutcome } from './rewards.ts';
import { rollEgg, type RollOptions } from './rarity.ts';
import { chipsOf, rebirthState, type ChipsSummary } from './rebirth.ts';
import { createRng, type Rng } from './rng.ts';
import type {
  BlackjackHand,
  Buff,
  DiceGame,
  Egg,
  GameState,
  RouletteSpin,
  RouletteWager,
  ScratchCard,
  SlotsSpin,
} from './state.ts';
import {
  accrueAutoClicks,
  advanceBuffs,
  advanceCooldowns,
  clampTick,
  comboAfterClick,
  comboExpired,
} from './tick.ts';
import {
  quoteUpgrade,
  upgradeModifiers,
  type BuyMode,
  type Modifiers,
  type UpgradeQuote,
} from './upgrades.ts';
import {
  quoteVip,
  vipUnlocked,
  startingMoney,
  vipModifiers,
  withVip,
  type VipModifiers,
  type VipQuote,
} from './vip.ts';

export interface ComboInfo {
  /** Clicks rápidos seguidos. Sube aunque el máximo sea 0 (el tono del pop lo sigue). */
  count: number;
  /** Multiplicador de progreso actual. */
  mult: number;
  /** Combo máximo que cuenta para el multiplicador (Racha Gatuna). */
  max: number;
}

/** Una Ficha Dorada o una visita del crupier en pantalla. */
export interface ActiveEvent {
  id: number;
  /** Lo que le queda antes de irse. */
  msLeft: number;
}

/** El Crupier cruzando el escenario, con lo que regala. */
export interface ActiveDealer extends ActiveEvent {
  offer: DealerOffer;
}

/** Cómo está una mesa del casino. */
export interface TableStatus {
  unlocked: boolean;
  /** Lo que falta para volver a apostar (0 = lista) y la espera entera. */
  waitMs: number;
  totalMs: number;
  /** Jugadas gratis del Crupier sin usar (no miran la espera). */
  freePlays: number;
}

/** Una apuesta: una fracción de lo máximo posible (BET_FRACTIONS) o la jugada gratis del Crupier. */
export type BetChoice = number | 'free';

export interface GameOptions {
  /**
   * Azar de los eventos (cuándo aparecen y qué premio dan), separado del de los huevos: así las
   * partidas con semilla de antes de los eventos siguen dando los mismos huevos.
   */
  eventRng?: Rng;
}

/** Semilla del azar de eventos si no se pasa uno (tests). El juego real pasa uno al azar. */
const DEFAULT_EVENT_SEED = 0x6c7563;

export interface GameCore {
  readonly state: GameState;
  readonly events: EventBus<GameEvents>;
  clickMom(): void;
  /** Toca un huevo: lo agrieta o, si era el último toque, lo abre. `false` si no existe. */
  tapEgg(eggId: number): boolean;
  /** ¿Este huevo se abre con solo pasar el mouse? (Patita Barredora y su rareza). */
  canSweep(eggId: number): boolean;
  /** Pasar el mouse por un huevo: lo toca si la Patita Barredora alcanza su rareza. */
  sweepEgg(eggId: number): boolean;
  /**
   * Avanza el reloj del juego `dtMs` milisegundos: clicks automáticos, combo, buffs y esperas.
   * Lo llama la escena en cada frame. Un salto grande se recorta (no hay progreso offline).
   */
  tick(dtMs: number): void;
  clicksRequired(): number;
  /** Progreso de un click normal (mejoras y buffs; sin combo ni crítico). */
  clickPower(): number;
  eggsPerBar(): number;
  basketCapacity(): number;
  /** Barra llena y canasta llena: hay que abrir huevos para seguir. */
  isBarBlocked(): boolean;
  /** Opciones de la tirada (suerte, dorado, Cósmico): las usan el huevo y la tabla del Catdex. */
  rollOptions(): RollOptions;
  /** Lo que suman las mejoras compradas. */
  modifiers(): Modifiers;
  combo(): ComboInfo;
  /** Multiplicador de dinero de las mejoras, los buffs y los logros (sin Mamá ni Álbum). */
  moneyMult(): Decimal;
  /** Multiplicador de dinero de los logros (1 + 2% por logro). */
  achievementMult(): number;
  /** La Ficha Dorada en pantalla, si hay una. */
  activeChip(): ActiveEvent | null;
  /** Clickear la Ficha Dorada: da un premio al azar. `false` si ya no está. */
  collectChip(id: number): boolean;
  /** Hace aparecer una Ficha Dorada ya mismo (depuración y tests). */
  spawnChip(): void;
  /** El crupier cruzando el escenario, si está. */
  activeDealer(): ActiveDealer | null;
  /** Aceptar el regalo del crupier (giro o jugada gratis). `false` si ya se fue. */
  acceptDealer(id: number): boolean;
  /** Hace llegar al crupier ya mismo (depuración y tests), con el regalo que se pida o al azar. */
  summonDealer(gift?: DealerOffer): void;
  /**
   * Con el escenario tapado (dentro de la Sala VIP), la Ficha Dorada y el crupier esperan: ni llegan
   * ni se van, para que el jugador no se los pierda.
   */
  holdVisits(held: boolean): void;
  /**
   * Congela el reloj del juego entero (con una revelación, una tarjeta o la Rueda en pantalla): ni
   * los buffs ni el combo se gastan, pero tampoco avanzan las esperas, la Patita ni el Abrelatas.
   * Si solo se frenara el buff, dejar una tarjeta abierta los haría trabajar gratis con él.
   */
  freezeTime(frozen: boolean): void;
  isTimeFrozen(): boolean;
  /** ¿La Ficha Dorada y el crupier están quietos? (reloj congelado o escenario tapado). */
  visitsPaused(): boolean;
  /** Mesas del casino: cuál está abierta, su espera y sus jugadas gratis. */
  tableStatus(id: TableId): TableStatus;
  /** El tope de una apuesta ahora mismo. */
  betCap(): Decimal;
  /** Cuánto sería apostar esa fracción de lo máximo posible, y la espera que dejaría. */
  quoteBet(fraction: number): BetQuote;
  /** La espera que dejaría apostar justo esto (en la Ruleta, lo que hay en el tapete). */
  betWait(stake: Decimal): number;
  /** Lo que pone la casa en una jugada gratis. */
  freeStake(): Decimal;
  /** Deja todas las mesas listas para jugar (depuración y tests). */
  readyTables(): void;
  /**
   * Compra una tarjeta de Rasca y Gana: cobra la apuesta y sortea las casillas (quedan guardadas en
   * `state.scratch`). El premio se paga con `claimScratch` al terminar de rascar. `null` si la mesa
   * está cerrada o esperando, si no alcanza el dinero o si hay una tarjeta sin cobrar.
   */
  playScratch(choice: BetChoice): ScratchCard | null;
  /** Cobra la tarjeta en curso. `null` si no había. */
  claimScratch(): TableResult | null;
  /**
   * Tira de la palanca de la Tragamonedas: cobra la apuesta y sortea dónde frena cada rodillo (queda
   * en `state.slots`). Se paga con `claimSlots` cuando terminan de girar. `null` igual que arriba.
   */
  playSlots(choice: BetChoice): SlotsSpin | null;
  /** Cobra la tirada en curso (y anota el jackpot, si fue). `null` si no había. */
  claimSlots(): TableResult | null;
  /**
   * Dados: cobra la apuesta y tira la primera vez (queda en `state.dice`). Si se gana, se cobra con
   * `claimDice` o se arriesga con `doubleDice`. `null` igual que arriba.
   */
  playDice(choice: BetChoice): DiceGame | null;
  /** Arriesga todo lo ganado por el doble y vuelve a tirar. `null` si no hay nada que arriesgar. */
  doubleDice(): DiceGame | null;
  /** Termina la partida de Dados: paga lo ganado (o nada, si ganó la casa) y anota la racha. */
  claimDice(): TableResult | null;
  /**
   * Ruleta: cobra las fichas del tapete y gira (el número queda en `state.roulette`). `gift`: dónde
   * va la ficha dorada de la casa (gasta una jugada gratis). Lo pagado no puede pasar del tope ni de
   * tu dinero, y espera a que la mesa esté lista; la ficha de la casa sola no espera. Se paga con
   * `claimRoulette` cuando la bola se queda quieta. `null` si no se pudo.
   */
  playRoulette(wagers: readonly RouletteWager[], gift?: RouletteBet | null): RouletteSpin | null;
  /** Cobra la tirada en curso (y anota el número exacto, si fue). `null` si no había. */
  claimRoulette(): TableResult | null;
  /**
   * Blackjack: cobra lo que hay en el círculo (`stake`) o usa la jugada gratis ('free') y reparte (la
   * mano queda en `state.blackjack`). Lo pagado no pasa del tope ni de tu dinero y espera a que la
   * mesa esté lista. Si alguien tiene Blackjack, la mano ya termina. `null` si no se pudo.
   */
  dealBlackjack(stake: Decimal | 'free'): BlackjackHand | null;
  /** Pide una carta. Si te pasas, o llegas a 21 (y juega la casa), la mano termina. */
  hitBlackjack(): BlackjackHand | null;
  /** Te plantas: juega la casa y la mano termina. */
  standBlackjack(): BlackjackHand | null;
  /**
   * Doblas: pones lo mismo otra vez (en la jugada gratis lo pone la casa), recibes una carta más y te
   * plantas. Lo de más alarga la espera de la mesa. `null` si no se puede.
   */
  doubleBlackjack(): BlackjackHand | null;
  /** ¿Se puede doblar ahora? Solo con las dos primeras cartas y si te alcanza el dinero. */
  canDoubleBlackjack(): boolean;
  /** Cobra la mano (si seguía, te plantas) y anota el Blackjack natural. `null` si no había. */
  claimBlackjack(): TableResult | null;
  /** Suma un giro gratis a la Rueda (lo usa el crupier; también la depuración). */
  grantFreeSpin(): void;
  /**
   * Tira la Rueda con un giro gratis: devuelve la casilla (índice en WHEEL_SLICES) o `null` si no
   * hay giros. El premio se cobra con `claimWheel` cuando la rueda termina de girar; si se vuelve a
   * llamar antes de cobrar, devuelve la misma casilla.
   */
  spinWheel(): number | null;
  /** Cobra la casilla que salió y gasta el giro. `null` si no había nada que cobrar. */
  claimWheel(): RewardOutcome | null;
  upgradeLevel(id: string): number;
  quoteUpgrade(id: string, mode: BuyMode): UpgradeQuote;
  /** Compra niveles de una mejora. `false` si no alcanza el dinero o ya está al máximo. */
  buyUpgrade(id: string, mode: BuyMode): boolean;
  ownsAbility(id: string): boolean;
  /** Comprada y sin espera. */
  abilityReady(id: string): boolean;
  /** Compra una habilidad (una sola vez). `false` si no alcanza o ya la tenía. */
  buyAbility(id: string): boolean;
  /** Usa una habilidad lista. `false` si no se tiene o está esperando. */
  useAbility(id: string): boolean;
  /** Cambia la partida entera (cargar o importar un guardado). */
  replaceState(state: GameState): void;
  /** La Mesa de Canje: cuántas fichas daría el inventario si renaces ahora. */
  chips(): ChipsSummary;
  /**
   * Renace: canjea el inventario por fichas y empieza otra partida (GDD §7.3). Devuelve las fichas
   * ganadas, o `null` si el canje no llega al mínimo. Emite 'rebirth:done' y 'state:replaced'.
   */
  rebirth(): number | null;
  /** Lo que cambian las mejoras VIP compradas. */
  vipModifiers(): VipModifiers;
  vipLevel(id: string): number;
  quoteVip(id: string): VipQuote;
  /**
   * Compra un nivel de una mejora VIP con fichas. `false` si no alcanza, ya está al máximo o falta
   * su nodo padre.
   */
  buyVip(id: string): boolean;
  /** Cómo va la deuda con el Barón. */
  debt(): DebtStatus;
  /** Lo que se abonaría con esa parte del dinero (nunca más de lo que falta del pagaré). */
  quotePayment(share: number): Decimal;
  /** Abona esa parte del dinero al pagaré en curso. `null` si no hay nada que abonar. */
  payDebt(share: number): Payment | null;
  /** Cuánto abonaría `settleDebt`. */
  quoteSettle(): Decimal;
  /** Abona todo el dinero, pagaré tras pagaré: antes de renacer, porque si no se borra. */
  settleDebt(): Payment | null;
  /** Anota una lección del Crupier como vista (o saltada): no vuelve a salir. */
  finishLesson(id: LessonId): void;
  /** Anota que la intro ya se vio (o se saltó): no vuelve a salir sola. */
  finishIntro(): void;
  /** Anota que el final ya se vio (o se saltó). Sin toda la deuda pagada no cuenta. */
  finishEnding(): void;
}

export function createGame(initial: GameState, rng: Rng, options: GameOptions = {}): GameCore {
  let state = initial;
  const events = new EventBus<GameEvents>();
  const eventRng = options.eventRng ?? createRng(DEFAULT_EVENT_SEED);

  // Reloj del juego y estado que no se guarda: el combo y la fracción de click automático.
  let clock = 0;
  let lastClickAt: number | null = null;
  /** Lo último que hizo el jugador (clickear, abrir, comprar): sin eso no corren los eventos. */
  let lastPlayedAt: number | null = null;
  const played = (): void => {
    lastPlayedAt = clock;
  };
  const isPlaying = (): boolean => lastPlayedAt !== null && clock - lastPlayedAt <= ACTIVE_PLAY_MS;
  let combo = 0;
  let autoClickCarry = 0;
  const income = createIncomeMeter();
  /** Abrelatas: cuánto lleva cada huevo en el piso (no se guarda: al recargar empieza de nuevo). */
  const eggAge = new Map<number, number>();
  /** Después de renacer, los logros se revisan en el próximo tick (con las escenas ya nuevas). */
  let recheckAchievements = false;
  const resetRun = (): void => {
    lastClickAt = null;
    combo = 0;
    autoClickCarry = 0;
    eggAge.clear();
    income.seed(clock, state.incomePerMin);
    resetEvents();
  };

  // Eventos aleatorios (no se guardan: al recargar se sortean de nuevo, no hay progreso offline).
  let nextEventId = 1;
  let chip: ActiveEvent | null = null;
  let dealer: ActiveDealer | null = null;
  const between = (min: number, max: number): number => min + eventRng.next() * (max - min);
  const rollChipWait = (): number =>
    between(GOLDEN_CHIP.minIntervalMs, GOLDEN_CHIP.maxIntervalMs) / mods().chipFrequency;
  const rollDealerWait = (): number =>
    between(DEALER.minIntervalMs, DEALER.maxIntervalMs) / vipMods().dealerFrequency;
  let chipWait = 0;
  let dealerWait = 0;
  let visitsHeld = false;
  let frozen = false;
  const resetEvents = (): void => {
    chip = null;
    dealer = null;
    chipWait = rollChipWait();
    dealerWait = rollDealerWait();
  };

  // Las mejoras de la Tienda con las del Árbol Cósmico encima.
  // Se recalcula solo si cambia el objeto de niveles (comprar VIP lo reemplaza, no lo muta).
  let vipCache: { levels: GameState['vip']; mods: VipModifiers } | null = null;
  const vipMods = (): VipModifiers => {
    if (vipCache?.levels !== state.vip)
      vipCache = { levels: state.vip, mods: vipModifiers(state.vip) };
    return vipCache.mods;
  };
  const mods = (): Modifiers => withVip(upgradeModifiers(state.upgrades), vipMods());
  const buffMult = (stat: Buff['stat']): number =>
    state.buffs.reduce((m, b) => (b.stat === stat ? m * b.mult : m), 1);

  const required = (): number => clicksRequired(state.momLevel, mods().barMult);
  const power = (): number => mods().clickPower * buffMult('clickPower');
  const perBar = (): number => mods().eggsPerBar;
  /** Huevos de esta barra: la parte decimal de `perBar` es la probabilidad de uno de más. */
  const eggsThisBar = (): number => {
    const n = perBar();
    const whole = Math.floor(n);
    return n > whole && rng.next() < n - whole ? whole + 1 : whole;
  };
  const capacity = (): number => BASE_BASKET_CAPACITY;
  const rollOptions = (): RollOptions => {
    const m = mods();
    return { luckLevel: m.luck, cosmicUnlocked: vipMods().cosmic, goldenMult: m.goldenMult };
  };
  const achMult = (): number => achievementMult(state.achievements.length);
  /** Lo que multiplica el dinero siempre: mejoras, Árbol Cósmico y logros. */
  const steadyMult = (): Decimal => mods().moneyMult.mul(achMult());
  /** Lo mismo con los buffs de ahora (así valen los huevos que caigan ya). */
  const moneyMult = (): Decimal => steadyMult().mul(buffMult('money'));
  const comboInfo = (): ComboInfo => {
    const max = mods().comboMax;
    return { count: combo, mult: comboMult(combo, max), max };
  };
  const freeSpace = (): number => capacity() - state.eggs.length;
  const blocked = (): boolean => state.barProgress >= required() && freeSpace() <= 0;

  const emitBar = (): void => {
    events.emit('bar:changed', {
      progress: state.barProgress,
      required: required(),
      blocked: blocked(),
    });
  };

  const emitMoney = (delta: Decimal): void => {
    events.emit('money:changed', { money: state.money, delta });
  };

  /** Le da `money` al Barón. Cada pagaré terminado paga sus fichas en el momento. */
  const pay = (money: Decimal): Payment | null => {
    const payment = applyPayment(state.debt, money);
    if (payment.spent.lte(0)) return null;
    played();
    state.debt = payment.debt;
    state.money = state.money.sub(payment.spent);
    for (const { chips } of payment.completed) {
      state.chips += chips;
      state.stats.chipsEarned += chips;
    }
    emitMoney(payment.spent.neg());
    events.emit('debt:paid', { spent: payment.spent, completed: payment.completed });
    return payment;
  };

  /**
   * Cae un huevo. Con `forced` (premios de eventos) es como mínimo de esa rareza. Los de la barra
   * (`fromBar`) cuentan para el huevo gordo.
   */
  const dropEgg = (forced?: RarityId, fromBar = false): void => {
    let minRarity = forced;
    if (!forced) {
      minRarity = state.nextEggMinRarity ?? undefined;
      state.nextEggMinRarity = null;
    }
    const roll = rollEgg(rng, rollOptions(), minRarity);
    let fat = false;
    if (fromBar) {
      fat = ++state.fatProgress >= FAT_EGG_EVERY;
      if (fat) state.fatProgress = 0;
    }
    const egg: Egg = {
      id: state.nextEggId++,
      ...roll,
      tapsLeft: getRarity(roll.rarity).taps,
      moneyMult: buffMult('money'),
      fat,
    };
    state.eggs.push(egg);
    state.stats.eggsDropped++;
    events.emit('egg:dropped', { egg: { ...egg } });
  };

  /** Mientras la barra esté llena: caen huevos (si caben) y la barra se vacía. */
  const dropWhileFull = (): void => {
    while (state.barProgress >= required()) {
      const free = freeSpace();
      if (free <= 0) {
        // Canasta llena: la barra se queda llena esperando (el progreso extra se pierde).
        state.barProgress = required();
        return;
      }
      const count = Math.min(eggsThisBar(), free);
      for (let i = 0; i < count; i++) dropEgg(undefined, true);
      state.barProgress -= required();
    }
  };

  const checkAchievements = (): void => {
    for (const id of newAchievements(state)) {
      state.achievements.push(id);
      events.emit('achievement:unlocked', { id });
    }
  };

  const gainXp = (xp: number): void => {
    state.momXp += xp;
    while (state.momXp >= momXpToNext(state.momLevel)) {
      state.momXp -= momXpToNext(state.momLevel);
      state.momLevel++;
      // El regalo cae antes del aviso: la presentación lo suelta cuando festeja el nivel.
      events.emit('eggs:incoming', { count: LEVEL_GIFT_EGGS, source: 'level' });
      for (let i = 0; i < LEVEL_GIFT_EGGS; i++) dropEgg();
      events.emit('mom:levelUp', { level: state.momLevel });
    }
  };

  const openEgg = (egg: Egg): void => {
    const discovered = Object.keys(state.catdex).length;
    const isNew = !state.catdex[egg.catId];
    const money = catMoney({
      rarity: egg.rarity,
      variant: egg.variant,
      momLevel: state.momLevel,
      discoveredSpecies: discovered,
      extraMult: steadyMult().mul(eggMoneyMult(egg) * (isNew ? NEW_CAT_MULT : 1)),
    });

    const entry = (state.catdex[egg.catId] ??= { seenGolden: false, seenHolo: false });
    let isNewVariant = false;
    if (egg.variant === 'golden' && !entry.seenGolden) isNewVariant = entry.seenGolden = true;
    if (egg.variant === 'holo' && !entry.seenHolo) isNewVariant = entry.seenHolo = true;

    state.cats[egg.catId] = (state.cats[egg.catId] ?? 0) + 1;
    state.stats.eggsOpened++;
    state.money = state.money.add(money);
    state.stats.moneyEarned = state.stats.moneyEarned.add(money);
    income.add(clock, money.div(egg.moneyMult)); // sin los buffs
    state.incomePerMin = income.estimate(clock, 1);

    events.emit('cat:revealed', {
      egg: { ...egg },
      catId: egg.catId,
      rarity: egg.rarity,
      variant: egg.variant,
      money,
      isNew,
      isNewVariant,
    });
    emitMoney(money);
    gainXp(XP_PER_EGG);
    checkAchievements();
  };

  /** Saca del piso el huevo `index` (ya sin toques) y lo abre. */
  const openFromFloor = (index: number): void => {
    const [egg] = state.eggs.splice(index, 1);
    if (!egg) return;
    eggAge.delete(egg.id);
    openEgg(egg);
    // Si la barra estaba llena esperando lugar, el huevo que faltaba cae ahora mismo.
    dropWhileFull();
    emitBar();
  };

  /** Abrelatas: los huevos hasta Épico se abren solos después de AUTO_OPEN_MS en el piso. */
  const autoOpenEggs = (dt: number): void => {
    if (!vipMods().autoOpen) return;
    const maxIndex = rarityIndex(AUTO_OPEN_MAX_RARITY);
    const ready: number[] = [];
    for (const egg of state.eggs) {
      if (rarityIndex(egg.rarity) > maxIndex) continue;
      const age = (eggAge.get(egg.id) ?? 0) + dt;
      eggAge.set(egg.id, age);
      if (age >= AUTO_OPEN_MS) ready.push(egg.id);
    }
    for (const id of ready) {
      const index = state.eggs.findIndex((e) => e.id === id);
      const egg = state.eggs[index];
      if (!egg) continue;
      egg.tapsLeft = 0;
      openFromFloor(index);
    }
  };

  /** Empieza un buff; si ya hay uno de la misma fuente, se reinicia su duración. */
  const startBuff = (b: Omit<Buff, 'msLeft'>): { buff: Buff; refreshed: boolean } => {
    const existing = state.buffs.find((x) => x.source === b.source);
    if (existing) {
      Object.assign(existing, b, { msLeft: b.durationMs });
      events.emit('buff:started', { buff: { ...existing }, refreshed: true });
      return { buff: { ...existing }, refreshed: true };
    }
    const buff: Buff = { ...b, msLeft: b.durationMs };
    state.buffs.push(buff);
    events.emit('buff:started', { buff: { ...buff }, refreshed: false });
    return { buff: { ...buff }, refreshed: false };
  };

  const grantSpin = (): void => {
    state.freeSpins++;
    events.emit('wheel:spinGranted', { freeSpins: state.freeSpins });
  };

  /** Aplica un premio de evento (Ficha Dorada o Rueda). */
  const applyReward = (reward: Reward): RewardOutcome => {
    switch (reward.kind) {
      case 'buff': {
        const { source, stat, mult, durationMs } = reward;
        return { kind: 'buff', ...startBuff({ source, stat, mult, durationMs }) };
      }
      case 'loot': {
        const estimate = income.estimate(clock, reward.minutes).floor();
        const money = Decimal.max(estimate, reward.min);
        state.money = state.money.add(money);
        state.stats.moneyEarned = state.stats.moneyEarned.add(money);
        emitMoney(money);
        checkAchievements();
        return { kind: 'loot', money };
      }
      case 'eggs':
        // Como la Lluvia de Huevos: caen todos aunque la canasta esté llena.
        events.emit('eggs:incoming', { count: reward.count, source: 'event' });
        for (let i = 0; i < reward.count; i++) dropEgg(reward.minRarity);
        emitBar();
        return { kind: 'eggs', count: reward.count, minRarity: reward.minRarity ?? null };
      case 'freeSpin':
        grantSpin();
        return { kind: 'freeSpin', freeSpins: state.freeSpins };
    }
  };

  const spawnChip = (): void => {
    chip = { id: nextEventId++, msLeft: GOLDEN_CHIP.lifetimeMs };
    chipWait = rollChipWait();
    events.emit('chip:spawned', { id: chip.id, lifetimeMs: GOLDEN_CHIP.lifetimeMs });
  };

  /** Lo que regala el Crupier: una jugada en una de tus mesas o, si no tienes, la Rueda (GDD §6). */
  const rollDealerOffer = (): DealerOffer => {
    const open = TABLES.filter((t) => tableUnlocked(t.id)).map((t) => t.id);
    if (open.length === 0 || eventRng.next() < DEALER_WHEEL_SHARE) return 'wheel';
    return eventRng.pick(open);
  };

  const summonDealer = (gift?: DealerOffer): void => {
    if (dealer) events.emit('dealer:left', { id: dealer.id, accepted: false });
    const offer = gift ?? rollDealerOffer();
    dealer = { id: nextEventId++, msLeft: DEALER.visitMs, offer };
    dealerWait = rollDealerWait();
    events.emit('dealer:arrived', { id: dealer.id, visitMs: DEALER.visitMs, offer });
  };

  // ---- Mesas del casino (GDD §8) ----------------------------------------------------------------

  const tableUnlocked = (id: TableId): boolean => {
    const def = TABLES.find((t) => t.id === id);
    return def !== undefined && (state.vip[def.vip] ?? 0) > 0;
  };
  const tableStatus = (id: TableId): TableStatus => ({
    unlocked: tableUnlocked(id),
    waitMs: state.tables[id]?.cooldownMs ?? 0,
    totalMs: state.tables[id]?.totalMs ?? 0,
    freePlays: state.freePlays[id] ?? 0,
  });
  const currentCap = (): Decimal => betCap(income.estimate(clock, 1), vipMods().betCapMult);
  const currentQuote = (fraction: number): BetQuote =>
    quoteBet(state.money, currentCap(), vipMods().betCapMult, fraction);
  /** La jugada gratis no usa Bolsillos Profundos: la pone la casa, siempre del mismo tamaño. */
  const freeStake = (): Decimal =>
    Decimal.max(betCap(new Decimal(0), 1), income.estimate(clock, FREE_PLAY_MINUTES)).floor();

  /** Gasta una jugada gratis de la mesa: devuelve lo que pone la casa (ya revisado que hay). */
  const useFreePlay = (table: TableId): Decimal => {
    const stake = freeStake();
    state.freePlays[table] = tableStatus(table).freePlays - 1;
    events.emit('table:played', { table, stake, free: true });
    return stake;
  };

  /** Cobra una apuesta ya revisada y deja la mesa esperando. */
  const chargeBet = (table: TableId, bet: Decimal, waitMs: number): void => {
    state.money = state.money.sub(bet);
    state.tables[table] = { cooldownMs: waitMs, totalMs: waitMs };
    events.emit('table:played', { table, stake: bet, free: false });
    emitMoney(bet.neg());
  };

  /** Apuesta en una mesa: cobra y empieza la espera (o gasta la jugada gratis). Devuelve lo puesto. */
  const placeBet = (table: TableId, choice: BetChoice): Decimal | null => {
    const status = tableStatus(table);
    if (!status.unlocked) return null;
    if (choice === 'free') return status.freePlays > 0 ? useFreePlay(table) : null;
    const { bet, waitMs } = currentQuote(choice);
    if (status.waitMs > 0 || bet.lte(0)) return null;
    chargeBet(table, bet, waitMs);
    return bet;
  };

  /** Paga una jugada. En lo ganado en total (logros) solo cuenta la ganancia, no la apuesta devuelta. */
  const payTable = (result: TableResult): void => {
    const { payout, stake, free } = result;
    if (payout.gt(0)) {
      const net = free ? payout : Decimal.max(0, payout.sub(stake));
      state.money = state.money.add(payout);
      state.stats.moneyEarned = state.stats.moneyEarned.add(net);
    }
    events.emit('table:paid', result);
    if (payout.gt(0)) emitMoney(payout);
    checkAchievements();
  };

  /** Una ronda de Dados, ya decidida. La propina se suma una sola vez, sobre lo que se cobraría. */
  const rollDiceRound = (stake: Decimal, free: boolean, doubles: number): DiceGame => {
    const throws = rollDice(eventRng, doubles);
    const mult = diceWon(throws, doubles) ? diceMult(doubles) : 0;
    const payout = tablePayout(stake, mult, vipMods().tableTip);
    return { stake, free, doubles, throws, payout };
  };

  /** Termina una mano de Blackjack: juega la casa (si hace falta) y queda lo que paga. */
  const finishBlackjack = (hand: BlackjackHand): BlackjackHand => {
    hand.dealer = dealerPlay(eventRng, hand.player, hand.dealer);
    hand.done = true;
    const mult = blackjackMult(blackjackOutcome(hand.player, hand.dealer), hand.doubled);
    hand.payout = tablePayout(hand.stake, mult, vipMods().tableTip);
    return hand;
  };
  /** La mano de Blackjack que sigue en juego, si hay. */
  const liveBlackjack = (): BlackjackHand | null =>
    state.blackjack && !state.blackjack.done ? state.blackjack : null;
  const blackjackCanDouble = (hand: BlackjackHand): boolean =>
    hand.player.length === 2 && (hand.free || state.money.gte(hand.stake));

  /**
   * Cuenta regresiva de la Ficha y del crupier: aparecen, y se van si nadie los clickea. La espera
   * hasta que aparecen solo corre mientras se juega (GDD §6).
   */
  const advanceEvents = (dt: number): void => {
    if (chip) {
      chip.msLeft -= dt;
      if (chip.msLeft <= 0) {
        const id = chip.id;
        chip = null;
        events.emit('chip:expired', { id });
      }
    } else if (isPlaying()) {
      chipWait -= dt;
      if (chipWait <= 0) spawnChip();
    }
    if (dealer) {
      dealer.msLeft -= dt;
      if (dealer.msLeft <= 0) {
        const id = dealer.id;
        dealer = null;
        events.emit('dealer:left', { id, accepted: false });
      }
    } else if (isPlaying()) {
      dealerWait -= dt;
      if (dealerWait <= 0) summonDealer();
    }
  };

  const setCombo = (value: number): void => {
    if (value === combo) return;
    const lost = value < combo;
    combo = value;
    if (combo > state.stats.maxCombo) state.stats.maxCombo = combo;
    events.emit('combo:changed', { ...comboInfo(), lost });
  };

  /**
   * Un click a la barra (manual o automático): suma el progreso y devuelve cuánto y si fue crítico.
   * Los huevos caen después (dropWhileFull), para que el evento del click llegue antes que el huevo.
   */
  const pushBar = (base: number, critChance: number): { gained: number; crit: boolean } => {
    // Solo se gasta un número al azar si el crítico es posible (las partidas con semilla de antes
    // de las mejoras siguen siendo iguales).
    const crit = critChance > 0 && rng.next() < critChance;
    if (crit) state.stats.crits++;
    const gained = base * (crit ? CRIT_MULT : 1);
    state.barProgress += gained;
    return { gained, crit };
  };

  const autoClick = (): void => {
    if (blocked()) {
      events.emit('mom:autoClicked', { gained: 0, crit: false });
      return;
    }
    // Los automáticos no usan ni mueven el combo, y hacen crítico con la mitad de probabilidad.
    const { gained, crit } = pushBar(power(), mods().critChance * AUTO_CLICK_CRIT_FACTOR);
    events.emit('mom:autoClicked', { gained, crit });
    dropWhileFull();
    emitBar();
  };

  const tick = (dtMs: number): void => {
    const dt = clampTick(dtMs);
    // El tiempo jugado cuenta aunque el reloj esté congelado: mirar un gato nuevo también es jugar.
    state.stats.playedMs += dt;
    if (dt === 0 || frozen) return;
    clock += dt;

    if (lastClickAt !== null && comboExpired(combo, clock - lastClickAt)) setCombo(0);
    for (const buff of advanceBuffs(state.buffs, dt))
      events.emit('buff:ended', { buff: { ...buff } });
    for (const id of advanceCooldowns(state.abilities, dt)) events.emit('ability:ready', { id });
    for (const id of advanceCooldowns(state.tables, dt)) {
      events.emit('table:ready', { table: id as TableId });
    }
    if (!visitsHeld) advanceEvents(dt);

    const auto = accrueAutoClicks(autoClickCarry, mods().autoClicks, dt);
    autoClickCarry = auto.carry;
    for (let i = 0; i < auto.clicks; i++) autoClick();
    autoOpenEggs(dt);
    if (recheckAchievements) {
      recheckAchievements = false;
      checkAchievements();
    }
  };

  const useAbility = (id: string): boolean => {
    const def = getAbility(id);
    const ability = state.abilities[id];
    if (!def || !ability || ability.cooldownMs > 0) return false;
    played();
    ability.cooldownMs = def.cooldownMs;
    events.emit('ability:used', { id });
    const effect = def.effect;
    switch (effect.kind) {
      case 'buff':
        startBuff({
          source: id,
          stat: effect.stat,
          mult: effect.mult,
          durationMs: effect.durationMs,
        });
        break;
      case 'eggRain':
        // Ignora la canasta: caen todos aunque no haya lugar.
        for (let i = 0; i < effect.eggs; i++) dropEgg();
        emitBar();
        break;
      case 'minRarityNext': {
        const current: RarityId | null = state.nextEggMinRarity;
        if (!current || rarityIndex(current) < rarityIndex(effect.rarity)) {
          state.nextEggMinRarity = effect.rarity;
        }
        break;
      }
    }
    return true;
  };

  income.seed(clock, state.incomePerMin);
  resetEvents();

  return {
    get state() {
      return state;
    },
    events,

    clickMom() {
      state.stats.momClicks++;
      const maxComboBefore = state.stats.maxCombo;
      // El combo cuenta siempre (también con la canasta llena): sube si el click llega rápido,
      // se mantiene si llega antes de que se pierda y vuelve a 0 si llega tarde.
      setCombo(comboAfterClick(combo, lastClickAt === null ? Infinity : clock - lastClickAt));
      lastClickAt = clock;
      played();
      if (state.stats.maxCombo !== maxComboBefore) checkAchievements();

      if (blocked()) {
        events.emit('mom:clicked', { gained: 0, crit: false, combo });
        emitBar();
        return;
      }
      const base = power() * comboInfo().mult;
      const { gained, crit } = pushBar(base, mods().critChance);
      events.emit('mom:clicked', { gained, crit, combo });
      dropWhileFull();
      emitBar();
    },

    tapEgg(eggId) {
      const index = state.eggs.findIndex((e) => e.id === eggId);
      const egg = state.eggs[index];
      if (!egg) return false;
      played();
      egg.tapsLeft = Math.max(0, egg.tapsLeft - 1);
      if (egg.tapsLeft > 0) {
        events.emit('egg:cracked', { egg: { ...egg } });
        return true;
      }
      openFromFloor(index);
      return true;
    },

    canSweep(eggId) {
      const egg = state.eggs.find((e) => e.id === eggId);
      return egg !== undefined && rarityIndex(egg.rarity) < mods().sweepRarities;
    },

    sweepEgg(eggId) {
      return this.canSweep(eggId) && this.tapEgg(eggId);
    },

    tick,
    clicksRequired: required,
    clickPower: power,
    eggsPerBar: perBar,
    basketCapacity: capacity,
    isBarBlocked: blocked,
    rollOptions,
    modifiers: mods,
    combo: comboInfo,
    moneyMult,
    achievementMult: achMult,

    activeChip: () => (chip ? { ...chip } : null),
    collectChip(id) {
      if (!chip || chip.id !== id) return false;
      chip = null;
      const prize = CHIP_PRIZES[eventRng.weighted(CHIP_PRIZES.map((p) => p.weight))];
      if (!prize) return false;
      const outcome = applyReward(prize.reward);
      events.emit('chip:collected', { id, prize: prize.id, outcome });
      return true;
    },
    spawnChip() {
      if (chip) events.emit('chip:expired', { id: chip.id });
      spawnChip();
    },

    activeDealer: () => (dealer ? { ...dealer } : null),
    acceptDealer(id) {
      if (!dealer || dealer.id !== id) return false;
      const { offer } = dealer;
      dealer = null;
      events.emit('dealer:left', { id, accepted: true });
      if (offer === 'wheel') grantSpin();
      else {
        const freePlays = (state.freePlays[offer] ?? 0) + 1;
        state.freePlays[offer] = freePlays;
        events.emit('table:freePlay', { table: offer, freePlays });
      }
      return true;
    },
    summonDealer,
    holdVisits(held) {
      visitsHeld = held;
    },
    freezeTime(value) {
      frozen = value;
    },
    isTimeFrozen: () => frozen,
    visitsPaused: () => frozen || visitsHeld,

    tableStatus,
    betCap: currentCap,
    quoteBet: currentQuote,
    betWait: (stake) => betWait(stake, currentCap(), vipMods().betCapMult),
    freeStake,
    readyTables() {
      for (const table of Object.values(state.tables)) {
        table.cooldownMs = Math.min(table.cooldownMs, 1);
      }
    },

    playScratch(choice) {
      if (state.scratch) return null;
      const stake = placeBet('scratch', choice);
      if (!stake) return null;
      const cells = rollScratch(eventRng);
      const payout = tablePayout(stake, scratchPrize(cells)?.mult ?? 0, vipMods().tableTip);
      state.scratch = { stake, free: choice === 'free', cells, payout };
      return state.scratch;
    },
    claimScratch() {
      const card = state.scratch;
      if (!card) return null;
      state.scratch = null;
      const { stake, free, payout } = card;
      const result: TableResult = { table: 'scratch', stake, free, payout };
      payTable(result);
      return result;
    },

    playSlots(choice) {
      if (state.slots) return null;
      const stake = placeBet('slots', choice);
      if (!stake) return null;
      const stops = rollSlots(eventRng);
      const mult = slotsPrize(slotsLine(stops))?.mult ?? 0;
      const payout = tablePayout(stake, mult, vipMods().tableTip);
      state.slots = { stake, free: choice === 'free', stops, payout };
      return state.slots;
    },
    claimSlots() {
      const spin = state.slots;
      if (!spin) return null;
      state.slots = null;
      const { stake, free, payout, stops } = spin;
      if (slotsPrize(slotsLine(stops))?.jackpot) state.stats.jackpots++;
      const result: TableResult = { table: 'slots', stake, free, payout };
      payTable(result);
      return result;
    },

    playDice(choice) {
      if (state.dice) return null;
      const stake = placeBet('dice', choice);
      if (!stake) return null;
      state.dice = rollDiceRound(stake, choice === 'free', 0);
      return state.dice;
    },
    doubleDice() {
      const game = state.dice;
      if (!game || !canDouble(game.doubles) || !diceWon(game.throws, game.doubles)) return null;
      state.dice = rollDiceRound(game.stake, game.free, game.doubles + 1);
      return state.dice;
    },
    claimDice() {
      const game = state.dice;
      if (!game) return null;
      state.dice = null;
      const { stake, free, payout, doubles, throws } = game;
      if (diceWon(throws, doubles)) {
        state.stats.diceDoubles = Math.max(state.stats.diceDoubles, doubles);
      }
      const result: TableResult = { table: 'dice', stake, free, payout };
      payTable(result);
      return result;
    },

    playRoulette(placed, giftBet = null) {
      const status = tableStatus('roulette');
      if (state.roulette || !status.unlocked) return null;
      const wagers = mergeWagers(placed);
      const paid = wagersTotal(wagers);
      if (wagers.length === 0 && !giftBet) return null;
      if (giftBet && status.freePlays <= 0) return null;
      if (paid.gt(0)) {
        if (status.waitMs > 0 || paid.gt(state.money) || paid.gt(currentCap())) return null;
        chargeBet('roulette', paid, betWait(paid, currentCap(), vipMods().betCapMult));
      }
      const gift = giftBet
        ? { bet: copyRouletteBet(giftBet), stake: useFreePlay('roulette') }
        : null;
      const number = spinRoulette(eventRng);
      const all = gift ? [...wagers, gift] : wagers;
      const payout = roulettePayout(all, number, vipMods().tableTip);
      state.roulette = { wagers, gift, number, payout };
      return state.roulette;
    },
    claimRoulette() {
      const spin = state.roulette;
      if (!spin) return null;
      state.roulette = null;
      const { wagers, gift, number, payout } = spin;
      const all = gift ? [...wagers, gift] : wagers;
      if (all.some((w) => w.bet.kind === 'number' && rouletteWins(w.bet, number))) {
        state.stats.rouletteNumbers++;
      }
      // Lo apostado es lo que pagaste: la ficha de la casa, si ganó, es todo ganancia.
      const stake = wagersTotal(wagers);
      const result: TableResult = { table: 'roulette', stake, free: stake.lte(0), payout };
      payTable(result);
      return result;
    },

    dealBlackjack(choice) {
      const status = tableStatus('blackjack');
      if (state.blackjack || !status.unlocked) return null;
      let stake: Decimal;
      if (choice === 'free') {
        if (status.freePlays <= 0) return null;
        stake = useFreePlay('blackjack');
      } else {
        stake = choice.floor();
        if (status.waitMs > 0 || stake.lt(1) || stake.gt(state.money) || stake.gt(currentCap())) {
          return null;
        }
        chargeBet('blackjack', stake, betWait(stake, currentCap(), vipMods().betCapMult));
      }
      const { player, dealer } = dealBlackjack(eventRng);
      const hand: BlackjackHand = {
        stake,
        free: choice === 'free',
        doubled: false,
        player,
        dealer,
        done: false,
        payout: new Decimal(0),
      };
      state.blackjack = settledOnDeal(player, dealer) ? finishBlackjack(hand) : hand;
      return state.blackjack;
    },
    hitBlackjack() {
      const hand = liveBlackjack();
      if (!hand) return null;
      hand.player.push(drawCard(eventRng));
      if (isBust(hand.player) || handTotal(hand.player).total >= BLACKJACK_RULES.target) {
        finishBlackjack(hand);
      }
      return hand;
    },
    standBlackjack() {
      const hand = liveBlackjack();
      return hand && finishBlackjack(hand);
    },
    doubleBlackjack() {
      const hand = liveBlackjack();
      if (!hand || !blackjackCanDouble(hand)) return null;
      if (!hand.free) {
        // Lo de más se paga y alarga la espera: la de la mesa sale de todo lo puesto.
        const cap = currentCap();
        const { betCapMult } = vipMods();
        const extraMs =
          betWait(hand.stake.mul(2), cap, betCapMult) - betWait(hand.stake, cap, betCapMult);
        const wait = state.tables.blackjack ?? { cooldownMs: 0, totalMs: 0 };
        state.tables.blackjack =
          wait.cooldownMs > 0
            ? { cooldownMs: wait.cooldownMs + extraMs, totalMs: wait.totalMs + extraMs }
            : { cooldownMs: extraMs, totalMs: extraMs };
        state.money = state.money.sub(hand.stake);
        events.emit('table:played', { table: 'blackjack', stake: hand.stake, free: false });
        emitMoney(hand.stake.neg());
      }
      hand.doubled = true;
      hand.player.push(drawCard(eventRng));
      return finishBlackjack(hand);
    },
    canDoubleBlackjack() {
      const hand = liveBlackjack();
      return hand !== null && blackjackCanDouble(hand);
    },
    claimBlackjack() {
      const open = state.blackjack;
      if (!open) return null;
      const hand = open.done ? open : finishBlackjack(open);
      state.blackjack = null;
      if (isNatural(hand.player)) state.stats.blackjackNaturals++;
      const stake = hand.doubled ? hand.stake.mul(2) : hand.stake;
      const result: TableResult = {
        table: 'blackjack',
        stake,
        free: hand.free,
        payout: hand.payout,
      };
      payTable(result);
      return result;
    },

    grantFreeSpin: grantSpin,

    spinWheel() {
      if (state.freeSpins <= 0) return null;
      state.wheelResult ??= rollWheel(eventRng);
      events.emit('wheel:spun', { slice: state.wheelResult });
      return state.wheelResult;
    },
    claimWheel() {
      const slice = state.wheelResult;
      const def = slice === null ? undefined : WHEEL_SLICES[slice];
      if (slice === null || !def) return null;
      state.wheelResult = null;
      state.freeSpins = Math.max(0, state.freeSpins - 1);
      const outcome = applyReward(def.reward);
      events.emit('wheel:claimed', { slice, prize: def.id, outcome });
      return outcome;
    },

    upgradeLevel: (id) => state.upgrades[id] ?? 0,

    quoteUpgrade(id, mode) {
      const def = getUpgrade(id);
      if (!def) throw new Error(`Mejora desconocida: ${id}`);
      return quoteUpgrade(def, state.upgrades[id] ?? 0, state.money, mode);
    },

    buyUpgrade(id, mode) {
      const def = getUpgrade(id);
      if (!def) return false;
      const level = state.upgrades[id] ?? 0;
      const quote = quoteUpgrade(def, level, state.money, mode);
      if (quote.maxed || !quote.affordable) return false;
      played();
      const comboMaxBefore = mods().comboMax;
      state.money = state.money.sub(quote.cost);
      state.upgrades[id] = level + quote.count;
      events.emit('upgrade:bought', { id, level: level + quote.count, count: quote.count });
      emitMoney(quote.cost.neg());
      if (mods().comboMax !== comboMaxBefore)
        events.emit('combo:changed', { ...comboInfo(), lost: false });
      // Barra Exprés puede dejar la barra llena: caen los huevos ya.
      dropWhileFull();
      emitBar();
      return true;
    },

    ownsAbility: (id) => state.abilities[id] !== undefined,
    abilityReady: (id) => (state.abilities[id]?.cooldownMs ?? 1) === 0,

    buyAbility(id) {
      const def = getAbility(id);
      if (!def || state.abilities[id] || state.money.lt(def.price)) return false;
      played();
      const cost = new Decimal(def.price);
      state.money = state.money.sub(cost);
      state.abilities[id] = { cooldownMs: 0 };
      events.emit('ability:bought', { id });
      emitMoney(cost.neg());
      return true;
    },

    useAbility,

    replaceState(next) {
      state = next;
      resetRun();
      events.emit('state:replaced', {});
    },

    chips: () => chipsOf(state),

    rebirth() {
      const result = rebirthState(state);
      if (!result) return null;
      state = result.state;
      resetRun();
      // Los logros de renacer se anotan en el próximo tick: si saltaran ahora, sus carteles
      // nacerían en las escenas que 'state:replaced' está por reiniciar.
      recheckAchievements = true;
      events.emit('rebirth:done', { chips: result.chips, rebirths: state.stats.rebirths });
      events.emit('state:replaced', {});
      return result.chips;
    },

    vipModifiers: vipMods,
    vipLevel: (id) => state.vip[id] ?? 0,

    quoteVip(id) {
      const def = getVip(id);
      if (!def) throw new Error(`Mejora VIP desconocida: ${id}`);
      return quoteVip(def, state.vip[id] ?? 0, state.chips, !vipUnlocked(state.vip, def));
    },

    buyVip(id) {
      const def = getVip(id);
      if (!def) return false;
      const level = state.vip[id] ?? 0;
      const quote = quoteVip(def, level, state.chips, !vipUnlocked(state.vip, def));
      if (quote.maxed || !quote.affordable) return false;
      const moneyBefore = startingMoney(state.vip);
      state.chips -= quote.cost;
      state.vip = { ...state.vip, [id]: level + 1 };
      events.emit('vip:bought', { id, level: level + 1, cost: quote.cost });
      // Capital Inicial comprado a mitad de partida: la diferencia llega ya mismo.
      const gift = startingMoney(state.vip).sub(moneyBefore);
      if (gift.gt(0)) {
        state.money = state.money.add(gift);
        emitMoney(gift);
      }
      // Mamá Veterana puede dejar la barra llena: caen los huevos ya.
      dropWhileFull();
      emitBar();
      return true;
    },
    debt: () => debtStatus(state),
    quotePayment: (share) => quotePayment(state, share),
    payDebt: (share) => pay(quotePayment(state, share)),
    quoteSettle: () => quoteSettle(state),
    settleDebt: () => pay(state.money),
    finishLesson(id) {
      if (!state.lessons.includes(id)) state.lessons.push(id);
    },
    finishIntro() {
      state.introSeen = true;
    },
    finishEnding() {
      if (state.endingSeen || !debtStatus(state).clear) return;
      state.endingSeen = true;
      events.emit('ending:seen', {});
    },
  };
}
