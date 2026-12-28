/** Página 6: la mano trucada. Las cartas del Barón se separan de la mesa, y los números se pintan acá. */
import type { Page } from 'playwright';
import {
  alignTo,
  cut,
  difference,
  erase,
  insideQuad,
  patch,
  print,
  trim,
  withShadow,
  type Layer,
  type Picture,
  type Quad,
  type Rect,
} from '../lib/layers.ts';
import { drawSvg, H, open, W, type Scene } from './kit.ts';

export const SUITS = {
  heart:
    'M50 92 C20 66 4 48 4 29 C4 12 17 4 29 4 C39 4 47 10 50 19 C53 10 61 4 71 4 C83 4 96 12 96 29 C96 48 80 66 50 92Z',
  diamond: 'M50 2 C58 20 70 36 86 50 C70 64 58 80 50 98 C42 80 30 64 14 50 C30 36 42 20 50 2Z',
  spade:
    'M50 4 C56 24 94 42 94 64 C94 78 84 86 73 86 C65 86 58 82 54 75 C55 84 59 92 66 97 L34 97 C41 92 45 84 46 75 C42 82 35 86 27 86 C16 86 6 78 6 64 C6 42 44 24 50 4Z',
} as const;

/** La cara de una carta, sin el papel: el número en la esquina y el palo grande un poco arriba del medio. */
function face(page: Page, rank: string, suit: keyof typeof SUITS): Promise<Picture> {
  const color = suit === 'spade' ? '#2a2130' : '#b3202f';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="520" viewBox="0 0 360 520">
    <g fill="${color}">
      <text x="${rank.length > 1 ? 66 : 58}" y="98" font-family="Georgia, serif" font-weight="700" font-size="${rank.length > 1 ? 88 : 100}" text-anchor="middle" letter-spacing="-8">${rank}</text>
      <path transform="translate(32 116) scale(0.52)" d="${SUITS[suit]}"/>
      <path transform="translate(104 160) scale(1.72)" d="${SUITS[suit]}"/>
    </g></svg>`;
  // A la mitad: así, al achicarla en la carta, no sale dentada.
  return drawSvg(page, svg, 180, 260);
}

/** Las dos cartas del Barón en la mesa y las dos tuyas: las esquinas del papel. */
const BARON_CARDS: readonly [Quad, Quad] = [
  [
    [925, 751],
    [1004, 751],
    [1020, 821],
    [908, 821],
  ],
  [
    [1005, 754],
    [1084, 749],
    [1134, 813],
    [1031, 821],
  ],
];
const YOUR_CARDS: readonly [Quad, Quad] = [
  [
    [1245, 614],
    [1418, 571],
    [1488, 840],
    [1315, 883],
  ],
  [
    [1424, 571],
    [1608, 597],
    [1562, 872],
    [1379, 844],
  ],
];

export async function blackjack(page: Page): Promise<Scene> {
  const arms: Rect = { x: 1080, y: 540, w: 712, h: 468 };
  const noArms = await open(page, 'escena6-d');
  const dealer: Rect = { x: 170, y: 250, w: 384, h: 430 };
  const baron: Rect = { x: 600, y: 172, w: 592, h: 380 };
  const cards: Rect = { x: 880, y: 730, w: 280, h: 116 };
  const changes = [arms, dealer, baron, cards];
  const main = alignTo(noArms, await open(page, 'escena6-a'), changes);
  const down = alignTo(noArms, await open(page, 'escena6-b'), changes);
  const grin = alignTo(noArms, await open(page, 'escena6-c'), changes);
  const blink = alignTo(noArms, await open(page, 'escena6-e'), changes);

  const onCards = (x: number, y: number): boolean =>
    BARON_CARDS.some((q) => insideQuad(q, x, y) > -9);
  const card = (from: Picture, q: Quad): Layer =>
    trim(cut(from, cards, (x, y) => insideQuad(q, x + 0.5, y + 0.5) + 2));
  const faces = [card(grin, BARON_CARDS[0]), card(grin, BARON_CARDS[1])] as const;
  print(faces[0], await face(page, 'A', 'spade'), BARON_CARDS[0]);
  print(faces[1], await face(page, 'K', 'diamond'), BARON_CARDS[1]);

  const hands = difference(main, noArms, arms);
  const [first, second] = YOUR_CARDS;
  print(hands, await face(page, '10', 'spade'), first, (x, y) => insideQuad(second, x, y) < -2);
  print(hands, await face(page, 'K', 'heart'), second);
  return {
    table: cut(erase(noArms, cards, onCards), { x: 0, y: 0, w: W, h: H }),
    back1: card(noArms, BARON_CARDS[0]),
    back2: card(noArms, BARON_CARDS[1]),
    face1: faces[0],
    face2: faces[1],
    dealer_blink: patch(noArms, blink, { x: 274, y: 372, w: 186, h: 70 }, 8),
    dealer_down: patch(noArms, down, dealer, 12),
    baron_blink: patch(noArms, blink, { x: 762, y: 318, w: 270, h: 82 }, 8),
    baron_grin: patch(noArms, grin, baron, 14),
    hands: withShadow(trim(hands), 8, 7, 0.5),
  };
}
