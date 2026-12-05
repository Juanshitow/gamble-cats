/**
 * Partida de muestra para las capturas (`npm run snap`) y para probar a mano en desarrollo:
 * dinero grande, Mamá con nivel, y un huevo de cada rareza alta en el piso.
 * Se carga con `window.__gc.actions.showcase()` (solo en desarrollo). `fillBasket()` llena la canasta.
 */
import Decimal from 'break_eternity.js';
import { clicksRequired } from '../core/economy';
import { createInitialState, type Egg, type GameState, type Lang } from '../core/state';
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
  }));
  s.nextEggId = EGGS.length + 1;
  s.cats = { michi_pan: 14, bolita: 9, crupier: 3 };
  s.catdex = {
    michi_pan: { seenGolden: true, seenHolo: false },
    bolita: { seenGolden: false, seenHolo: false },
    crupier: { seenGolden: false, seenHolo: false },
  };
  s.stats.momClicks = 4321;
  s.stats.eggsDropped = 420;
  s.stats.eggsOpened = 414;
  s.stats.moneyEarned = new Decimal('2e15');
  return s;
}
