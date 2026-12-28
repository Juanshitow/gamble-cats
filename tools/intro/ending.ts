/** Las seis páginas del final. Casi todas parten de una de la intro: lo que no cambió no se guarda otra vez. */
import type { Page } from 'playwright';
import {
  alignTo,
  cut,
  erase,
  insideQuad,
  patch,
  print,
  silhouette,
  trim,
  withShadow,
  type Layer,
  type Picture,
  type Quad,
  type Rect,
} from '../lib/layers.ts';
import { SUITS } from './blackjack.ts';
import { drawSvg, FULL, open, W, type Borrowed, type Scene } from './kit.ts';
import { lockPieces } from './lock.ts';
import {
  BARON_SMALL,
  KEY,
  KITTEN_BLACK,
  KITTEN_CREAM,
  KITTEN_ORANGE,
  MOM_WALKING,
  WALKER,
} from './outlines.ts';

type EndingPage = 'last_hand' | 'trick' | 'silence' | 'door' | 'dawn' | 'together';

/** Lo que cada página toma de la intro (o de otra del final que ya se hizo). */
export const ENDING_BORROWS: Readonly<Partial<Record<EndingPage, Borrowed>>> = {
  last_hand: {
    table: 'blackjack-table',
    back1: 'blackjack-back1',
    back2: 'blackjack-back2',
    dealer_blink: 'blackjack-dealer_blink',
    dealer_down: 'blackjack-dealer_down',
    baron_blink: 'blackjack-baron_blink',
    baron_grin: 'blackjack-baron_grin',
    paw_right: 'street-paw_right',
  },
  trick: {
    table: 'blackjack-table',
    back1: 'blackjack-back1',
    back2: 'blackjack-back2',
    dealer_blink: 'blackjack-dealer_blink',
    dealer_down: 'blackjack-dealer_down',
    baron_blink: 'blackjack-baron_blink',
    baron_grin: 'blackjack-baron_grin',
  },
  dawn: {
    street: 'street-street',
    hall: 'street-hall',
    floor_lit: 'street-floor_lit',
    lids: 'street-lids',
    sign_off: 'street-sign_off',
  },
};

const nothing = (): Promise<Scene> => Promise.resolve({});

// ---- Página 2: la trampa -------------------------------------------------------------------------------

/** Un as entero, visto de frente. Sale de la manga (`x`, `y`: su centro ahí). */
async function ace(page: Page, suit: keyof typeof SUITS): Promise<Layer> {
  const [w, h] = [108, 152];
  const color = suit === 'spade' ? '#2a2130' : '#b3202f';
  const corner = `<text x="21" y="34" font-family="Georgia, serif" font-weight="700" font-size="32" text-anchor="middle">A</text><path transform="translate(11 40) scale(0.2)" d="${SUITS[suit]}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect x="2.5" y="2.5" width="${w - 5}" height="${h - 5}" rx="10" fill="#f7efe0" stroke="#2a1420" stroke-width="4"/>
    <g fill="${color}">${corner}<g transform="rotate(180 ${w / 2} ${h / 2})">${corner}</g>
      <path transform="translate(${w / 2 - 25} ${h / 2 - 25}) scale(0.5)" d="${SUITS[suit]}"/></g></svg>`;
  const image = await drawSvg(page, svg, w, h);
  return withShadow({ x: 622 - w / 2, y: 596 - h / 2, w, h, image }, 4, 4, 0.5);
}

async function trick(page: Page): Promise<Scene> {
  // Hasta abajo de las patas: el Barón tenía una apoyada en el paño.
  const seats: Rect = { x: 130, y: 165, w: 1085, h: 640 };
  const before = await open(page, 'escena6-d');
  const caught = alignTo(before, await open(page, 'final2-a'), [seats]);
  return {
    caught: patch(before, caught, seats, 10),
    ace1: await ace(page, 'spade'),
    ace2: await ace(page, 'heart'),
    ace3: await ace(page, 'diamond'),
  };
}

// ---- Página 3: todos lo ven ----------------------------------------------------------------------------

async function silence(page: Page): Promise<Scene> {
  const all = await open(page, 'final3-a');
  const [baron, key] = [silhouette(BARON_SMALL), silhouette(KEY)];
  const spot: Rect = { x: 880, y: 866, w: 250, h: 130 };
  return {
    room: cut(
      erase(all, spot, (x, y) => key(x, y) > -13),
      FULL,
    ),
    baron: trim(cut(all, { x: 700, y: 400, w: 390, h: 510 }, (x, y) => baron(x, y) / 2 + 1)),
    key: withShadow(trim(cut(all, spot, (x, y) => key(x, y) + 1.5)), 6, 4, 0.5),
  };
}

// ---- Página 4: la puerta ---------------------------------------------------------------------------------

/** Los que salen, en el orden de la fila: dónde buscarlos, y cuánto se corre la silueta hasta cada uno. */
const WALKERS: Readonly<Record<string, { rect: Rect; dx: number }>> = {
  orange: { rect: { x: 606, y: 562, w: 194, h: 172 }, dx: -198.5 },
  black: { rect: { x: 806, y: 562, w: 186, h: 172 }, dx: 0 },
  grey: { rect: { x: 1000, y: 562, w: 184, h: 172 }, dx: 189.5 },
  mom: { rect: { x: 1198, y: 522, w: 232, h: 216 }, dx: 0 },
  cream: { rect: { x: 1431, y: 562, w: 186, h: 172 }, dx: 623.5 },
};

/** Dónde queda la cerradura con la puerta abierta: la hoja se ve de costado. */
const OPEN_LOCK: Quad = [
  [600, 493],
  [656, 494],
  [656, 583],
  [600, 580.5],
];

async function door(page: Page): Promise<Scene> {
  const [mom, kitten] = [silhouette(MOM_WALKING), silhouette(WALKER)];
  const empty = await open(page, 'final4-b');
  const row = alignTo(empty, await open(page, 'final4-a'), [{ x: 600, y: 520, w: 1020, h: 220 }]);
  const closed = alignTo(empty, await open(page, 'escena8-b'), [
    { x: 300, y: 300, w: 520, h: 600 },
    { x: 720, y: 400, w: 350, h: 500 },
  ]);
  // Todo lo que ocupa la puerta abierta, menos la punta del almohadón, que con ella cerrada estaba más atrás.
  const shut: Rect = { x: 300, y: 306, w: 456, h: 620 };
  for (let y = 640; y < shut.y + shut.h; y++)
    closed.data.set(
      empty.data.subarray((y * W + 732) * 4, (y * W + shut.x + shut.w) * 4),
      (y * W + 732) * 4,
    );
  const { moving, used } = await lockPieces(page);
  const casino = cut(empty, FULL);
  print(casino, used.image, OPEN_LOCK);
  return {
    casino,
    ...moving,
    shut: patch(empty, closed, shut, 8),
    ...Object.fromEntries(
      Object.entries(WALKERS).map(([id, { rect, dx }]) => {
        const shape = id === 'mom' ? mom : kitten;
        return [id, trim(cut(row, rect, (x, y) => shape(x - dx, y) + 0.3))];
      }),
    ),
  };
}

// ---- Página 5: afuera ya no llueve -------------------------------------------------------------------------

/** El retrato del Barón en la pared. */
const PORTRAIT: Quad = [
  [319, 454],
  [548, 451],
  [541, 724],
  [322, 725],
];

/** El retrato a la luz del día. El bigote de neón le tapaba una esquina: se copia de la otra, que es igual. */
function portrait(night: Picture): Layer {
  const r: Rect = { x: 316, y: 448, w: 236, h: 280 };
  const clean = { ...night, data: night.data.slice() };
  for (let y = r.y; y < 540; y++)
    for (let x = 456; x < r.x + r.w; x++) {
      const [to, from] = [(y * W + x) * 4, (y * W + (867 - x)) * 4];
      const [red = 0, green = 0, blue = 0] = night.data.subarray(to, to + 3);
      // Cuanto más celeste (el neón y su resplandor), más se reemplaza.
      const glow = Math.min(1, Math.max(0, (Math.max(green, blue) - red + 8) / 22));
      for (let c = 0; c < 3; c++)
        clean.data[to + c] = Math.round(
          (night.data[to + c] ?? 0) * (1 - glow) + (night.data[from + c] ?? 0) * glow,
        );
    }
  const layer = cut(clean, r, (x, y) => insideQuad(PORTRAIT, x + 0.5, y + 0.5) + 1);
  const { data } = layer.image;
  for (let i = 0; i < data.length; i += 4)
    [1.42, 1.28, 1.2].forEach(
      (gain, c) => (data[i + c] = Math.min(255, (data[i + c] ?? 0) * gain + 10)),
    );
  return withShadow(layer, 8, 5, 0.45);
}

async function dawn(page: Page): Promise<Scene> {
  const night = await open(page, 'escena1-b');
  // Ya calzan: compararlas para acomodarlas no sirve, porque de noche a de día cambian todos los colores.
  const day = await open(page, 'final5-a');
  return { day: cut(day, FULL), portrait: portrait(night) };
}

// ---- Página 6: todos juntos ----------------------------------------------------------------------------------

/** El cartel del final, como en los dibujos animados de antes. */
async function title(page: Page, text: string): Promise<Layer> {
  const [w, h] = [900, 260];
  const line = (attrs: string): string =>
    `<text x="${w / 2}" y="172" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="170" text-anchor="middle" letter-spacing="4" ${attrs}>${text}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".55" stop-color="#f7c955"/><stop offset="1" stop-color="#d8892c"/></linearGradient></defs>
    ${line('fill="#2a1420" stroke="#2a1420" stroke-width="26" stroke-linejoin="round"')}
    ${line('fill="#8c2038" stroke="#8c2038" stroke-width="13" stroke-linejoin="round"')}
    ${line('fill="url(#g)"')}</svg>`;
  const image = await drawSvg(page, svg, w, h);
  return trim(withShadow({ x: W / 2 - w / 2, y: 128, w, h, image }, 8, 7, 0.4));
}

/** El color del gatito negro. */
const BLACK_FUR = [62, 58, 66] as const;
/** La moneda y sus dos destellos, que se borran de la calle. */
const COIN = { x: 891.9, y: 745, rx: 12.6, ry: 7.2 } as const;
const SPARKLES: readonly Rect[] = [
  { x: 875, y: 712, w: 16, h: 18 },
  { x: 870, y: 749, w: 10, h: 12 },
];

async function together(page: Page): Promise<Scene> {
  const [momEyes, dealerEyes]: [Rect, Rect] = [
    { x: 300, y: 480, w: 300, h: 130 },
    { x: 1210, y: 390, w: 310, h: 130 },
  ];
  const spot: Rect = { x: 795, y: 655, w: 215, h: 115 };
  const awake = await open(page, 'final6-a');
  const blink = alignTo(awake, await open(page, 'final6-b'), [spot, momEyes, dealerEyes]);
  const [orange, black, cream] = [KITTEN_ORANGE, KITTEN_BLACK, KITTEN_CREAM].map(silhouette);
  if (!orange || !black || !cream) throw new Error('Falta la silueta de un gatito');
  const coin = (x: number, y: number): number =>
    (1 - Math.hypot((x - COIN.x) / COIN.rx, (y - COIN.y) / COIN.ry)) * COIN.ry;
  const sparkle = (x: number, y: number): boolean =>
    SPARKLES.some((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);

  // La calle queda con las sombras de los gatitos, pero sin ellos: ahí va la de la otra ilustración.
  const street = { ...awake, data: awake.data.slice() };
  // Y el negro sigue por detrás del crema, para que los dos se puedan mover.
  const behind = { ...awake, data: awake.data.slice() };
  for (let y = spot.y; y < spot.y + spot.h; y++)
    for (let x = spot.x; x < spot.x + spot.w; x++) {
      const i = (y * W + x) * 4;
      if (sparkle(x, y) || [orange, black, cream, coin].some((shape) => shape(x, y) > -2.5))
        street.data.set(blink.data.subarray(i, i + 3), i);
      if (cream(x, y) > -1.5) behind.data.set(BLACK_FUR, i);
    }
  const piece = (from: Picture, shape: (x: number, y: number) => number): Layer =>
    trim(cut(from, spot, (x, y) => shape(x, y) + 1));
  return {
    street: cut(street, FULL),
    mom_blink: patch(awake, blink, momEyes, 8),
    dealer_blink: patch(awake, blink, dealerEyes, 8),
    orange: piece(awake, orange),
    black: piece(behind, black),
    cream: piece(awake, cream),
    coin: piece(awake, coin),
    title_es: await title(page, 'Fin'),
    title_en: await title(page, 'The End'),
  };
}

export const ENDING_SCENES: Readonly<Record<EndingPage, (page: Page) => Promise<Scene>>> = {
  last_hand: nothing,
  trick,
  silence,
  door,
  dawn,
  together,
};
