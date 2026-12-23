/**
 * Piezas del estilo "art déco felino con neón": papel tapiz de abanicos, nicho con forma de cabeza de
 * gato, columnas con capitel de gato, cortinas y cenefa con pliegues, y la tragamonedas con orejas.
 */
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from '../sprites/canvas.ts';
import { NICHE, RAIL_Y, SCREEN, SLOT_MACHINE, STAGE_X } from './casinoLayout.ts';
import { mod } from './pieces.ts';

const W = SCREEN.width;

export interface DecoScheme {
  deep: PaletteName;
  dark: PaletteName;
  base: PaletteName;
  light: PaletteName;
}

export const DECO_SCHEMES: readonly DecoScheme[] = [
  { deep: 'velvet_0', dark: 'velvet_1', base: 'velvet_2', light: 'velvet_3' },
  { deep: 'night_1', dark: 'teal_1', base: 'teal_2', light: 'rare_special' },
  { deep: 'night_1', dark: 'plum_1', base: 'plum_2', light: 'plum_3' },
  { deep: 'felt_0', dark: 'felt_1', base: 'felt_2', light: 'felt_3' },
];

// ---- Papel tapiz -------------------------------------------------------------------------------

/** Colores del papel tapiz: borde del abanico (al medio y a los costados), arco, fondo y perlita. */
export interface FanTones {
  edge: PaletteName;
  side: PaletteName;
  ring: PaletteName;
  base: PaletteName;
  pearl: PaletteName;
}
const VIOLET_FANS: FanTones = {
  edge: 'night_3',
  side: 'plum_1',
  ring: 'plum_1',
  base: 'night_2',
  pearl: 'gold_1',
};

/** Abanicos déco encimados (como escamas): cada uno con sus arcos y una perlita dorada en la base. */
export function drawFanWallpaper(
  c: PixelCanvas,
  y0: number,
  y1: number,
  tones: FanTones = VIOLET_FANS,
): void {
  const r = 16;
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < W; x++) {
      // El abanico que queda encima es el de la fila más baja que cubre este píxel.
      for (let row = Math.floor(y / 8) + 2; row >= Math.floor(y / 8); row--) {
        const cy = row * 8;
        const off = row % 2 === 0 ? 0 : r;
        const cx = Math.round((x - off) / (r * 2)) * r * 2 + off;
        const d = Math.hypot(x - cx, (y - cy) * 1.05);
        if (y > cy || d > r) continue;
        const ring = Math.round(d);
        c.set(
          x,
          y,
          ring >= r - 1
            ? Math.abs(x - cx) < 10
              ? tones.edge
              : tones.side
            : ring === 9 || ring === 10
              ? tones.ring
              : tones.base,
        );
        if (d < 1.6) c.set(x, y, tones.pearl);
        break;
      }
    }
  }
}

// ---- Nicho -----------------------------------------------------------------------------------------

/** Un nicho: centro, media anchura, arriba (sin las orejas) y piso. */
export interface NicheShape {
  cx: number;
  half: number;
  top: number;
  floor: number;
}
const STAGE_NICHE: NicheShape = {
  cx: STAGE_X,
  half: NICHE.half,
  top: NICHE.top,
  floor: RAIL_Y,
};

/** ¿Está dentro del nicho? Cabeza de gato: cuadrado muy redondeado con dos orejas, abierto abajo. */
function inNiche(shape: NicheShape, x: number, y: number): boolean {
  const { cx, half, top, floor } = shape;
  // Las medidas de abajo son las del nicho de Mamá; los demás son el mismo, a escala.
  const k = half / NICHE.half;
  const dx = Math.abs(x + 0.5 - cx);
  const cy = top + 64 * k;
  const ny = Math.max(0, (cy - y - 0.5) / (64 * k));
  // Los cachetes son lo más ancho; hacia el piso se angosta un poco.
  const wide = half - 9 * k * Math.pow(Math.max(0, (y - cy - 20 * k) / (floor - cy - 20 * k)), 1.5);
  if (Math.pow(dx / wide, 2.35) + Math.pow(ny, 2.35) <= 1) return true;
  // Oreja: triángulo parado sobre la curva de la cabeza.
  const ear: readonly (readonly [number, number])[] = [
    [half - 3 * k, top + 42 * k],
    [half - 8 * k, top - 26 * k],
    [half - 54 * k, top + 8 * k],
  ];
  let hit = false;
  for (let i = 0, j = 2; i < 3; j = i++) {
    const [xi, yi] = ear[i] ?? [0, 0];
    const [xj, yj] = ear[j] ?? [0, 0];
    if (yi > y + 0.5 !== yj > y + 0.5 && dx < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi)
      hit = !hit;
  }
  return hit;
}

/** Distancia (aproximada) desde el borde del nicho hacia adentro (+) y hacia afuera (−). */
export function nicheField(shape: NicheShape = STAGE_NICHE): (x: number, y: number) => number {
  const reach = 26;
  const x0 = shape.cx - shape.half - reach;
  const w = (shape.half + reach) * 2;
  const h = shape.floor;
  const inside = new Array<boolean>(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) inside[y * w + x] = inNiche(shape, x0 + x, y);
  // Dos pasadas (chaflán 3-4): barato y suficiente para franjas de pocos píxeles.
  const pass = (target: boolean): number[] => {
    const d: number[] = inside.map((v) => (v === target ? 0 : 999));
    const at = (x: number, y: number) =>
      x < 0 || y < 0 || x >= w || y >= h ? 999 : (d[y * w + x] ?? 999);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        d[y * w + x] = Math.min(
          at(x, y),
          at(x - 1, y) + 3,
          at(x, y - 1) + 3,
          at(x - 1, y - 1) + 4,
          at(x + 1, y - 1) + 4,
        );
    for (let y = h - 1; y >= 0; y--)
      for (let x = w - 1; x >= 0; x--)
        d[y * w + x] = Math.min(
          at(x, y),
          at(x + 1, y) + 3,
          at(x, y + 1) + 3,
          at(x + 1, y + 1) + 4,
          at(x - 1, y + 1) + 4,
        );
    return d;
  };
  const toOut = pass(false);
  const toIn = pass(true);
  return (x, y) => {
    const i = y * w + (x - x0);
    if (x < x0 || x >= x0 + w || y < 0 || y >= h) return -999;
    return inside[i] ? (toOut[i] ?? 0) / 3 : -(toIn[i] ?? 0) / 3;
  };
}

// ---- Columnas -------------------------------------------------------------------------------------

/** Columna acanalada con capitel de cabeza de gato y base escalonada. */
export function drawColumn(c: PixelCanvas, x: number, y0: number, y1: number, w: number): void {
  const flutes: readonly PaletteName[] = [
    'ink',
    'night_3',
    'grey_1',
    'night_2',
    'night_3',
    'grey_1',
    'night_2',
    'night_3',
    'night_3',
    'night_1',
    'night_3',
    'night_2',
    'night_1',
    'night_2',
    'night_1',
    'ink',
  ];
  for (let i = 0; i < w; i++) c.vline(x + i, y0, y1 - y0, flutes[i] ?? 'night_2');
  // Anillos dorados.
  const ring = (y: number, grow: number, h: number): void => {
    c.rect(x - grow, y - 1, w + grow * 2, h + 2, 'ink');
    c.rect(x - grow + 1, y, w + grow * 2 - 2, h, 'gold_2');
    c.hline(x - grow + 1, y, w + grow * 2 - 2, 'gold_3');
    c.rect(x - grow + 2, y, 3, 1, 'gold_4');
    if (h > 1) c.hline(x - grow + 1, y + h - 1, w + grow * 2 - 2, 'gold_1');
  };
  ring(y0 + 34, 1, 3);
  ring(y0 + 40, 0, 1);
  ring(y1 - 14, 0, 1);
  ring(y1 - 10, 1, 4);
  ring(y1 - 5, 2, 5);
  // Capitel: carita dorada de gato.
  const face = [
    '..k............k..',
    '.kyk..........kyk.',
    '.klyk........kyYk.',
    '.klyykkkkkkkkyyYk.',
    'klyyyyyyyyyyyyyYYk',
    'klyyyyyyyyyyyyyYYk',
    'kyykkkyyyyyykkkYYk',
    'kyyyyykyyyykyyyYYk',
    'kyyyyyyyRRyyyyyYUk',
    'kyyYyyyykkyyyyYYUk',
    'kYyyyykkyykkyyYYUk',
    '.kYYyyyyyyyyYYYUk.',
    '..kUYYYYYYYYYUUk..',
    '...kkkkkkkkkkkk...',
  ];
  c.stamp(
    face,
    { k: 'ink', l: 'gold_4', y: 'gold_3', Y: 'gold_2', U: 'gold_1', R: 'velvet_2' },
    x + w / 2 - 9,
    y0 + 21,
  );
}

// ---- Telas ------------------------------------------------------------------------------------------

export const VELVET: readonly PaletteName[] = ['velvet_0', 'velvet_1', 'velvet_2', 'velvet_3'];

/** Pliegues: anchos distintos, con el lomo iluminado del lado de la luz y el valle bien oscuro. */
export function foldTone(u: number, flip: boolean): PaletteName {
  const folds = [0, 0.17, 0.42, 0.6, 0.83, 1];
  let i = 0;
  while (i < folds.length - 2 && u >= (folds[i + 1] ?? 1)) i++;
  const a = folds[i] ?? 0;
  const b = folds[i + 1] ?? 1;
  let t = (u - a) / (b - a);
  if (flip) t = 1 - t;
  const tone = t < 0.12 ? 1 : t < 0.3 ? 2 : t < 0.46 ? 3 : t < 0.7 ? 2 : t < 0.88 ? 1 : 0;
  return VELVET[tone] ?? 'velvet_2';
}

/** Anchos de una cortina recogida: arriba, en el lazo y abajo. */
const CURTAIN_WIDTHS = { top: 50, waist: 30, foot: 43 };

/** Cortina recogida a la altura `tie`, con su lazo dorado. `side`: −1 izquierda, 1 derecha. */
export function drawCurtain(
  c: PixelCanvas,
  side: -1 | 1,
  tie: number,
  bottom: number,
  { top, waist, foot }: typeof CURTAIN_WIDTHS = CURTAIN_WIDTHS,
): void {
  const width = (y: number): number =>
    y < tie
      ? Math.round(waist + (top - waist) * Math.pow(1 - y / tie, 1.4))
      : Math.round(waist + (foot - waist) * Math.pow((y - tie) / (bottom - tie), 0.55));
  const px = (x: number): number => (side < 0 ? x : W - 1 - x);
  for (let y = 0; y < bottom; y++) {
    const cw = width(y);
    for (let x = 0; x < cw; x++) c.set(px(x), y, foldTone(x / cw, side < 0));
    c.set(px(cw - 1), y, 'velvet_1');
    c.set(px(cw), y, 'ink');
  }
  // Dobladillo con galón dorado.
  for (let x = 0; x < width(bottom - 1); x++) {
    c.set(px(x), bottom - 6, 'gold_1');
    c.set(px(x), bottom - 5, mod(x, 6) < 3 ? 'gold_3' : 'gold_2');
    c.set(px(x), bottom - 4, 'gold_1');
  }
  // Lazo: cordón trenzado y borla.
  const cw = width(tie);
  for (let x = 0; x < cw + 1; x++) {
    const sag = Math.round(3 * Math.sin((x / cw) * Math.PI));
    for (let k = -3; k <= 3; k++) {
      const edge = Math.abs(k) === 3;
      const twist = mod(x + k, 5);
      c.set(
        px(x),
        tie + sag + k,
        edge ? 'ink' : twist < 1 ? 'gold_1' : twist < 3 ? 'gold_3' : 'gold_2',
      );
    }
  }
  const tassel = [
    '.kkkk.',
    'klyyYk',
    'kyyYYk',
    '.kkkk.',
    'klyYUk',
    'klyYUk',
    'klyYUk',
    'klyYUk',
    'kyyYUk',
    'kyYyUk',
    'kyYyUk',
    'kyYYUk',
    'kYUYUk',
    '.k.k.k',
  ];
  c.stamp(
    tassel,
    { k: 'ink', l: 'gold_4', y: 'gold_3', Y: 'gold_2', U: 'gold_1' },
    side < 0 ? cw - 5 : W - cw - 1,
    tie + 3,
  );
}

/** Cenefa: ondas de terciopelo colgadas, con pliegues que siguen la curva, fleco y medallones. */
export function drawSwags(c: PixelCanvas): void {
  const span = 80;
  c.rect(0, 0, W, 26, 'velvet_0');
  for (let x = 0; x < W; x++) {
    const u = (mod(x, span) - span / 2 + 0.5) / (span / 2);
    const edge = 11 + 14 * Math.pow(Math.max(0, 1 - u * u), 0.7);
    for (let y = 3; y < edge; y++) {
      const t = (y - 3) / (edge - 3);
      const k = mod(t * 3.2, 1);
      const lit = u < 0.25 ? 3 : 2;
      const tone = k < 0.2 ? 1 : k < 0.5 ? lit : k < 0.8 ? 2 : 1;
      c.set(x, y, Math.abs(u) > 0.95 ? 'velvet_0' : (VELVET[tone] ?? 'velvet_2'));
    }
    const e = Math.floor(edge);
    c.set(x, e, 'gold_1');
    c.set(x, e + 1, 'gold_3');
    c.set(x, e + 2, 'gold_2');
    c.set(x, e + 3, x % 3 === 0 ? 'ink' : 'gold_2');
    c.set(x, e + 4, x % 3 === 0 ? 'ink' : 'gold_1');
    c.set(x, e + 5, 'ink');
  }
  c.rect(0, 0, W, 3, 'gold_2');
  c.hline(0, 0, W, 'gold_3');
  c.hline(0, 3, W, 'ink');
  // Medallones con huellita donde se juntan las ondas.
  const medal = [
    '...kkkkkkk...',
    '..klllyyyYk..',
    '.klyRyyyRyYk.',
    'klyyRyRyRyyYk',
    'klRyyyRyyyRYk',
    'kyRyyyyyyyRYk',
    'kyyyyRRRyyyYk',
    'kyyyRRRRRyYUk',
    'kyyyRRRRRyYUk',
    '.kYyyRRRyYUk.',
    '..kYYYYYYUk..',
    '...kkkkkkk...',
  ];
  for (let x = 0; x <= W; x += span)
    c.stamp(
      medal,
      { k: 'ink', l: 'gold_4', y: 'gold_3', Y: 'gold_2', U: 'gold_1', R: 'velvet_1' },
      x - 6,
      3,
    );
}

// ---- Tragamonedas con orejas ----------------------------------------------------------------------

const SYMBOLS: Readonly<Record<'seven' | 'fish' | 'paw' | 'bell', readonly string[]>> = {
  seven: [
    'ttttttt',
    'tttttttt'.slice(0, 7),
    'R...ttt',
    '...ttr.',
    '..ttr..',
    '..ttR..',
    '.ttr...',
    '.ttR...',
  ],
  fish: ['.......', '..aa..a', '.aaaaaa', 'akaaaAa', 'aaaaAAa', '.AAAA.A', '..A...A', '.......'],
  paw: ['..p.p..', '..p.p..', 'p.....p', 'p.ppp.p', '.ppppp.', '.pPPPp.', '..P.P..', '.......'],
  bell: ['...Y...', '..lyy..', '.lyyyY.', '.lyyyY.', '.lyyyY.', 'lyyyyyY', 'YYYYYYY', '...U...'],
};

const SYMBOL_LEGEND = {
  '.': null,
  t: 'velvet_3',
  r: 'velvet_2',
  R: 'velvet_1',
  a: 'rare_special',
  A: 'teal_2',
  k: 'ink',
  p: 'rare_mythic',
  P: 'plum_3',
  l: 'gold_4',
  y: 'gold_3',
  Y: 'gold_2',
  U: 'gold_1',
} as const;

/** Tragamonedas déco (44×104 + palanca). Los ojos y las bombillas se encienden con `bg_slot_lights`. */
export function drawCatMachine(
  c: PixelCanvas,
  x: number,
  y: number,
  s: DecoScheme,
  reels: readonly (keyof typeof SYMBOLS)[],
): void {
  const { w, h } = SLOT_MACHINE;
  const mid = x + w / 2;
  // `half`: media anchura de cada franja; el sombreado va del borde claro (izq.) al oscuro (der.).
  const row = (yy: number, half: number): void => {
    c.hline(mid - half - 1, yy, half * 2 + 2, 'ink');
    c.hline(mid - half, yy, half * 2, s.base);
    c.hline(mid - half, yy, 2, s.light);
    c.hline(mid + half - 6, yy, 6, s.dark);
    c.hline(mid + half - 2, yy, 2, s.deep);
  };

  // Orejas.
  for (let i = 0; i < 12; i++) {
    const len = Math.round(1 + i * 0.95);
    for (const side of [-1, 1] as const) {
      const outer =
        side < 0 ? mid - 18 + Math.round((11 - i) * 0.12) : mid + 17 - Math.round((11 - i) * 0.12);
      for (let k = -1; k <= len; k++) {
        const xx = outer - side * k;
        const edge = k === -1 || k === len || i === 0;
        const inner = i > 4 && k > 1 && k < len - 2;
        c.set(xx, y + i, edge ? 'ink' : inner ? 'plum_3' : side < 0 ? 'gold_3' : 'gold_2');
      }
    }
  }
  // Cabeza: cúpula dorada por fuera, cara esmaltada por dentro.
  for (let i = 0; i < 24; i++) {
    const t = Math.max(0, 1 - i / 9);
    const half = Math.round(20 - 5 * t * t);
    const yy = y + 8 + i;
    c.hline(mid - half - 1, yy, half * 2 + 2, 'ink');
    if (i === 0) continue;
    c.hline(mid - half, yy, half * 2, i < 3 ? 'gold_3' : 'gold_2');
    c.hline(mid - half, yy, 2, 'gold_4');
    c.hline(mid + half - 2, yy, 2, 'gold_1');
    if (i > 2 && i < 23) {
      c.hline(mid - half + 3, yy, half * 2 - 6, s.dark);
      if (i > 3) c.hline(mid - half + 4, yy, half * 2 - 8, i < 6 ? s.light : s.base);
      if (i > 3) c.hline(mid + half - 8, yy, 4, s.dark);
    }
  }
  // Ojos apagados, nariz, boca y bigotes.
  for (const ex of [mid - 13, mid + 6]) {
    c.rect(ex + 1, y + 14, 5, 7, 'ink');
    c.rect(ex, y + 15, 7, 5, 'ink');
    c.rect(ex + 1, y + 15, 5, 5, 'gold_1');
    c.rect(ex + 3, y + 15, 1, 5, 'ink');
  }
  c.hline(mid - 2, y + 20, 4, 'pink');
  c.hline(mid - 1, y + 21, 2, 'pink');
  c.stamp(['k..kk..k', '.kk..kk.'], { '.': null, k: 'ink' }, mid - 4, y + 22);
  for (const dy of [0, 3]) {
    c.hline(mid - 16, y + 21 + dy, 5, 'gold_4');
    c.hline(mid + 11, y + 21 + dy, 5, 'gold_3');
  }
  // Collar de bombillas.
  c.rect(mid - 21, y + 31, 42, 6, 'ink');
  c.rect(mid - 20, y + 32, 40, 4, 'gold_2');
  c.hline(mid - 20, y + 32, 40, 'gold_3');
  for (let i = 0; i < 9; i++) c.rect(mid - 18 + i * 4 + (i > 4 ? 1 : 0), y + 33, 2, 2, 'gold_1');

  // Gabinete: se angosta en la pantalla y se abre en la base.
  for (let yy = y + 37; yy < y + h - 8; yy++) row(yy, 20);

  // Pantalla con marco escalonado y tres rodillos.
  const sy = y + 39;
  c.rect(mid - 18, sy, 36, 24, 'ink');
  c.rect(mid - 17, sy + 1, 34, 22, 'gold_2');
  c.hline(mid - 17, sy + 1, 34, 'gold_4');
  c.vline(mid - 17, sy + 1, 22, 'gold_3');
  c.vline(mid + 16, sy + 1, 22, 'gold_1');
  c.hline(mid - 17, sy + 22, 34, 'gold_1');
  c.rect(mid - 15, sy + 3, 30, 18, 'ink');
  reels.forEach((id, i) => {
    const rx = mid - 14 + i * 10 - (i > 0 ? 0 : 0);
    c.rect(rx, sy + 4, 8, 16, 'cream');
    c.hline(rx, sy + 4, 8, 'fur_cream_0');
    c.hline(rx, sy + 5, 8, 'fur_cream_1');
    c.hline(rx, sy + 18, 8, 'fur_cream_1');
    c.hline(rx, sy + 19, 8, 'fur_cream_0');
    c.stamp(SYMBOLS[id], SYMBOL_LEGEND, rx, sy + 8);
  });
  // Reflejo del vidrio.
  for (let i = 0; i < 6; i++) c.set(mid - 14 + i, sy + 9 - i, 'white');

  // Botonera que sobresale.
  c.rect(mid - 22, y + 64, 44, 10, 'ink');
  c.rect(mid - 21, y + 65, 42, 3, s.light);
  c.rect(mid - 21, y + 68, 42, 5, s.dark);
  c.hline(mid - 21, y + 72, 42, s.deep);
  const buttons: readonly (readonly [PaletteName, PaletteName])[] = [
    ['rare_special', 'teal_2'],
    ['gold_3', 'gold_2'],
    ['rare_mythic', 'plum_3'],
  ];
  buttons.forEach(([light, dark], i) => {
    const bx = mid - 15 + i * 11;
    c.rect(bx - 1, y + 67, 9, 4, 'ink');
    c.hline(bx, y + 67, 7, light);
    c.hline(bx, y + 68, 7, light);
    c.hline(bx, y + 69, 7, dark);
    c.hline(bx + 1, y + 67, 2, 'white');
  });

  // Panel de abajo: abanico déco.
  c.rect(mid - 16, y + 76, 32, 19, 'ink');
  c.rect(mid - 15, y + 77, 30, 17, s.deep);
  for (let yy = 0; yy < 17; yy++) {
    for (let xx = -15; xx < 15; xx++) {
      const dx = xx + 0.5;
      const dy = 17 - yy;
      const d = Math.hypot(dx, dy);
      if (d > 15.5) continue;
      const ang = (Math.atan2(dy, dx) / Math.PI) * 9;
      const lit = dx < 2;
      const color: PaletteName =
        d > 14.3
          ? 'gold_2'
          : d < 4
            ? 'gold_3'
            : d < 5
              ? 'ink'
              : Math.floor(ang) % 2 === 0
                ? lit
                  ? 'gold_3'
                  : 'gold_2'
                : s.base;
      c.set(mid + xx, y + 77 + yy, color);
    }
  }

  // Base escalonada.
  c.rect(mid - 22, y + h - 9, 44, 9, 'ink');
  c.rect(mid - 21, y + h - 8, 42, 3, 'gold_2');
  c.hline(mid - 21, y + h - 8, 42, 'gold_4');
  c.rect(mid - 21, y + h - 4, 42, 4, 'gold_1');
  c.hline(mid - 21, y + h - 4, 42, 'gold_2');

  // Palanca con bolita.
  const lx = x + w - 1;
  c.rect(lx, y + 50, 4, 16, 'ink');
  c.vline(lx + 1, y + 50, 15, 'grey_2');
  c.vline(lx + 2, y + 50, 15, 'grey_1');
  c.stamp(
    ['.kkk.', 'kwttk', 'ktttk', 'kttrk', '.kkk.'],
    { '.': null, k: 'ink', w: 'white', t: 'velvet_3', r: 'velvet_2' },
    lx - 1,
    y + 45,
  );
}
