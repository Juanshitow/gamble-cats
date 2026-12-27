/** Página 3: la palanca. Se separan la bola, la vara y tu brazo; los símbolos de los rodillos se dibujan acá. */
import type { Page } from 'playwright';
import {
  alignTo,
  blank,
  bulbs,
  cut,
  difference,
  insideQuad,
  patch,
  smear,
  trim,
  withShadow,
  type Layer,
  type Picture,
  type Quad,
  type Rect,
} from '../lib/layers.ts';
import { drawSvg, FULL, open, W, type Scene } from './kit.ts';

const ARM: Rect = { x: 1330, y: 350, w: 462, h: 658 };
const BALL = { x: 1444, y: 517, r: 73 } as const;
/** La vara, de la bola a la bisagra. */
const ROD: Quad = [
  [1408, 560],
  [1456, 560],
  [1417, 796],
  [1376, 790],
];
const PRIZE: Rect = { x: 520, y: 690, w: 760, h: 318 };
const SIGN: Rect = { x: 470, y: 50, w: 850, h: 270 };
/** Las lamparitas del cartel: el arco de arriba y los dos costados. */
const BULBS: readonly Rect[] = [
  { x: 776, y: 78, w: 242, h: 42 },
  { x: 480, y: 176, w: 156, h: 140 },
  { x: 1160, y: 176, w: 156, h: 140 },
];

// ---- Los símbolos ---------------------------------------------------------------------------------

/** Un casillero del rodillo. */
const CELL = { w: 190, h: 176 } as const;
const INK = '#2a1420';
const line = `stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"`;

const SYMBOLS = [
  // Siete
  `<path d="M34 26H158V60C130 88 112 118 108 156H60C64 118 84 88 110 64H66V82H34Z" fill="${INK}" stroke="${INK}" stroke-width="20" stroke-linejoin="round"/>
   <path d="M34 26H158V60C130 88 112 118 108 156H60C64 118 84 88 110 64H66V82H34Z" fill="#d6242f" stroke="#f3c95a" stroke-width="8" stroke-linejoin="round"/>
   <path d="M46 38H146" stroke="#ff8a7c" stroke-width="7" stroke-linecap="round"/>`,
  // Pescado
  `<path d="M130 88L172 54C166 76 166 100 172 122Z" fill="#3f8fc4" ${line}/>
   <path d="M18 88C44 44 108 40 140 88C108 136 44 132 18 88Z" fill="#5cb8e0" ${line}/>
   <path d="M34 82C56 58 90 54 114 70" stroke="#c4ecfa" stroke-width="7" stroke-linecap="round" fill="none"/>
   <path d="M76 62C88 78 88 100 76 116" stroke="${INK}" stroke-width="5" fill="none"/><circle cx="50" cy="82" r="8" fill="${INK}"/>`,
  // Campana
  `<circle cx="95" cy="142" r="14" fill="#b9791f" ${line}/>
   <path d="M95 24C126 24 138 48 140 80C141 104 148 116 162 128H28C42 116 49 104 50 80C52 48 64 24 95 24Z" fill="#f0b93a" ${line}/>
   <path d="M72 48C64 60 62 78 62 94" stroke="#fff0b4" stroke-width="9" stroke-linecap="round" fill="none"/>`,
  // Huellita
  `<g fill="#8b4bb5" ${line}><ellipse cx="42" cy="78" rx="17" ry="22" transform="rotate(-24 42 78)"/>
   <ellipse cx="76" cy="48" rx="18" ry="24" transform="rotate(-8 76 48)"/><ellipse cx="116" cy="48" rx="18" ry="24" transform="rotate(8 116 48)"/>
   <ellipse cx="150" cy="78" rx="17" ry="22" transform="rotate(24 150 78)"/>
   <path d="M96 82C122 82 142 112 138 134C134 152 114 146 96 146C78 146 58 152 54 134C50 112 70 82 96 82Z"/></g>
   <path d="M76 104C82 98 88 95 96 95" stroke="#d3a5ee" stroke-width="8" stroke-linecap="round" fill="none"/>`,
  // Cerezas
  `<path d="M62 106C68 68 88 44 126 30M130 106C132 74 130 50 126 30" fill="none" stroke="#3f7a35" stroke-width="9" stroke-linecap="round"/>
   <path d="M126 30C142 14 162 18 172 30C158 44 138 44 126 30Z" fill="#62ad4c" ${line}/>
   <circle cx="60" cy="122" r="31" fill="#cf2436" ${line}/><circle cx="130" cy="124" r="31" fill="#cf2436" ${line}/>
   <path d="M44 114C46 106 52 102 58 101M114 116C116 108 122 104 128 103" stroke="#ff9d9d" stroke-width="7" stroke-linecap="round" fill="none"/>`,
  // Joya
  `<path d="M58 40H132L166 80L95 152L24 80Z" fill="#35b8a4" ${line}/>
   <path d="M24 80H166M58 40L76 80L95 152L114 80L132 40" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
   <path d="M64 50L48 70" stroke="#c8fff2" stroke-width="7" stroke-linecap="round"/>`,
] as const;

/** La tira de un rodillo: los símbolos en columna, con el último repetido arriba y el primero abajo para dar la vuelta. */
async function reel(page: Page): Promise<Picture> {
  const column = [SYMBOLS[SYMBOLS.length - 1], ...SYMBOLS, SYMBOLS[0]];
  const h = CELL.h * column.length;
  return drawSvg(
    page,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL.w}" height="${h}" viewBox="0 0 ${CELL.w} ${h}">${column
      .map((s, i) => `<g transform="translate(0 ${i * CELL.h})">${s}</g>`)
      .join('')}</svg>`,
    CELL.w,
    h,
  );
}

const loose = (image: Picture): Layer => ({ x: 0, y: 0, w: image.width, h: image.height, image });

export async function lever(page: Page): Promise<Scene> {
  const up = await open(page, 'escena3-c');
  const main = alignTo(up, await open(page, 'escena3-a'), [ARM]);
  const pulled = alignTo(up, await open(page, 'escena3-b'), [ARM]);
  const prize = alignTo(up, await open(page, 'escena3-d'), [PRIZE, SIGN]);

  // La máquina sin palanca: la pared de atrás sale de la imagen con la palanca abajo, y la ranura se copia de más abajo.
  const wall = patch(up, pulled, { x: 1348, y: 424, w: 180, h: 330 }, 10);
  const machine: Picture = { ...blank(W, up.height), data: up.data.slice() };
  for (let y = 0; y < wall.h; y++)
    for (let x = 0; x < wall.w; x++) {
      const [i, j] = [((wall.y + y) * W + wall.x + x) * 4, (y * wall.w + x) * 4];
      const a = (wall.image.data[j + 3] ?? 0) / 255;
      for (let c = 0; c < 3; c++)
        machine.data[i + c] = Math.round(
          (machine.data[i + c] ?? 0) * (1 - a) + (wall.image.data[j + c] ?? 0) * a,
        );
    }
  for (let y = 744; y < 800; y++)
    for (let x = 1378; x < 1418; x++) {
      const i = (y * W + x) * 4;
      machine.data.set(up.data.subarray(i + 54 * W * 4, i + 54 * W * 4 + 3), i);
    }

  const strip = await reel(page);
  const [off1, off2] = bulbs(up, BULBS, [180, 1200]);
  return {
    machine: cut(machine, FULL),
    off1,
    off2,
    lit: patch(up, prize, { x: 430, y: 16, w: 940, h: 306 }, 14),
    rod: trim(cut(up, { x: 1370, y: 550, w: 100, h: 256 }, (x, y) => insideQuad(ROD, x, y) + 0.5)),
    ball: trim(
      cut(
        up,
        { x: 1360, y: 430, w: 170, h: 170 },
        (x, y) => BALL.r - Math.hypot(x - BALL.x, y - BALL.y),
      ),
    ),
    arm: withShadow(trim(difference(main, up, ARM)), 6, 6, 0.45),
    coins: trim(difference(prize, up, PRIZE, { minSize: 6000 })),
    reel: loose(strip),
    reel_fast: loose(smear(strip, 46)),
  };
}
