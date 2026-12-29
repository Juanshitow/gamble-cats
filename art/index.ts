/**
 * Registro de todo el arte. `npm run art` genera exactamente lo que se lista aquí.
 * Un sprite nuevo = un archivo en art/sprites/ + añadirlo a su lista de grupo.
 */
import type { FontDef } from './fonts/dsl.ts';
import gcSmall from './fonts/gc_small.ts';
import type { BackgroundDef } from './sprites/canvas.ts';
import type { SpriteDef } from './sprites/dsl.ts';
import { EGG_SPRITES } from './sprites/eggs.ts';
import { FAT_EGG_SPRITES } from './sprites/eggsFat.ts';
import { EVENT_SPRITES } from './sprites/events.ts';
import { FX_SPRITES } from './sprites/fx.ts';
import { ITEM_SPRITES } from './sprites/items.ts';
import { MOM_SPRITES } from './sprites/mom.ts';
import { CAT_ICON_SPRITES, CAT_PLACEHOLDER, CAT_SPRITES } from './sprites/cats/index.ts';
import { UI_SPRITES } from './sprites/ui.ts';
import { SHOP_SPRITES } from './sprites/shop.ts';
import { VIP_SPRITES } from './sprites/vip.ts';
import { MOM_ACCESSORY_SPRITES } from './sprites/momAccessories.ts';
import { BACKGROUND_SPRITES } from './sprites/background.ts';
import { CASINO_SPRITES } from './sprites/casino.ts';
import { LOUNGE_SPRITES } from './sprites/lounge.ts';
import { DICE_SPRITES } from './sprites/dice.ts';
import { ROULETTE_SPRITES } from './sprites/roulette.ts';
import { CARD_SPRITES } from './sprites/cards.ts';
import { CARD_BIG_SPRITES } from './sprites/cardsBig.ts';
import { blackjackDealer } from './sprites/blackjackDealer.ts';
import { baronSheet } from './sprites/baron.ts';
import { crupierGuideSheet } from './sprites/crupierGuide.ts';
import { exitChain, exitDoor, exitLock, exitSign } from './sprites/exitDoor.ts';
import { GUIDE_UI_SPRITES } from './sprites/guideUi.ts';
import { SLOTS_SPRITES } from './sprites/slots.ts';
import { STATION_SPRITES } from './sprites/stations.ts';
import { loungeBackground, loungeCurtain } from './backgrounds/lounge.ts';
import { casinoBackground } from './backgrounds/casino.ts';
import { scratchCardBackground } from './backgrounds/scratchCard.ts';
import { slotsMachineBackground } from './backgrounds/slotsMachine.ts';
import { diceTableBackground } from './backgrounds/diceTable.ts';
import { rouletteTableBackground, rouletteWheelSheet } from './backgrounds/rouletteTable.ts';
import { blackjackTableBackground } from './backgrounds/blackjackTable.ts';
import { casinoTopBackground } from './backgrounds/casinoTop.ts';
import { galaxyBackground } from './backgrounds/galaxy.ts';
import { appIcon, appIconBig, shareCard } from './backgrounds/brand.ts';
import { introFrame } from './backgrounds/introFrame.ts';
import { loadingBackground, loadingEyes, loadingFill } from './backgrounds/loading.ts';
import { wheelBackground, wheelBurst, wheelRibbon } from './backgrounds/wheel.ts';
import { vipBackground, vipRim, vipSpin } from './backgrounds/vipSalon.ts';
import { VIP_ICON_SPRITES } from './sprites/vipIcons.ts';
import { VIP_TREE_SPRITES } from './sprites/vipTree.ts';

export const ALL_SPRITES: readonly SpriteDef[] = [
  ...MOM_SPRITES,
  ...MOM_ACCESSORY_SPRITES,
  ...CAT_SPRITES,
  ...CAT_ICON_SPRITES,
  CAT_PLACEHOLDER,
  ...EGG_SPRITES,
  ...FAT_EGG_SPRITES,
  ...ITEM_SPRITES,
  ...UI_SPRITES,
  ...SHOP_SPRITES,
  ...VIP_SPRITES,
  ...VIP_TREE_SPRITES,
  ...VIP_ICON_SPRITES,
  ...EVENT_SPRITES,
  ...CASINO_SPRITES,
  ...LOUNGE_SPRITES,
  exitDoor,
  exitSign,
  exitChain,
  exitLock,
  ...STATION_SPRITES,
  ...SLOTS_SPRITES,
  ...DICE_SPRITES,
  ...ROULETTE_SPRITES,
  ...CARD_SPRITES,
  ...CARD_BIG_SPRITES,
  blackjackDealer,
  ...GUIDE_UI_SPRITES,
  ...FX_SPRITES,
  ...BACKGROUND_SPRITES,
];

export function findSprite(id: string): SpriteDef {
  const sprite = ALL_SPRITES.find((s) => s.id === id);
  if (!sprite) throw new Error(`No existe el sprite "${id}"`);
  return sprite;
}

export const ALL_BACKGROUNDS: readonly BackgroundDef[] = [
  casinoBackground,
  casinoTopBackground,
  galaxyBackground,
  wheelBackground,
  wheelBurst,
  wheelRibbon,
  vipBackground,
  vipRim,
  vipSpin,
  scratchCardBackground,
  slotsMachineBackground,
  diceTableBackground,
  rouletteTableBackground,
  rouletteWheelSheet,
  blackjackTableBackground,
  loungeBackground,
  loungeCurtain,
  crupierGuideSheet,
  baronSheet,
  introFrame,
  loadingBackground,
  loadingFill,
  loadingEyes,
  appIcon,
  appIconBig,
  shareCard(findSprite),
];

export const ALL_FONTS: readonly FontDef[] = [gcSmall];
