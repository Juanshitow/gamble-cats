/**
 * Lo que representa al juego afuera de él (index.html): el ícono de la pestaña, el mismo más grande para el celular, y la
 * tarjeta que se ve al compartir el enlace.
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, PixelCanvas, type BackgroundDef } from '../sprites/canvas.ts';
import { inkOutline } from '../sprites/canvasSprite.ts';
import { frameRows, type SpriteDef } from '../sprites/dsl.ts';
import { casinoBackground } from './casino.ts';
import { CUSHION_SIZE, FRONT, MOM_SIZE, SCREEN } from './casinoLayout.ts';
import { darkenFelt } from './light.ts';

const ICON = 32;

/** La cara de Mamá, redibujada para que se reconozca a 16 píxeles: ojos enormes y las dos manchas. */
function drawFace(c: PixelCanvas): void {
  const inHead = (x: number, y: number): boolean =>
    Math.abs((x - 16) / 14) ** 2.4 + Math.abs((y - 19) / 10.6) ** 2.4 < 1;
  // Orejas: triángulos con la punta un poco hacia afuera. `u` va de 0 (izquierda) a 32.
  const inEar = (x: number, y: number, grow = 0): boolean => {
    const u = x < 16 ? x : 32 - x;
    const t = (y - 2) / 11;
    return t > 0 - grow / 11 && t < 1 && u > 3.6 - t * 0.3 - grow && u < 4.6 + t * 8.6 + grow;
  };
  for (let y = 0; y < ICON; y++)
    for (let x = 0; x < ICON; x++) {
      const [px, py] = [x + 0.5, y + 0.5];
      const head = inHead(px, py);
      if (!head && !inEar(px, py)) continue;
      const right = px > 16;
      const patch = right
        ? inEar(px, py) || Math.hypot((px - 25) / 8, (py - 13) / 7) < 1
        : inEar(px, py) || Math.hypot((px - 6) / 8, (py - 11) / 5) < 1;
      const shade = Math.hypot((px - 13) / 17, (py - 15) / 13) > 1;
      let color: PaletteName = shade ? 'fur_cream_1' : 'cream';
      if (patch && right) color = shade ? 'fur_black' : 'fur_black_1';
      else if (patch) color = shade ? 'fur_orange_1' : 'fur_orange_2';
      if (!head && inEar(px, py + 0.5, -1.6) && py > 5) color = 'pink';
      c.set(x, y, color);
    }
  // Ojos: ámbar abajo, pupila grande y el brillo arriba a la izquierda.
  for (const x0 of [6, 19]) {
    const eye = [
      '..kkk..',
      '.kwwkk.',
      'kkwwkkk',
      'kkkkkkk',
      'kgkkkgk',
      'kGgggGk',
      '.GGGwG.',
      '..kkk..',
    ];
    const legend = { k: 'ink', w: 'white', g: 'gold_2', G: 'gold_3' } as const;
    c.stamp(eye, legend, x0, 14);
  }
  c.stamp(['PPPP', '.PP.'], { P: 'rare_mythic' }, 14, 22);
  c.stamp(['k.kk.k', '.k..k.'], { k: 'ink' }, 13, 24);
  c.stamp(['pp', 'pp'], { p: 'pink' }, 4, 23);
  c.stamp(['pp', 'pp'], { p: 'pink' }, 26, 23);
}

export const appIcon = defineBackground({
  id: 'bg_icon',
  size: [ICON, ICON],
  transparent: true,
  draw(c) {
    drawFace(c);
    inkOutline(c);
  },
});

/** Para la pantalla de inicio del celular, que recorta las esquinas: va sobre el violeta del casino. */
export const appIconBig = defineBackground({
  id: 'bg_icon_big',
  size: [ICON + 8, ICON + 8],
  scale: 5,
  draw(c) {
    const face = new PixelCanvas(ICON, ICON);
    appIcon.draw(face);
    for (let y = 0; y < ICON + 8; y++)
      for (let x = 0; x < ICON + 8; x++) {
        const ray = Math.floor((Math.atan2(y - 23, x - 19.5) / Math.PI) * 8 + 16.5) % 2 === 0;
        c.set(x, y, face.get(x - 4, y - 4) ?? (ray ? 'plum_2' : 'plum_1'));
      }
  },
});

function stampSprite(c: PixelCanvas, def: SpriteDef, x: number, y: number): void {
  const shot = Object.values(def.animations)[0]?.frames[0];
  if (shot) c.stamp(frameRows(shot), def.legend, x, y);
}

interface Guest {
  id: string;
  /** El centro. */
  x: number;
  /** Donde se apoya. */
  y: number;
}

/** Un pedazo del escenario de siempre, con Mamá y algunos de sus gatitos. Los de adelante van al final. */
function stageCard(
  find: (id: string) => SpriteDef,
  card: {
    id: string;
    size: [number, number];
    crop: { x: number; y: number };
    guests: readonly Guest[];
  },
): BackgroundDef {
  const { id, size, crop, guests } = card;
  return defineBackground({
    id,
    size,
    scale: 2,
    draw(c) {
      const stage = new PixelCanvas(SCREEN.width, SCREEN.height);
      casinoBackground.draw(stage);
      const { cushion, mom } = FRONT;
      stampSprite(stage, find('mom_cushion'), cushion.x - CUSHION_SIZE.w / 2, cushion.y);
      stampSprite(stage, find('mom'), mom.x - MOM_SIZE / 2, mom.y - MOM_SIZE);
      for (const guest of guests) {
        const sprite = find(guest.id);
        const [w, h] = sprite.size;
        const { x, y } = guest;
        // Su sombra sobre el paño.
        for (let dx = -w * 0.36; dx <= w * 0.36; dx++)
          for (let dy = -3; dy < 3; dy++)
            if (Math.hypot(dx / (w * 0.36), dy / 3) <= 1)
              darkenFelt(stage, Math.round(x + dx), y + dy);
        stampSprite(stage, sprite, Math.round(x - w / 2), y - h);
      }
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++) c.set(x, y, stage.get(x + crop.x, y + crop.y));
    },
  });
}

/** 1200×630, el tamaño que piden las redes al compartir el enlace. */
export const shareCard = (find: (id: string) => SpriteDef): BackgroundDef =>
  stageCard(find, {
    id: 'bg_share',
    size: [600, 315],
    crop: { x: 20, y: 20 },
    guests: [
      { id: 'cat_dj_miau', x: 104, y: 288 },
      { id: 'cat_fenix', x: 536, y: 288 },
      { id: 'cat_crupier', x: 186, y: 292 },
      { id: 'cat_rey_poker', x: 454, y: 292 },
      { id: 'egg_epic', x: 238, y: 310 },
      { id: 'egg_cosmic', x: 400, y: 312 },
      { id: 'cat_michi_pan', x: 142, y: 328 },
      { id: 'cat_gaticornio', x: 498, y: 328 },
      { id: 'egg_legendary', x: 322, y: 324 },
      { id: 'golden_chip', x: 62, y: 322 },
      { id: 'golden_chip', x: 580, y: 322 },
    ],
  });

/**
 * La portada de itch.io: 630×500. En las listas se ve a la mitad, píxel por píxel, así que entra poco y grande: el letrero,
 * Mamá y cuatro gatitos bien distintos. No va en el juego: la escribe `npm run promo`.
 */
export const itchCover = (find: (id: string) => SpriteDef): BackgroundDef =>
  stageCard(find, {
    id: 'cover',
    size: [315, 250],
    crop: { x: 163, y: 24 },
    guests: [
      { id: 'cat_crupier', x: 193, y: 252 },
      { id: 'cat_fenix', x: 447, y: 252 },
      { id: 'cat_michi_pan', x: 234, y: 268 },
      { id: 'cat_rey_poker', x: 406, y: 268 },
      { id: 'egg_epic', x: 279, y: 271 },
      { id: 'egg_legendary', x: 320, y: 272 },
      { id: 'egg_cosmic', x: 361, y: 271 },
    ],
  });
