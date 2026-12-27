/**
 * Las capas de la intro (`npm run intro`): toma las ilustraciones de `bocetos/gemini` (no están en el repo) y las separa
 * en las piezas que el juego mueve. Escribe `public/assets/intro/*.webp` y dónde va cada una en
 * `src/scenes/intro/layers.json`. De cada escena hay una imagen principal y variantes con un solo cambio: la diferencia
 * entre las dos es la pieza.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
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
} from './lib/layers.ts';
import { decodePng, encodePng } from './lib/png.ts';

const SOURCE = 'bocetos/gemini';
const OUT = 'public/assets/intro';
const LAYOUT = 'src/scenes/intro/layers.json';
/** Tamaño de la escena: en una pantalla de 1080 líneas se ve casi a tamaño real. */
const [W, H] = [1792, 1008];
const QUALITY = 0.86;

type Scene = Record<string, Layer>;

/** Abre un JPEG con el navegador, ya al tamaño de la escena. */
async function open(page: Page, name: string): Promise<Picture> {
  const file = `${SOURCE}/${name}.jpeg`;
  if (!existsSync(file)) throw new Error(`Falta ${file}`);
  const png = await page.evaluate(
    async ([url, w, h]) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [w, h];
      const ctx = c.getContext('2d') as CanvasRenderingContext2D;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      return c.toDataURL('image/png').split(',')[1] ?? '';
    },
    [`data:image/jpeg;base64,${readFileSync(file).toString('base64')}`, W, H] as const,
  );
  return { ...decodePng(Buffer.from(png, 'base64')) };
}

async function toWebp(page: Page, image: Picture): Promise<Buffer> {
  const png = encodePng({ ...image, data: Buffer.from(image.data) }).toString('base64');
  const webp = await page.evaluate(
    async ([url, quality]) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [img.width, img.height];
      (c.getContext('2d') as CanvasRenderingContext2D).drawImage(img, 0, 0);
      return c.toDataURL('image/webp', quality).split(',')[1] ?? '';
    },
    [`data:image/png;base64,${png}`, QUALITY] as const,
  );
  return Buffer.from(webp, 'base64');
}

const SUITS = {
  heart:
    'M50 92 C20 66 4 48 4 29 C4 12 17 4 29 4 C39 4 47 10 50 19 C53 10 61 4 71 4 C83 4 96 12 96 29 C96 48 80 66 50 92Z',
  diamond: 'M50 2 C58 20 70 36 86 50 C70 64 58 80 50 98 C42 80 30 64 14 50 C30 36 42 20 50 2Z',
  spade:
    'M50 4 C56 24 94 42 94 64 C94 78 84 86 73 86 C65 86 58 82 54 75 C55 84 59 92 66 97 L34 97 C41 92 45 84 46 75 C42 82 35 86 27 86 C16 86 6 78 6 64 C6 42 44 24 50 4Z',
} as const;

/** La cara de una carta, sin el papel: el número en la esquina y el palo grande un poco arriba del medio. */
async function face(page: Page, rank: string, suit: keyof typeof SUITS): Promise<Picture> {
  const color = suit === 'spade' ? '#2a2130' : '#b3202f';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="520" viewBox="0 0 360 520">
    <g fill="${color}">
      <text x="${rank.length > 1 ? 66 : 58}" y="98" font-family="Georgia, serif" font-weight="700" font-size="${rank.length > 1 ? 88 : 100}" text-anchor="middle" letter-spacing="-8">${rank}</text>
      <path transform="translate(32 116) scale(0.52)" d="${SUITS[suit]}"/>
      <path transform="translate(104 160) scale(1.72)" d="${SUITS[suit]}"/>
    </g></svg>`;
  const png = await page.evaluate(async (source) => {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
    await img.decode();
    const c = document.createElement('canvas');
    // A la mitad: así, al achicarla en la carta, no sale dentada.
    [c.width, c.height] = [180, 260];
    (c.getContext('2d') as CanvasRenderingContext2D).drawImage(img, 0, 0, 180, 260);
    return c.toDataURL('image/png').split(',')[1] ?? '';
  }, svg);
  return { ...decodePng(Buffer.from(png, 'base64')) };
}

// ---- Página 1: la calle ---------------------------------------------------------------------------

/** El hueco de la puerta: entre los marcos, del toldo al piso. `mid` es donde se juntan las dos hojas. */
const DOOR = { x: 669, y: 528, w: 458, h: 307, mid: 897 } as const;

async function street(page: Page): Promise<Scene> {
  const arms: Rect = { x: 520, y: 640, w: 760, h: 368 };
  const noArms = await open(page, 'escena1-b');
  const main = alignTo(noArms, await open(page, 'escena1-a'), [arms]);
  const closed = alignTo(noArms, await open(page, 'escena1-c'), [
    arms,
    { x: 520, y: 80, w: 760, h: 330 },
  ]);
  const opened = alignTo(noArms, await open(page, 'escena1-d'), [
    { x: 540, y: 520, w: 720, h: 488 },
  ]);

  // Dónde termina el toldo en cada columna: ahí empieza a cambiar la imagen cuando la puerta no está.
  const bottom = DOOR.y + DOOR.h;
  const raw = Array.from({ length: DOOR.w }, (_, k) => {
    const changed = (y: number): boolean => {
      const i = (y * W + DOOR.x + k) * 4;
      let d = 0;
      for (let c = 0; c < 3; c++)
        d += Math.abs((opened.data[i + c] ?? 0) - (noArms.data[i + c] ?? 0));
      return d > 50;
    };
    for (let y = DOOR.y; y < DOOR.y + 60; y++)
      if (Array.from({ length: 10 }, (_, j) => changed(y + j)).filter(Boolean).length >= 8)
        return y;
    return DOOR.y + 32;
  });
  const top = raw.map((_, k) => {
    const near = raw.slice(Math.max(0, k - 4), k + 5).sort((a, b) => a - b);
    return near[Math.floor(near.length / 2)] ?? DOOR.y;
  });
  const inDoor = (x: number, y: number): boolean =>
    x >= DOOR.x && x < DOOR.x + DOOR.w && y < bottom && y >= (top[x - DOOR.x] ?? 0);

  // Las hojas, completas hacia arriba: al girar se les ve el borde que ahora tapa el toldo.
  const doors = { ...noArms, data: noArms.data.slice() };
  for (let k = 0; k < DOOR.w; k++) {
    const from = (top[k] ?? 0) + 10;
    const i = (from * W + DOOR.x + k) * 4;
    for (let y = DOOR.y; y < from; y++) doors.data.copyWithin((y * W + DOOR.x + k) * 4, i, i + 4);
  }
  const { x, y, w, h, mid } = DOOR;
  const paws = difference(main, noArms, arms);
  const half = (left: boolean): Layer =>
    trim(cut({ ...sceneOf(paws) }, arms, (px) => (left === px < W / 2 ? 1 : 0)));
  return {
    street: cut(noArms, { x: 0, y: 0, w: W, h: H }, (px, py) => (inDoor(px, py) ? 0 : 1)),
    hall: cut(opened, DOOR),
    door_left: cut(doors, { x, y, w: mid - x, h }),
    door_right: cut(doors, { x: mid, y, w: x + w - mid, h }),
    floor_lit: patch(noArms, opened, { x: 460, y: bottom, w: 880, h: H - bottom }, 14),
    lids: patch(noArms, closed, { x: 520, y: 196, w: 752, h: 212 }, 10),
    sign_off: patch(noArms, closed, { x: 744, y: 84, w: 312, h: 160 }, 10),
    paw_left: withShadow(half(true), 7, 6, 0.55),
    paw_right: withShadow(half(false), 7, 6, 0.55),
  };
}

/** Una capa puesta de nuevo en una imagen del tamaño de la escena. */
function sceneOf(layer: Layer): Picture {
  const out: Picture = { width: W, height: H, data: new Uint8Array(W * H * 4) };
  for (let y = 0; y < layer.h; y++)
    out.data.set(
      layer.image.data.subarray(y * layer.w * 4, (y + 1) * layer.w * 4),
      ((layer.y + y) * W + layer.x) * 4,
    );
  return out;
}

// ---- Página 6: la mano trucada --------------------------------------------------------------------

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

async function blackjack(page: Page): Promise<Scene> {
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

// ---- Todo junto -----------------------------------------------------------------------------------

const SCENES = { street, blackjack } as const;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const only = process.argv.slice(2);
  const layout: Record<string, Record<string, Rect>> = existsSync(LAYOUT)
    ? (JSON.parse(readFileSync(LAYOUT, 'utf8')) as Record<string, Record<string, Rect>>)
    : {};
  mkdirSync(OUT, { recursive: true });
  for (const [id, build] of Object.entries(SCENES)) {
    if (only.length && !only.includes(id)) continue;
    console.log(`  ${id}`);
    for (const old of Object.keys(layout[id] ?? {}))
      rmSync(`${OUT}/${id}-${old}.webp`, { force: true });
    const places: Record<string, Rect> = {};
    let bytes = 0;
    for (const [name, layer] of Object.entries(await build(page))) {
      const webp = await toWebp(page, layer.image);
      writeFileSync(`${OUT}/${id}-${name}.webp`, webp);
      places[name] = { x: layer.x, y: layer.y, w: layer.w, h: layer.h };
      bytes += webp.length;
    }
    layout[id] = places;
    console.log(`    ${Object.keys(places).length} capas, ${Math.round(bytes / 1024)} KB`);
  }
  writeFileSync(LAYOUT, `${JSON.stringify(layout, null, 2)}\n`);
} finally {
  await browser.close();
}
