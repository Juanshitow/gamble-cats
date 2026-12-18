/**
 * Las acciones del jugador sobre el estado (click a Mamá, tocar un huevo, comprar, usar una
 * habilidad) y el paso del tiempo (`tick`). Cambian el estado al instante y emiten eventos para
 * que la presentación anime (docs/GDD.md §2 y §5).
 */
import Decimal from 'break_eternity.js';
import { getAbility } from '../data/abilities.ts';
import { CHIP_PRIZES, DEALER, GOLDEN_CHIP, WHEEL_SLICES, type Reward } from '../data/events.ts';
import { getRarity, rarityIndex, type RarityId } from '../data/rarities.ts';
import { getUpgrade } from '../data/upgrades.ts';
import { AUTO_OPEN_MAX_RARITY, AUTO_OPEN_MS, getVip } from '../data/vip.ts';
import {
  AUTO_CLICK_CRIT_FACTOR,
  BASE_BASKET_CAPACITY,
  CRIT_MULT,
  XP_PER_EGG,
  catMoney,
  clicksRequired,
  comboMult,
  momXpToNext,
} from './economy.ts';
import { achievementMult, newAchievements } from './achievements.ts';
import { EventBus, type GameEvents } from './events.ts';
import { createIncomeMeter } from './income.ts';
import { rollWheel } from './minigames/wheel.ts';
import type { RewardOutcome } from './rewards.ts';
import { rollEgg, type RollOptions } from './rarity.ts';
import { chipsOf, rebirthState, type ChipsSummary } from './rebirth.ts';
import { createRng, type Rng } from './rng.ts';
import type { Buff, Egg, GameState } from './state.ts';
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
  activeDealer(): ActiveEvent | null;
  /** Aceptar el giro gratis del crupier. `false` si ya se fue. */
  acceptDealer(id: number): boolean;
  /** Hace llegar al crupier ya mismo (depuración y tests). */
  summonDealer(): void;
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
}

export function createGame(initial: GameState, rng: Rng, options: GameOptions = {}): GameCore {
  let state = initial;
  const events = new EventBus<GameEvents>();
  const eventRng = options.eventRng ?? createRng(DEFAULT_EVENT_SEED);

  // Reloj del juego y estado que no se guarda: el combo y la fracción de click automático.
  let clock = 0;
  let lastClickAt: number | null = null;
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
    income.reset();
    resetEvents();
  };

  // Eventos aleatorios (no se guardan: al recargar se sortean de nuevo, no hay progreso offline).
  let nextEventId = 1;
  let chip: ActiveEvent | null = null;
  let dealer: ActiveEvent | null = null;
  const between = (min: number, max: number): number => min + eventRng.next() * (max - min);
  const rollChipWait = (): number =>
    between(GOLDEN_CHIP.minIntervalMs, GOLDEN_CHIP.maxIntervalMs) / mods().chipFrequency;
  const rollDealerWait = (): number =>
    between(DEALER.minIntervalMs, DEALER.maxIntervalMs) / vipMods().dealerFrequency;
  let chipWait = 0;
  let dealerWait = 0;
  const resetEvents = (): void => {
    chip = null;
    dealer = null;
    chipWait = rollChipWait();
    dealerWait = rollDealerWait();
  };

  // Las mejoras de la Tienda con las de la Tienda VIP encima.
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
  const moneyMult = (): Decimal => mods().moneyMult.mul(buffMult('money')).mul(achMult());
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

  /** Cae un huevo. Con `forced` (premios de eventos) es como mínimo de esa rareza. */
  const dropEgg = (forced?: RarityId): void => {
    let minRarity = forced;
    if (!forced) {
      minRarity = state.nextEggMinRarity ?? undefined;
      state.nextEggMinRarity = null;
    }
    const roll = rollEgg(rng, rollOptions(), minRarity);
    const egg: Egg = { id: state.nextEggId++, ...roll, tapsLeft: getRarity(roll.rarity).taps };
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
      for (let i = 0; i < count; i++) dropEgg();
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
      events.emit('mom:levelUp', { level: state.momLevel });
    }
  };

  const openEgg = (egg: Egg): void => {
    const discovered = Object.keys(state.catdex).length;
    const money = catMoney({
      rarity: egg.rarity,
      variant: egg.variant,
      momLevel: state.momLevel,
      discoveredSpecies: discovered,
      extraMult: moneyMult(),
    });

    const isNew = !state.catdex[egg.catId];
    const entry = (state.catdex[egg.catId] ??= { seenGolden: false, seenHolo: false });
    let isNewVariant = false;
    if (egg.variant === 'golden' && !entry.seenGolden) isNewVariant = entry.seenGolden = true;
    if (egg.variant === 'holo' && !entry.seenHolo) isNewVariant = entry.seenHolo = true;

    state.cats[egg.catId] = (state.cats[egg.catId] ?? 0) + 1;
    state.money = state.money.add(money);
    state.stats.eggsOpened++;
    state.stats.moneyEarned = state.stats.moneyEarned.add(money);
    income.add(clock, money);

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
        events.emit('eggs:incoming', { count: reward.count });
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

  const summonDealer = (): void => {
    if (dealer) events.emit('dealer:left', { id: dealer.id, accepted: false });
    dealer = { id: nextEventId++, msLeft: DEALER.visitMs };
    dealerWait = rollDealerWait();
    events.emit('dealer:arrived', { id: dealer.id, visitMs: DEALER.visitMs });
  };

  /** Cuenta regresiva de la Ficha y del crupier: aparecen, y se van si nadie los clickea. */
  const advanceEvents = (dt: number): void => {
    if (chip) {
      chip.msLeft -= dt;
      if (chip.msLeft <= 0) {
        const id = chip.id;
        chip = null;
        events.emit('chip:expired', { id });
      }
    } else {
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
    } else {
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
    if (dt === 0) return;
    clock += dt;

    if (lastClickAt !== null && comboExpired(combo, clock - lastClickAt)) setCombo(0);
    for (const buff of advanceBuffs(state.buffs, dt))
      events.emit('buff:ended', { buff: { ...buff } });
    for (const id of advanceCooldowns(state.abilities, dt)) events.emit('ability:ready', { id });
    advanceEvents(dt);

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
      dealer = null;
      events.emit('dealer:left', { id, accepted: true });
      // Todavía no hay minijuegos: el crupier siempre ofrece la Rueda (GDD §6).
      grantSpin();
      return true;
    },
    summonDealer,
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
  };
}
