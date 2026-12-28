/**
 * Partida de muestra para las capturas (`npm run snap`) y para probar a mano en desarrollo:
 * dinero grande, Mamá con nivel, y un huevo de cada rareza alta en el piso.
 * Se carga con `window.__gc.actions.showcase()` (solo en desarrollo). `fillBasket()` llena la canasta.
 */
import Decimal from 'break_eternity.js';
import { clicksRequired } from '../core/economy';
import { createInitialState, type Egg, type GameState, type Lang } from '../core/state';
import { ABILITIES } from '../data/abilities';
import { NOTES } from '../data/debt';
import { DEBT_LESSON_EGGS, LESSON_IDS, NOTE_LESSONS } from '../data/tutorial';
import { CATS, catsOfRarity } from '../data/cats';
import { getRarity, type RarityId } from '../data/rarities';
import type { VariantId } from '../data/variants';

const EGGS: readonly [RarityId, string, VariantId][] = [
  ['uncommon', 'dadito', 'normal'],
  ['special', 'crupier', 'golden'],
  ['epic', 'magnate', 'normal'],
  ['legendary', 'rey_poker', 'normal'],
  ['mythic', 'luna', 'holo'],
  ['cosmic', 'infinito', 'normal'],
];

export function showcaseState(lang: Lang): GameState {
  const s = createInitialState(lang);
  s.introSeen = true;
  // Las partidas de muestra no son para el tutorial: el Crupier no interrumpe.
  s.lessons = [...LESSON_IDS];
  s.money = new Decimal('1.234e15');
  s.momLevel = 12;
  s.momXp = 40;
  s.barProgress = clicksRequired(s.momLevel) - 3;
  s.eggs = EGGS.map(([rarity, catId, variant], i): Egg => ({
    id: i + 1,
    rarity,
    catId,
    variant,
    tapsLeft: getRarity(rarity).taps,
    moneyMult: 1,
    fat: false,
  }));
  s.nextEggId = EGGS.length + 1;
  // Catdex a medio llenar: sellos dorado y holo, y un gato descubierto sin copias (como después de
  // renacer). Los gatos de los huevos (salvo Crupier) siguen sin descubrir: salen con ¡NUEVO!.
  s.cats = {
    michi_pan: 14,
    bolita: 9,
    siestas: 6,
    calcetines: 4,
    bigotes: 5,
    fichita: 3,
    ovillo: 2,
    crupier: 3,
    maneki: 2,
    trebol: 1,
    tragamonedas: 2,
    dj_miau: 1,
    jackpot: 1,
  };
  const seen = (golden: boolean, holo: boolean) => ({ seenGolden: golden, seenHolo: holo });
  s.catdex = {
    ...Object.fromEntries(Object.keys(s.cats).map((id) => [id, seen(false, false)])),
    michi_pan: seen(true, false),
    maneki: seen(false, true),
    dj_miau: seen(true, true),
    fenix: seen(false, false),
  };
  s.stats.momClicks = 4321;
  s.stats.eggsDropped = 420;
  s.stats.eggsOpened = 414;
  s.stats.moneyEarned = new Decimal('2e15');
  return s;
}

/**
 * La misma partida de muestra con la Tienda en uso (Hito 5): mejoras compradas (con la Patita
 * Mecánica, el combo y la Patita Barredora de nivel 1, que barre los Comunes), las tres habilidades
 * (una recargándose) y Mamá en el nivel 14: con `almostLevelUp()`, el próximo huevo la sube al 15 y
 * estrena la fedora. Los Comunes, Poco comunes y Especiales ya están todos descubiertos (con sus
 * sellos): lo que sale de esas rarezas es repetido y va a la columna de últimos gatos, sin tarjeta.
 * Se carga con `window.__gc.actions.shopDemo()` (solo en desarrollo).
 */
export function shopDemoState(lang: Lang): GameState {
  const s = showcaseState(lang);
  s.momLevel = 13;
  s.barProgress = 0;
  s.upgrades = {
    strong_paws: 25,
    express_bar: 6,
    golden_milk: 8,
    midas_touch: 3,
    extra_nest: 2,
    crit_swipe: 10,
    four_leaf: 12,
    cat_streak: 3,
    robo_paw: 4,
    sweeping_paw: 1,
  };
  for (const rarity of ['common', 'uncommon', 'special'] as const) {
    for (const cat of catsOfRarity(rarity)) {
      s.cats[cat.id] ??= 1;
      s.catdex[cat.id] = { seenGolden: true, seenHolo: true };
    }
  }
  s.abilities = {
    happy_hour: { cooldownMs: 0 },
    egg_rain: { cooldownMs: 0 },
    all_on_red: { cooldownMs: 7 * 60 * 1000 },
  };
  return s;
}

/** Partida de muestra ya renacida: el Rasca y Gana de regalo y dinero para apostar. */
export function casinoDemoState(lang: Lang): GameState {
  const s = shopDemoState(lang);
  s.eggs = [];
  s.money = new Decimal('4.2e6');
  s.incomePerMin = new Decimal('6e5');
  s.vip = { ...s.vip, generous_nest: 1, golden_glow: 1, scratch_table: 1 };
  s.stats.rebirths = Math.max(1, s.stats.rebirths);
  return s;
}

/** Lo mismo, con los Dados también comprados. */
export function diceDemoState(lang: Lang): GameState {
  const s = casinoDemoState(lang);
  s.vip = { ...s.vip, born_lucky: 1, regular_client: 1, dice_table: 1 };
  return s;
}

/** Con el Rasca y Gana y los Dados: dos mesas, así el cero verde (la Ruleta) ya se puede comprar. */
export function rouletteReadyState(lang: Lang): GameState {
  const s = casinoDemoState(lang);
  s.vip = { ...s.vip, dice_table: 1 };
  s.chips = Math.max(s.chips, 400);
  return s;
}

/** Lo mismo, con la Ruleta también comprada. */
export function rouletteDemoState(lang: Lang): GameState {
  const s = rouletteReadyState(lang);
  s.vip = { ...s.vip, roulette_table: 1 };
  return s;
}

/**
 * Con el camino de la rama ♠ hasta el Combo Eterno comprado y fichas de sobra: el Blackjack ya se
 * puede comprar en el Árbol Cósmico.
 */
export function blackjackReadyState(lang: Lang): GameState {
  const s = casinoDemoState(lang);
  s.vip = { ...s.vip, veteran_mom: 1, sharp_claw: 1, eternal_combo: 1 };
  s.chips = Math.max(s.chips, 400);
  return s;
}

/** Lo mismo, con el Blackjack también comprado. */
export function blackjackDemoState(lang: Lang): GameState {
  const s = blackjackReadyState(lang);
  s.vip = { ...s.vip, blackjack_table: 1 };
  return s;
}

/** Lo mismo, con la Tragamonedas también comprada. */
export function slotsDemoState(lang: Lang): GameState {
  const s = casinoDemoState(lang);
  s.vip = { ...s.vip, feline_legacy: 1, seed_money: 1, slots_table: 1 };
  return s;
}

/** Para el tutorial: una partida corta con lo justo para la primera habilidad. */
export function abilitiesVisitState(lang: Lang): GameState {
  const s = createInitialState(lang);
  s.introSeen = true;
  s.lessons = ['mom', 'egg', 'upgrade', 'debt'];
  s.money = new Decimal(Math.min(...ABILITIES.map((a) => a.price)));
  s.upgrades = { strong_paws: 6, express_bar: 2 };
  s.stats.momClicks = 300;
  s.stats.eggsDropped = 40;
  s.stats.eggsOpened = 40;
  return s;
}

/** Para el tutorial: al Crupier le toca contar lo de la deuda. */
export function debtVisitState(lang: Lang): GameState {
  const s = abilitiesVisitState(lang);
  s.money = new Decimal(1200);
  s.lessons = ['mom', 'egg', 'upgrade', 'abilities'];
  s.stats.eggsOpened = DEBT_LESSON_EGGS;
  return s;
}

/** Un pagaré pagado y el segundo por la mitad; las escenas del Barón que faltan, sin ver. */
export function debtDemoState(lang: Lang): GameState {
  const s = shopDemoState(lang);
  s.eggs = [];
  s.money = new Decimal(NOTES[1]?.amount ?? 0).mul(0.31);
  s.debt = { notes: 1, paid: new Decimal(NOTES[1]?.amount ?? 0).mul(0.42) };
  const unseen: readonly string[] = [...NOTE_LESSONS.slice(1), 'free'];
  s.lessons = LESSON_IDS.filter((id) => !unseen.includes(id));
  return s;
}

/** Todo pagado y las escenas del Barón ya vistas: falta la última mano. */
export function endingDemoState(lang: Lang): GameState {
  const s = debtDemoState(lang);
  s.debt = { notes: NOTES.length, paid: new Decimal(0) };
  s.lessons = LESSON_IDS.filter((id) => id !== 'free');
  s.stats = { ...s.stats, playedMs: 11_940_000, momClicks: 24_318, eggsOpened: 1907 };
  return s;
}

/** Para el tutorial: ya puede renacer por primera vez, y nunca entró al Árbol ni a la Sala VIP. */
export function rebirthVisitState(lang: Lang): GameState {
  const s = abilitiesVisitState(lang);
  s.lessons.push('abilities');
  const copies: Partial<Record<string, number>> = {
    common: 24,
    uncommon: 17,
    special: 13,
    epic: 10,
  };
  for (const cat of CATS) {
    const n = copies[cat.rarity] ?? 0;
    if (n <= 0) continue;
    s.cats[cat.id] = n;
    s.catdex[cat.id] = { seenGolden: false, seenHolo: false };
  }
  return s;
}
