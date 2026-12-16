/**
 * Las acciones del jugador sobre el estado (click a Mamá, tocar un huevo, comprar, usar una
 * habilidad) y el paso del tiempo (`tick`). Cambian el estado al instante y emiten eventos para
 * que la presentación anime (docs/GDD.md §2 y §5).
 */
import Decimal from 'break_eternity.js';
import { getAbility } from '../data/abilities.ts';
import { getRarity, rarityIndex, type RarityId } from '../data/rarities.ts';
import { getUpgrade } from '../data/upgrades.ts';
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
import { EventBus, type GameEvents } from './events.ts';
import { rollEgg, type RollOptions } from './rarity.ts';
import type { Rng } from './rng.ts';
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

export interface ComboInfo {
  /** Clicks rápidos seguidos. Sube aunque el máximo sea 0 (el tono del pop lo sigue). */
  count: number;
  /** Multiplicador de progreso actual. */
  mult: number;
  /** Combo máximo que cuenta para el multiplicador (Racha Gatuna). */
  max: number;
}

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
  /** Multiplicador de dinero de las mejoras y los buffs (sin Mamá ni Álbum). */
  moneyMult(): Decimal;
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
}

export function createGame(initial: GameState, rng: Rng): GameCore {
  let state = initial;
  const events = new EventBus<GameEvents>();

  // Reloj del juego y estado que no se guarda: el combo y la fracción de click automático.
  let clock = 0;
  let lastClickAt: number | null = null;
  let combo = 0;
  let autoClickCarry = 0;

  // Por ahora las mejoras; el VIP (Hito 7) se suma aquí.
  const mods = (): Modifiers => upgradeModifiers(state.upgrades);
  const buffMult = (stat: Buff['stat']): number =>
    state.buffs.reduce((m, b) => (b.stat === stat ? m * b.mult : m), 1);

  const required = (): number => clicksRequired(state.momLevel, mods().barMult);
  const power = (): number => mods().clickPower * buffMult('clickPower');
  const perBar = (): number => mods().eggsPerBar;
  const capacity = (): number => BASE_BASKET_CAPACITY;
  const rollOptions = (): RollOptions => {
    const m = mods();
    return { luckLevel: m.luck, cosmicUnlocked: false, goldenMult: m.goldenMult };
  };
  const moneyMult = (): Decimal => mods().moneyMult.mul(buffMult('money'));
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

  const dropEgg = (): void => {
    const minRarity = state.nextEggMinRarity ?? undefined;
    state.nextEggMinRarity = null;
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
      for (let i = 0; i < Math.min(perBar(), free); i++) dropEgg();
      state.barProgress -= required();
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

    const auto = accrueAutoClicks(autoClickCarry, mods().autoClicks, dt);
    autoClickCarry = auto.carry;
    for (let i = 0; i < auto.clicks; i++) autoClick();
  };

  const useAbility = (id: string): boolean => {
    const def = getAbility(id);
    const ability = state.abilities[id];
    if (!def || !ability || ability.cooldownMs > 0) return false;
    ability.cooldownMs = def.cooldownMs;
    events.emit('ability:used', { id });
    const effect = def.effect;
    switch (effect.kind) {
      case 'buff': {
        const buff: Buff = {
          source: id,
          stat: effect.stat,
          mult: effect.mult,
          msLeft: effect.durationMs,
          durationMs: effect.durationMs,
        };
        state.buffs.push(buff);
        events.emit('buff:started', { buff: { ...buff } });
        break;
      }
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

  return {
    get state() {
      return state;
    },
    events,

    clickMom() {
      state.stats.momClicks++;
      // El combo cuenta siempre (también con la canasta llena): sube si el click llega rápido,
      // se mantiene si llega antes de que se pierda y vuelve a 0 si llega tarde.
      setCombo(comboAfterClick(combo, lastClickAt === null ? Infinity : clock - lastClickAt));
      lastClickAt = clock;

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
      state.eggs.splice(index, 1);
      openEgg(egg);
      // Si la barra estaba llena esperando lugar, el huevo que faltaba cae ahora mismo.
      dropWhileFull();
      emitBar();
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
      lastClickAt = null;
      combo = 0;
      autoClickCarry = 0;
      events.emit('state:replaced', {});
    },
  };
}
