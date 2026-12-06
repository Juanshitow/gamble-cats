/**
 * Las acciones del jugador sobre el estado: click a Mamá y tocar un huevo. Cambian el estado al
 * instante y emiten eventos para que la presentación anime (docs/GDD.md §2).
 */
import { getRarity } from '../data/rarities';
import {
  BASE_BASKET_CAPACITY,
  BASE_CLICK_POWER,
  BASE_EGGS_PER_BAR,
  XP_PER_EGG,
  catMoney,
  clicksRequired,
  momXpToNext,
} from './economy';
import { EventBus, type GameEvents } from './events';
import { DEFAULT_RARITY_OPTIONS, rollEgg, type RarityOptions } from './rarity';
import type { Rng } from './rng';
import type { Egg, GameState } from './state';

export interface GameCore {
  readonly state: GameState;
  readonly events: EventBus<GameEvents>;
  clickMom(): void;
  /** Toca un huevo: lo agrieta o, si era el último toque, lo abre. `false` si no existe. */
  tapEgg(eggId: number): boolean;
  clicksRequired(): number;
  clickPower(): number;
  eggsPerBar(): number;
  basketCapacity(): number;
  /** Barra llena y canasta llena: hay que abrir huevos para seguir. */
  isBarBlocked(): boolean;
  /** Opciones de la tirada de rareza (suerte, Cósmico): las usan el huevo y la tabla del Catdex. */
  rarityOptions(): RarityOptions;
  /** Cambia la partida entera (cargar o importar un guardado). */
  replaceState(state: GameState): void;
}

export function createGame(initial: GameState, rng: Rng): GameCore {
  let state = initial;
  const events = new EventBus<GameEvents>();

  // Por ahora todo sale de los valores base; las mejoras (Hito 5) y el VIP (Hito 7) se suman aquí.
  const required = (): number => clicksRequired(state.momLevel);
  const power = (): number => BASE_CLICK_POWER;
  const perBar = (): number => BASE_EGGS_PER_BAR;
  const capacity = (): number => BASE_BASKET_CAPACITY;
  const rarityOptions = (): RarityOptions => DEFAULT_RARITY_OPTIONS;
  const freeSpace = (): number => capacity() - state.eggs.length;
  const blocked = (): boolean => state.barProgress >= required() && freeSpace() <= 0;

  const emitBar = (): void => {
    events.emit('bar:changed', {
      progress: state.barProgress,
      required: required(),
      blocked: blocked(),
    });
  };

  const dropEgg = (): void => {
    const roll = rollEgg(rng, rarityOptions());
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
    events.emit('money:changed', { money: state.money, delta: money });
    gainXp(XP_PER_EGG);
  };

  return {
    get state() {
      return state;
    },
    events,

    clickMom() {
      state.stats.momClicks++;
      if (blocked()) {
        events.emit('mom:clicked', { gained: 0 });
        emitBar();
        return;
      }
      const gained = power();
      state.barProgress += gained;
      events.emit('mom:clicked', { gained });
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

    clicksRequired: required,
    clickPower: power,
    eggsPerBar: perBar,
    basketCapacity: capacity,
    isBarBlocked: blocked,
    rarityOptions,

    replaceState(next) {
      state = next;
      events.emit('state:replaced', {});
    },
  };
}
