/**
 * Simulador de balance (docs/GDD.md §11): un "jugador robot" que juega con el GameCore real (la
 * misma lógica que el juego, sin copiarla) y anota cuándo llega a cada momento del ritmo objetivo.
 *
 * Cómo juega:
 * - Hace `cps` clicks por segundo (4,5: una persona, no un robot). Cada click es a Mamá o un toque a un huevo (abre los huevos en
 *   cuanto caen, uno por uno).
 * - Al abrir un huevo espera su revelación (data/reveal.ts) y tarda un poco en cerrar la tarjeta
 *   (más si el gato es nuevo: se queda mirándolo).
 * - Compra lo que "se paga más rápido": para cada mejora y habilidad estima cuánto sube el ingreso
 *   por segundo y elige la de menor `costo / aumento + tiempo para juntar el dinero`. Si la mejor
 *   todavía no le alcanza, ahorra para ella.
 * - Usa cada habilidad en cuanto está lista.
 * - Renace apenas el canje llega al mínimo (hasta `rebirths` veces) y gasta las fichas en la
 *   Árbol Cósmico: compra la mejora que más rinde por ficha (si no le alcanza, ahorra para ella).
 * - Con el Abrelatas no toca los huevos hasta Épico: sigue clickeando a Mamá y se abren solos.
 * - Paga la deuda (GDD §12b): abona lo que le sobra antes de cada renacer y, cuando a un pagaré le faltan
 *   `debtMinutes` minutos de ingresos o menos, deja de comprar y junta hasta terminarlo.
 * - Con `casino` > 0 juega al Rasca y Gana (regalo del primer renacer): apuesta esa parte de su
 *   dinero cada vez que la mesa está lista.
 */
import Decimal from 'break_eternity.js';
import { ABILITIES, getAbility } from '../../src/data/abilities.ts';
import { RARITIES, RARITY_IDS, getRarity, type RarityId } from '../../src/data/rarities.ts';
import { CARD_POP_MS, needsCard, revealTier } from '../../src/data/reveal.ts';
import { UPGRADES } from '../../src/data/upgrades.ts';
import { AUTO_OPEN_MAX_RARITY, VIP_UPGRADES, getVip, type VipDef } from '../../src/data/vip.ts';
import { VARIANTS } from '../../src/data/variants.ts';
import {
  AUTO_CLICK_CRIT_FACTOR,
  FAT_EGG_EVERY,
  FAT_EGG_MULT,
  NEW_CAT_MULT,
  CRIT_MULT,
  MAX_TICK_MS,
  albumMult,
  clicksRequired,
  comboMult,
  momMoneyMult,
} from '../../src/core/economy.ts';
import { createGame, type GameCore } from '../../src/core/game.ts';
import { rarityChances, variantChance, type RollOptions } from '../../src/core/rarity.ts';
import type { RewardOutcome } from '../../src/core/rewards.ts';
import { chipsFromInventory } from '../../src/core/rebirth.ts';
import { createRng } from '../../src/core/rng.ts';
import { createInitialState } from '../../src/core/state.ts';
import { upgradeModifiers, type Modifiers } from '../../src/core/upgrades.ts';
import { vipModifiers, withVip } from '../../src/core/vip.ts';

export interface SimOptions {
  seed: number;
  /** Clicks por segundo del jugador (Mamá o huevos). */
  cps: number;
  /** Cuánto juega, en minutos de juego. */
  minutes: number;
  /** Tiempo para cerrar la tarjeta después de que aparece (ms). */
  closeMs: number;
  /** Tiempo extra mirando la tarjeta de un gato nuevo (ms). */
  newCatMs: number;
  /** Tiempo que le lleva cada compra (abrir la Tienda, elegir, clickear) en ms. */
  buyMs: number;
  /**
   * Patita Barredora: lo que tarda en pasar el mouse de un huevo al siguiente (ms). Barrer 20
   * huevos en zigzag lleva un segundo y medio, más o menos.
   */
  sweepMs: number;
  /** Si el jugador atiende los eventos (Hito 6). `false` = como antes del Hito 6. */
  events: boolean;
  /** Probabilidad de ver y clickear cada Ficha Dorada a tiempo. */
  chipChance: number;
  /** Lo que tarda en reaccionar a una Ficha o al Crupier (ms). */
  reactMs: number;
  /** Girar la Rueda y cobrar: el giro dura unos 4 s, más el click de cobrar (ms). */
  wheelMs: number;
  /** Cuántas veces renace (apenas puede). 0 = nunca, como antes del Hito 7. */
  rebirths: number;
  /** Lo que tarda en renacer: confirmar, la animación y comprar en el Árbol Cósmico (ms). */
  rebirthMs: number;
  /** Desde cuántos minutos de ingresos se pone a juntar para el pagaré en curso (0 = nunca paga). */
  debtMinutes: number;
  /** Qué parte del dinero apuesta cada vez que la mesa está lista (0 = no juega en el casino). */
  casino: number;
  /** Solo se acerca a la mesa si la apuesta vale al menos estos minutos de ganancias (o es gratis). */
  casinoMinMinutes: number;
  /** Lo que tarda una jugada: abrir la mesa, apostar, "raspar todo" y cerrar (ms). */
  casinoMs: number;
}

export const DEFAULT_SIM: Omit<SimOptions, 'seed'> = {
  cps: 4.5,
  minutes: 60,
  closeMs: 500,
  newCatMs: 1500,
  buyMs: 1000,
  sweepMs: 80,
  events: true,
  chipChance: 0.9,
  reactMs: 1500,
  wheelMs: 5500,
  rebirths: 3,
  rebirthMs: 15_000,
  debtMinutes: 5,
  casino: 0,
  casinoMinMinutes: 1,
  casinoMs: 5000,
};

/**
 * Lo que el jugador simulado cree que rinde un nivel de Capital Inicial y del Telescopio (como
 * fracción del ingreso). No se pueden medir con el ingreso por segundo: son su "olfato".
 */
const SEED_MONEY_GAIN = 0.05;
const TELESCOPE_GAIN = 0.02;
/**
 * Fichas Doradas y Crupier más seguido (Señuelo Dorado, Cliente Habitual): los eventos no entran en
 * el cálculo de ingreso, así que el simulado les da una ganancia chica fija por nivel.
 */
const EVENT_FREQUENCY_GAIN = 0.03;

/** Los momentos del ritmo objetivo (GDD §11), en segundos de juego (null = no llegó). */
export interface Milestones {
  firstEgg: number | null;
  firstUpgrade: number | null;
  firstEpic: number | null;
  firstAbility: number | null;
  rebirthReady: number | null;
  /** Segundos desde el primer renacer hasta que se puede renacer otra vez. */
  secondRebirth: number | null;
  /** Segundos desde el segundo renacer hasta el tercero. */
  thirdRebirth: number | null;
  firstMythic: number | null;
}

export const MILESTONE_KEYS = [
  'firstEgg',
  'firstUpgrade',
  'firstEpic',
  'firstAbility',
  'rebirthReady',
  'secondRebirth',
  'thirdRebirth',
  'firstMythic',
] as const satisfies readonly (keyof Milestones)[];

export interface Snapshot {
  minute: number;
  /** Partida en curso (1 = antes del primer renacer). */
  run: number;
  momLevel: number;
  money: Decimal;
  /** Dinero ganado en el último minuto. */
  incomePerMin: Decimal;
  /** Niveles de mejoras comprados en total. */
  upgradeLevels: number;
  luck: number;
  chips: number;
  eggsOpened: number;
  /** Clicks a Mamá por huevo que cayó desde la foto anterior (¿clickear sigue importando?). */
  clicksPerEgg: number;
  /** Huevos abiertos por minuto desde la foto anterior. */
  eggsPerMin: number;
}

export interface Purchase {
  /** Segundo de juego. */
  t: number;
  id: string;
  level: number;
  /** Comprada con fichas en el Árbol Cósmico, al terminar la partida número `vip`. */
  vip?: number;
}

/**
 * De dónde sale el dinero. `eggs`, `fat` (lo que suma ser gordo), `newCats` (lo que suma ser gato
 * nuevo) y `gifts` son jugar (llenar la barra y abrir); `happyHour` y `eggRain`, habilidades compradas; `frenzy`, `furious`, `loot` y `eventEggs`, eventos.
 * Lo que un buff multiplica cuenta para el buff; el huevo sin buff, para el juego.
 */
export const MONEY_SOURCES = [
  'eggs',
  'fat',
  'newCats',
  'gifts',
  'happyHour',
  'eggRain',
  'frenzy',
  'furious',
  'loot',
  'eventEggs',
  'casino',
] as const;
export type MoneySource = (typeof MONEY_SOURCES)[number];
export const SOURCE_GROUPS = {
  play: ['eggs', 'fat', 'newCats', 'gifts'],
  abilities: ['happyHour', 'eggRain'],
  events: ['frenzy', 'furious', 'loot', 'eventEggs'],
  casino: ['casino'],
} as const satisfies Record<string, readonly MoneySource[]>;

/** Una partida terminada con un renacer. */
export interface RunResult {
  /** Segundos que duró (desde el renacer anterior o el inicio). */
  seconds: number;
  chips: number;
  eggsOpened: number;
  /** Dinero ganado en esta partida, por origen. */
  sources: Record<MoneySource, number>;
  /** La espera más larga sin poder comprar nada (segundos) y cuántas compras hizo. */
  longestGap: number;
  purchases: number;
}

export interface SimResult {
  milestones: Milestones;
  snapshots: Snapshot[];
  purchases: Purchase[];
  runs: RunResult[];
  /** Jugadas en el casino: cuántas, cuánto apostó (con su dinero) y cuánto le pagaron en total. */
  casino: { plays: number; staked: Decimal; paid: Decimal };
  /** Dinero ganado por rareza en los primeros 30 min y en total. */
  moneyByRarity: { early: Record<RarityId, Decimal>; total: Record<RarityId, Decimal> };
  final: Pick<GameCore, 'state'>;
  /** En qué segundo terminó cada pagaré (los que llegó a pagar) y en qué partida iba. */
  notes: { t: number; run: number }[];
}

const SNAPSHOT_MINUTES = [5, 10, 20, 30, 45, 60, 90, 120, 150, 180, 240];
const EARLY_MS = 30 * 60_000;

/**
 * Lo que tarda en verse la revelación de un huevo y cerrarse su tarjeta (ms). Los repetidos de
 * Épico para abajo no tienen tarjeta (revelación rápida): van a la columna y no hacen esperar.
 */
function revealWaitMs(
  reveal: { rarity: RarityId; isNew: boolean; isNewVariant: boolean },
  opts: SimOptions,
): number {
  if (!needsCard(reveal)) return 0;
  const tier = revealTier(reveal.rarity);
  return tier.cardAtMs + CARD_POP_MS + opts.closeMs + (reveal.isNew ? opts.newCatMs : 0);
}

/** Lo que cuesta abrir un huevo: barrerlo si la Patita Barredora alcanza, si no clickearlo. */
function openTapMs(rarity: RarityId, mods: Modifiers, opts: SimOptions, autoOpen: boolean): number {
  const r = getRarity(rarity);
  // Con el Abrelatas se abren solos mientras sigue clickeando a Mamá.
  if (autoOpen && RARITY_IDS.indexOf(rarity) <= RARITY_IDS.indexOf(AUTO_OPEN_MAX_RARITY)) return 0;
  return RARITY_IDS.indexOf(rarity) < mods.sweepRarities
    ? opts.sweepMs
    : r.taps * (1000 / opts.cps);
}

interface IncomeContext {
  game: GameCore;
  opts: SimOptions;
  /** Combo promedio que viene logrando el jugador al clickear a Mamá. */
  avgCombo: number;
}

/**
 * Ingreso estimado por segundo con estos modificadores (y el nivel de Mamá actual): huevos por
 * segundo × dinero por huevo. Un ciclo = clickear hasta llenar la barra + abrir los huevos.
 */
function incomeRate(
  ctx: IncomeContext,
  mods: Modifiers,
  moneyBonus = 1,
  autoOpen = ctx.game.vipModifiers().autoOpen,
): number {
  const { game, opts } = ctx;
  const state = game.state;
  const roll: RollOptions = {
    ...game.rollOptions(),
    luckLevel: mods.luck,
    goldenMult: mods.goldenMult,
  };
  const chances = rarityChances(roll);

  let baseEv = 0;
  let openMs = 0;
  for (const r of RARITIES) {
    const p = chances[r.id];
    baseEv += p * r.baseValue;
    const reveal = { rarity: r.id, isNew: false, isNewVariant: false };
    openMs += p * (openTapMs(r.id, mods, opts, autoOpen) + revealWaitMs(reveal, opts));
  }
  let variantEv = 1;
  for (const v of VARIANTS) variantEv += (v.moneyMult - 1) * variantChance(v.id, roll);

  const moneyPerEgg =
    baseEv *
    variantEv *
    momMoneyMult(state.momLevel).toNumber() *
    albumMult(Object.keys(state.catdex).length) *
    mods.moneyMult.toNumber() *
    moneyBonus;

  const required = clicksRequired(state.momLevel, mods.barMult);
  const perClick =
    mods.clickPower *
    comboMult(ctx.avgCombo, mods.comboMax) *
    (1 + (CRIT_MULT - 1) * mods.critChance);
  const autoPerSec =
    mods.autoClicks *
    mods.clickPower *
    (1 + (CRIT_MULT - 1) * mods.critChance * AUTO_CLICK_CRIT_FACTOR);
  const manualPerSec = perClick * opts.cps;
  const openSec = (mods.eggsPerBar * openMs) / 1000;
  // Mientras abre huevos la Patita sigue sumando; el resto lo pone clickeando.
  const clickSec = Math.max(0, (required - autoPerSec * openSec) / (manualPerSec + autoPerSec));
  const cycleSec = clickSec + openSec;
  // Uno de cada FAT_EGG_EVERY huevos de la barra es gordo.
  const fatBonus = 1 + (FAT_EGG_MULT - 1) / FAT_EGG_EVERY;
  return (mods.eggsPerBar * moneyPerEgg * fatBonus) / cycleSec;
}

/** Dinero esperado de un huevo con rareza mínima (Todo al Rojo) menos el de uno normal. */
function minRarityBonus(ctx: IncomeContext, rarity: RarityId): number {
  const roll = ctx.game.rollOptions();
  const chances = rarityChances(roll);
  const min = RARITY_IDS.indexOf(rarity);
  let all = 0;
  let top = 0;
  let topP = 0;
  RARITIES.forEach((r, i) => {
    all += chances[r.id] * r.baseValue;
    if (i >= min) {
      top += chances[r.id] * r.baseValue;
      topP += chances[r.id];
    }
  });
  const state = ctx.game.state;
  const mult =
    momMoneyMult(state.momLevel).toNumber() *
    albumMult(Object.keys(state.catdex).length) *
    ctx.game.modifiers().moneyMult.toNumber();
  return topP > 0 ? (top / topP - all) * mult : 0;
}

interface Option {
  kind: 'upgrade' | 'ability';
  id: string;
  cost: Decimal;
  /** Aumento del ingreso por segundo. */
  gain: number;
}

function buyOptions(ctx: IncomeContext): Option[] {
  const { game } = ctx;
  const levels = game.state.upgrades;
  const vip = game.vipModifiers();
  const now = incomeRate(ctx, withVip(upgradeModifiers(levels), vip));
  const options: Option[] = [];
  for (const def of UPGRADES) {
    const quote = game.quoteUpgrade(def.id, 1);
    if (quote.maxed) continue;
    const next = withVip(upgradeModifiers({ ...levels, [def.id]: (levels[def.id] ?? 0) + 1 }), vip);
    options.push({
      kind: 'upgrade',
      id: def.id,
      cost: quote.cost,
      gain: incomeRate(ctx, next) - now,
    });
  }
  for (const def of ABILITIES) {
    if (game.ownsAbility(def.id)) continue;
    const cooldownSec = def.cooldownMs / 1000;
    const effect = def.effect;
    let gain = 0;
    if (effect.kind === 'buff' && effect.stat === 'money') {
      gain = (now * (effect.mult - 1) * effect.durationMs) / def.cooldownMs;
    } else if (effect.kind === 'eggRain') {
      // Cada huevo de la lluvia vale lo que un huevo normal.
      gain = (effect.eggs * eggValue(ctx)) / cooldownSec;
    } else if (effect.kind === 'minRarityNext') {
      gain = minRarityBonus(ctx, effect.rarity) / cooldownSec;
    }
    options.push({ kind: 'ability', id: def.id, cost: new Decimal(def.price), gain });
  }
  return options;
}

/** Dinero esperado de un huevo cualquiera con lo que hay ahora. */
function eggValue(ctx: IncomeContext): number {
  const roll = ctx.game.rollOptions();
  const chances = rarityChances(roll);
  let ev = 0;
  for (const r of RARITIES) ev += chances[r.id] * r.baseValue;
  let variantEv = 1;
  for (const v of VARIANTS) variantEv += (v.moneyMult - 1) * variantChance(v.id, roll);
  const state = ctx.game.state;
  return (
    ev *
    variantEv *
    momMoneyMult(state.momLevel).toNumber() *
    albumMult(Object.keys(state.catdex).length) *
    ctx.game.modifiers().moneyMult.toNumber()
  );
}

/**
 * Lo que rinde un nivel más de una mejora VIP, como fracción: el ingreso con ella / sin ella − 1
 * (dinero, suerte, barra, Abrelatas) o las fichas de más con el inventario de la partida que
 * terminó (Mejor Tasa).
 */
function vipGain(ctx: IncomeContext, def: VipDef, lastCats: Record<string, number>): number {
  const { game } = ctx;
  const levels = game.state.vip;
  const next = { ...levels, [def.id]: (levels[def.id] ?? 0) + 1 };
  const shop = upgradeModifiers(game.state.upgrades);
  switch (def.effect) {
    case 'moneyMult':
    case 'luck':
    case 'barMult':
    case 'autoOpen':
    case 'clickPower':
    case 'goldenMult':
    case 'eggChance':
    case 'critChance':
    case 'comboMax':
    case 'autoClicks':
    case 'sweepRarities': {
      const a = vipModifiers(levels);
      const b = vipModifiers(next);
      return (
        incomeRate(ctx, withVip(shop, b), 1, b.autoOpen) /
          incomeRate(ctx, withVip(shop, a), 1, a.autoOpen) -
        1
      );
    }
    case 'lotDiscount': {
      const a = chipsFromInventory(lastCats, vipModifiers(levels).lotDiscount).total;
      const b = chipsFromInventory(lastCats, vipModifiers(next).lotDiscount).total;
      return a > 0 ? b / a - 1 : 0;
    }
    case 'seedMoney':
      return SEED_MONEY_GAIN;
    case 'cosmic':
      return TELESCOPE_GAIN;
    case 'chipFrequency':
    case 'dealerFrequency':
      return EVENT_FREQUENCY_GAIN;
    // El casino se juega por diversión: las mesas las compra aparte (ver `casino` en SimOptions).
    case 'table':
    case 'betCap':
    case 'tableTip':
      return 0;
  }
}

/**
 * Gasta las fichas: la mejora VIP que más rinde por ficha; si no le alcanza, ahorra. Un nodo
 * bloqueado cuenta como "padre + él": si el camino rinde, compra primero el padre.
 */
function spendChips(
  ctx: IncomeContext,
  lastCats: Record<string, number>,
  onBuy: (id: string) => void,
): void {
  const { game } = ctx;
  for (let guard = 0; guard < 100; guard++) {
    let best: VipDef | null = null;
    let bestScore = 0;
    for (const def of VIP_UPGRADES) {
      const quote = game.quoteVip(def.id);
      if (quote.maxed || def.gift) continue;
      let buy = def;
      let score = vipGain(ctx, def, lastCats) / quote.cost;
      if (quote.locked) {
        const parent = def.parent === undefined ? undefined : getVip(def.parent);
        if (!parent) continue;
        const parentQuote = game.quoteVip(parent.id);
        if (parentQuote.locked || parentQuote.maxed) continue;
        buy = parent;
        score =
          (vipGain(ctx, parent, lastCats) + vipGain(ctx, def, lastCats)) /
          (parentQuote.cost + quote.cost);
      }
      if (score > bestScore) {
        best = buy;
        bestScore = score;
      }
    }
    if (!best || !game.buyVip(best.id)) return;
    onBuy(best.id);
  }
}

/** Elige la compra que se paga más rápido. `null` si no hay nada que valga la pena. */
function bestOption(ctx: IncomeContext): Option | null {
  const income = Math.max(1e-9, incomeRate(ctx, ctx.game.modifiers()));
  const money = ctx.game.state.money;
  let best: Option | null = null;
  let bestScore = Infinity;
  for (const o of buyOptions(ctx)) {
    if (o.gain <= 0) continue;
    const cost = o.cost.toNumber();
    const wait = Math.max(0, (cost - money.toNumber()) / income);
    const score = cost / o.gain + wait;
    if (score < bestScore) {
      best = o;
      bestScore = score;
    }
  }
  return best;
}

export function simulate(options: Partial<SimOptions> & { seed: number }): SimResult {
  const opts: SimOptions = { ...DEFAULT_SIM, ...options };
  // Los eventos usan su propia semilla (como en el juego: no cambian qué huevos salen).
  const game = createGame(createInitialState('es'), createRng(opts.seed), {
    eventRng: createRng(opts.seed ^ 0x5eed),
  });
  /** Las decisiones del jugador simulado (¿vio la Ficha a tiempo?). */
  const player = createRng(opts.seed ^ 0xca7);
  const clickMs = 1000 / opts.cps;
  const endMs = opts.minutes * 60_000;
  let t = 0;

  const milestones: Milestones = {
    firstEgg: null,
    firstUpgrade: null,
    firstEpic: null,
    firstAbility: null,
    rebirthReady: null,
    secondRebirth: null,
    thirdRebirth: null,
    firstMythic: null,
  };
  const mark = (key: keyof Milestones): void => {
    if (milestones[key] === null) milestones[key] = t / 1000;
  };
  const zero = (): Record<RarityId, Decimal> =>
    Object.fromEntries(RARITY_IDS.map((id) => [id, new Decimal(0)])) as Record<RarityId, Decimal>;
  const moneyByRarity = { early: zero(), total: zero() };
  const purchases: Purchase[] = [];
  const snapshots: Snapshot[] = [];
  const runs: RunResult[] = [];
  let runStart = 0;
  let runEggsStart = 0;

  // De dónde sale el dinero de esta partida (ver MONEY_SOURCES).
  const noSources = (): Record<MoneySource, number> =>
    Object.fromEntries(MONEY_SOURCES.map((id) => [id, 0])) as Record<MoneySource, number>;
  let sources = noSources();
  /** De qué salió cada huevo que no cayó por llenar la barra, y qué buff de dinero trae. */
  const eggSource = new Map<number, { from: MoneySource; buff: MoneySource }>();
  let incoming: { left: number; from: MoneySource } = { left: 0, from: 'eggs' };
  const hasBuff = (source: string): boolean => game.state.buffs.some((b) => b.source === source);
  const moneyBuff = (): MoneySource => (hasBuff('frenzy') ? 'frenzy' : 'happyHour');
  const addOutcome = (outcome: RewardOutcome): void => {
    if (outcome.kind === 'loot') sources.loot += outcome.money.toNumber();
  };

  /** Gatos que salieron y todavía no miró (tocando un huevo o con el Abrelatas). */
  type Revealed = { rarity: RarityId; isNew: boolean; isNewVariant: boolean };
  const pendingReveals: Revealed[] = [];
  const comboSamples: number[] = [];
  const ctx: IncomeContext = { game, opts, avgCombo: 0 };

  game.events.on('eggs:incoming', (e) => {
    incoming = { left: e.count, from: e.source === 'level' ? 'gifts' : 'eventEggs' };
  });
  game.events.on('ability:used', (e) => {
    const effect = getAbility(e.id)?.effect;
    if (effect?.kind === 'eggRain') incoming = { left: effect.eggs, from: 'eggRain' };
  });
  game.events.on('egg:dropped', (e) => {
    mark('firstEgg');
    let from: MoneySource = hasBuff('click_frenzy') ? 'furious' : 'eggs';
    if (incoming.left > 0) {
      incoming.left--;
      from = incoming.from;
    }
    eggSource.set(e.egg.id, { from, buff: moneyBuff() });
  });
  game.events.on('chip:collected', (e) => addOutcome(e.outcome));
  game.events.on('wheel:claimed', (e) => addOutcome(e.outcome));
  game.events.on('table:paid', (e) => {
    sources.casino += (e.free ? e.payout : e.payout.sub(e.stake)).toNumber();
  });
  game.events.on('cat:revealed', (e) => {
    const origin = eggSource.get(e.egg.id) ?? { from: 'eggs', buff: 'happyHour' };
    eggSource.delete(e.egg.id);
    // De un huevo de la barra: lo normal, lo que sumó ser gordo y lo que sumó el gato nuevo.
    const fatMult = origin.from === 'eggs' && e.egg.fat ? FAT_EGG_MULT : 1;
    const newMult = origin.from === 'eggs' && e.isNew ? NEW_CAT_MULT : 1;
    const plain = e.money.toNumber() / e.egg.moneyMult;
    const base = plain / fatMult / newMult;
    sources[origin.from] += base;
    sources.fat += base * (fatMult - 1);
    sources.newCats += base * fatMult * (newMult - 1);
    sources[origin.buff] += e.money.toNumber() - plain;
    pendingReveals.push({ rarity: e.rarity, isNew: e.isNew, isNewVariant: e.isNewVariant });
    moneyByRarity.total[e.rarity] = moneyByRarity.total[e.rarity].add(e.money);
    if (t < EARLY_MS) moneyByRarity.early[e.rarity] = moneyByRarity.early[e.rarity].add(e.money);
    const idx = RARITY_IDS.indexOf(e.rarity);
    if (idx >= RARITY_IDS.indexOf('epic')) mark('firstEpic');
    if (idx >= RARITY_IDS.indexOf('mythic')) mark('firstMythic');
    if (runs.length === 0 && game.chips().canRebirth) mark('rebirthReady');
  });
  game.events.on('mom:clicked', (e) => {
    comboSamples.push(e.combo);
    if (comboSamples.length > 200) comboSamples.shift();
  });

  /** Deja pasar el tiempo (el core avanza en pasos de hasta MAX_TICK_MS). */
  const wait = (ms: number): void => {
    let left = ms;
    while (left > 0) {
      const step = Math.min(MAX_TICK_MS, left);
      game.tick(step);
      left -= step;
      t += step;
      while (
        snapshots.length < SNAPSHOT_MINUTES.length &&
        t >= (SNAPSHOT_MINUTES[snapshots.length] as number) * 60_000
      ) {
        takeSnapshot(SNAPSHOT_MINUTES[snapshots.length] as number);
      }
    }
  };

  /** Mira una tarjeta o la Rueda: el jugador tarda, pero el reloj del juego está congelado. */
  const watch = (ms: number): void => {
    game.freezeTime(true);
    wait(ms);
    game.freezeTime(false);
  };

  let earnedAtLastSnapshot = new Decimal(0);
  let last = { clicks: 0, dropped: 0, opened: 0 };
  const takeSnapshot = (minute: number): void => {
    const earned = game.state.stats.moneyEarned;
    const prevMinute =
      snapshots.length > 0 ? (snapshots[snapshots.length - 1] as Snapshot).minute : 0;
    const perMin = earned.sub(earnedAtLastSnapshot).div(Math.max(1, minute - prevMinute));
    earnedAtLastSnapshot = earned;
    const stats = game.state.stats;
    const dropped = stats.eggsDropped - last.dropped;
    const clicksPerEgg = dropped > 0 ? (stats.momClicks - last.clicks) / dropped : 0;
    const eggsPerMin = (stats.eggsOpened - last.opened) / Math.max(1, minute - prevMinute);
    last = { clicks: stats.momClicks, dropped: stats.eggsDropped, opened: stats.eggsOpened };
    snapshots.push({
      minute,
      run: runs.length + 1,
      momLevel: game.state.momLevel,
      money: game.state.money,
      incomePerMin: perMin,
      upgradeLevels: Object.values(game.state.upgrades).reduce((a, b) => a + b, 0),
      luck: game.modifiers().luck,
      chips: game.chips().total,
      eggsOpened: game.state.stats.eggsOpened,
      clicksPerEgg,
      eggsPerMin,
    });
  };

  const notes: SimResult['notes'] = [];
  game.events.on('debt:paid', (e) => {
    notes.push(...e.completed.map(() => ({ t: t / 1000, run: runs.length + 1 })));
  });
  /** Junta para el pagaré si le falta poco, y lo paga apenas alcanza. `true` = está ahorrando. */
  const saveForDebt = (): boolean => {
    const { clear, left } = game.debt();
    if (opts.debtMinutes <= 0 || clear) return false;
    if (game.state.money.gte(left)) {
      game.payDebt(1);
      return false;
    }
    return left.lte(game.state.incomePerMin.mul(opts.debtMinutes));
  };

  let nextShopAt = 0;
  const shop = (): void => {
    if (t < nextShopAt) return;
    nextShopAt = t + 1000;
    if (saveForDebt()) return;
    ctx.avgCombo =
      comboSamples.length > 0 ? comboSamples.reduce((a, b) => a + b, 0) / comboSamples.length : 0;
    for (let guard = 0; guard < 50; guard++) {
      const best = bestOption(ctx);
      if (!best || game.state.money.lt(best.cost)) return;
      const ok = best.kind === 'upgrade' ? game.buyUpgrade(best.id, 1) : game.buyAbility(best.id);
      if (!ok) return;
      purchases.push({
        t: t / 1000,
        id: best.id,
        level: best.kind === 'upgrade' ? game.upgradeLevel(best.id) : 1,
      });
      mark('firstUpgrade');
      if (best.id === 'happy_hour') mark('firstAbility');
      wait(opts.buyMs);
    }
  };

  const useAbilities = (): void => {
    for (const def of ABILITIES) {
      if (game.abilityReady(def.id) && getAbility(def.id)) {
        game.useAbility(def.id);
        wait(clickMs);
      }
    }
  };

  // Eventos: clickea casi todas las Fichas, siempre acepta al Crupier y gira la Rueda.
  let seenChip = -1;
  const events = (): void => {
    if (!opts.events) return;
    const chip = game.activeChip();
    if (chip && chip.id !== seenChip) {
      seenChip = chip.id;
      if (player.next() < opts.chipChance) {
        wait(opts.reactMs);
        game.collectChip(chip.id);
      }
    }
    const dealer = game.activeDealer();
    if (dealer) {
      wait(opts.reactMs);
      game.acceptDealer(dealer.id);
    }
    if (game.state.freeSpins > 0 && game.spinWheel() !== null) {
      watch(opts.wheelMs);
      game.claimWheel();
    }
  };

  // Casino: apuesta cada vez que la mesa está lista (y usa las jugadas gratis del Crupier).
  const casino = { plays: 0, staked: new Decimal(0), paid: new Decimal(0) };
  const gamble = (): void => {
    if (opts.casino <= 0) return;
    const status = game.tableStatus('scratch');
    if (!status.unlocked) return;
    const free = status.freePlays > 0;
    if (!free && status.waitMs > 0) return;
    const worth = game.state.incomePerMin.mul(opts.casinoMinMinutes);
    if (!free && game.quoteBet(opts.casino).bet.lt(worth)) return;
    const card = game.playScratch(free ? 'free' : opts.casino);
    if (!card) return;
    wait(opts.casinoMs);
    const result = game.claimScratch();
    casino.plays++;
    if (!free) casino.staked = casino.staked.add(card.stake);
    if (result) casino.paid = casino.paid.add(result.payout);
  };

  /** Renace, anota la partida y gasta las fichas en el Árbol Cósmico. */
  const rebirth = (): void => {
    const lastCats = { ...game.state.cats };
    const eggs = game.state.stats.eggsOpened - runEggsStart;
    if (opts.debtMinutes > 0) game.settleDebt();
    const chips = game.rebirth();
    if (chips === null) return;
    const seconds = (t - runStart) / 1000;
    const bought = purchases.filter((p) => !p.vip && p.t * 1000 >= runStart).map((p) => p.t);
    const marks = [runStart / 1000, ...bought, t / 1000];
    runs.push({
      seconds,
      chips,
      eggsOpened: eggs,
      sources,
      longestGap: Math.max(...marks.slice(1).map((at, i) => at - (marks[i] as number))),
      purchases: bought.length,
    });
    sources = noSources();
    eggSource.clear();
    if (runs.length === 2) milestones.secondRebirth = seconds;
    if (runs.length === 3) milestones.thirdRebirth = seconds;
    runStart = t;
    runEggsStart = game.state.stats.eggsOpened;
    pendingReveals.length = 0;
    nextShopAt = 0;
    spendChips(ctx, lastCats, (id) =>
      purchases.push({ t: t / 1000, id, level: game.vipLevel(id), vip: runs.length }),
    );
    wait(opts.rebirthMs);
  };

  /** ¿Este huevo se abre solo? (Abrelatas: no hace falta tocarlo). */
  const opensItself = (rarity: RarityId): boolean =>
    game.vipModifiers().autoOpen &&
    RARITY_IDS.indexOf(rarity) <= RARITY_IDS.indexOf(AUTO_OPEN_MAX_RARITY);

  let nextRebirthCheck = 0;
  while (t < endMs) {
    if (runs.length < opts.rebirths && t >= nextRebirthCheck) {
      nextRebirthCheck = t + 1000;
      if (game.chips().canRebirth) rebirth();
    }
    events();
    shop();
    useAbilities();
    gamble();
    const egg = game.state.eggs.find((e) => !opensItself(e.rarity));
    if (egg) {
      // Con la Patita Barredora los huevos que alcanza se abren pasando el mouse (más rápido).
      if (game.sweepEgg(egg.id)) wait(opts.sweepMs);
      else {
        game.tapEgg(egg.id);
        wait(clickMs);
      }
    } else {
      game.clickMom();
      wait(clickMs);
    }
    // Mira las tarjetas de los gatos que salieron (mientras mira, pueden salir más).
    for (let reveal = pendingReveals.shift(); reveal; reveal = pendingReveals.shift()) {
      watch(revealWaitMs(reveal, opts));
    }
  }

  return { milestones, snapshots, purchases, runs, casino, moneyByRarity, notes, final: game };
}

/** Aporte esperado al ingreso de cada rareza en un huevo (sin variantes), con estas opciones. */
export function expectedShareByRarity(roll: RollOptions): Record<RarityId, number> {
  const chances = rarityChances(roll);
  const ev = RARITY_IDS.map((id) => chances[id] * getRarity(id).baseValue);
  const total = ev.reduce((a, b) => a + b, 0);
  return Object.fromEntries(RARITY_IDS.map((id, i) => [id, (ev[i] as number) / total])) as Record<
    RarityId,
    number
  >;
}
