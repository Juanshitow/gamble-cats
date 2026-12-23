/**
 * Efectos ("juice"): partículas, destellos y brillos (docs/GDD.md §9).
 *
 * Los que se tiñen en el juego (destello, trocitos de cascarón, confeti, anillo) son blancos con
 * sombra gris, igual que la silueta "?" de los gatos: el mismo dibujo sirve para el color de
 * cualquier rareza. Los que tienen color propio (corazón, estrella, humo) no se tiñen.
 */
import { PROGRESS_FILL } from '../backgrounds/casinoLayout.ts';
import { art, defineSprite, ellipse, overlay, place, shade, type Rows } from './dsl.ts';
import { finishIcon, MATERIAL, OBJ } from './objectKit.ts';
import { volume } from './volume.ts';

// ---- Click a Mamá: corazones y estrellas ------------------------------------------------------

const heart = art`
  .kk.kk.
  kwpkppk
  kpppppk
  kpppptk
  .kpptk.
  ..ktk..
  ...k...
`;

/** El mismo corazón con el brillo más grande: alternando, parece que late. */
const heartBeat = art`
  .kk.kk.
  kwwkppk
  kwppppk
  kpppptk
  .kpptk.
  ..ktk..
  ...k...
`;

export const fxHeart = defineSprite({
  id: 'fx_heart',
  group: 'efectos',
  size: [7, 7],
  animations: { default: { fps: 8, loop: true, frames: [heart, heartBeat] } },
});

/** Estrella de 4 puntas que titila: grande → chica. */
const starBig = art`
  ....k....
  ...kyk...
  ...kyk...
  .kkylykk.
  kyllwlyYk
  .kkylYkk.
  ...kYk...
  ...kYk...
  ....k....
`;

const starSmall = art`
  .........
  ....k....
  ...kyk...
  ..kylyk..
  .kylwlYk.
  ..kyYYk..
  ...kYk...
  ....k....
  .........
`;

export const fxStar = defineSprite({
  id: 'fx_star',
  group: 'efectos',
  size: [9, 9],
  animations: { default: { fps: 10, loop: true, frames: [starBig, starSmall] } },
});

// ---- Destello (se tiñe) -----------------------------------------------------------------------

const sparkleA = art`
  .....
  ..w..
  .www.
  ..w..
  .....
`;

const sparkleB = art`
  ..w..
  ..w..
  wwwww
  ..w..
  ..w..
`;

const sparkleC = art`
  .....
  .....
  ..w..
  .....
  .....
`;

export const fxSparkle = defineSprite({
  id: 'fx_sparkle',
  group: 'efectos',
  size: [5, 5],
  allowOrphans: true,
  animations: {
    default: { fps: 12, loop: true, frames: [sparkleA, sparkleB, sparkleA, sparkleC] },
  },
});

// ---- Humo y polvo ---------------------------------------------------------------------------

const PUFF = 12;

/** Nube redonda de radio `r` (tres bolitas), sombreada abajo a la derecha. */
function cloud(r: number): Rows {
  const c = PUFF / 2;
  let rows = ellipse(PUFF, PUFF, c, c + 0.5, r, r * 0.85, 'C');
  rows = overlay(
    rows,
    ellipse(PUFF, PUFF, c - r * 0.55, c + 0.5 + r * 0.2, r * 0.6, r * 0.55, 'C'),
  );
  rows = overlay(
    rows,
    ellipse(PUFF, PUFF, c + r * 0.55, c + 0.5 + r * 0.2, r * 0.6, r * 0.55, 'C'),
  );
  rows = shade(rows, { side: 'bottom', depth: 1, from: 'C', to: 's' });
  return shade(rows, { side: 'right', depth: 1, from: 'C', to: 's' });
}

/** Se deshace en tramado (1 de cada 2 píxeles): sin transparencias parciales. */
function dissolve(rows: Rows): Rows {
  return rows.map((row, y) =>
    [...row].map((ch, x) => (ch !== '.' && (x + y) % 2 === 0 ? '.' : ch)).join(''),
  );
}

export const fxPuff = defineSprite({
  id: 'fx_puff',
  group: 'efectos',
  size: [PUFF, PUFF],
  allowOrphans: true,
  animations: {
    /** Humo al abrir un huevo. */
    big: { fps: 12, loop: false, frames: [cloud(2), cloud(3.5), cloud(5), dissolve(cloud(5.5))] },
    /** Polvo al aterrizar un huevo. */
    small: { fps: 12, loop: false, frames: [cloud(1.5), cloud(2.5), dissolve(cloud(3))] },
  },
});

// ---- Trocitos de cascarón (se tiñen del color de la rareza) -----------------------------------

const shellA = art`
  .kkk.
  kwwwk
  kqqk.
  .kk..
  .....
`;

const shellB = art`
  ..kk.
  .kwwk
  kwwqk
  .kqk.
  ..k..
`;

const shellC = art`
  kk...
  kwkk.
  kwwwk
  .kqqk
  ..kk.
`;

export const fxShell = defineSprite({
  id: 'fx_shell',
  group: 'efectos',
  size: [5, 5],
  // Cada frame es un trocito distinto: la partícula elige uno al azar.
  animations: { default: { fps: 1, loop: false, frames: [shellA, shellB, shellC] } },
});

// ---- Confeti (se tiñe): un papelito que gira -------------------------------------------------

export const fxConfetti = defineSprite({
  id: 'fx_confetti',
  group: 'efectos',
  size: [3, 3],
  animations: {
    default: {
      fps: 10,
      loop: true,
      frames: [
        ['...', 'www', 'www'],
        ['..w', '.w.', 'w..'],
        ['.w.', '.w.', '.w.'],
        ['w..', '.w.', '..w'],
      ],
    },
  },
});

// ---- Anillo que se expande (se tiñe): el "pop" de un huevo o de la barra llena ----------------

const RING = 32;

function ring(r: number, thickness: number): Rows {
  const c = RING / 2;
  const disc = ellipse(RING, RING, c, c, r, r, 'w');
  const hole = ellipse(RING, RING, c, c, r - thickness, r - thickness, '_');
  return overlay(disc, hole);
}

export const fxRing = defineSprite({
  id: 'fx_ring',
  group: 'efectos',
  size: [RING, RING],
  allowOrphans: true,
  animations: {
    default: {
      fps: 20,
      loop: false,
      frames: [ring(4, 2), ring(8, 2), ring(11, 1.5), ring(14, 1), dissolve(ring(15.5, 1))],
    },
  },
});

// ---- Brillo que recorre la barra de progreso ---------------------------------------------------

/** Banda diagonal, paralela a las rayas del relleno, con bordes de oro claro. */
const barShine: Rows = Array.from({ length: PROGRESS_FILL.h }, (_, y) => {
  let row = '';
  for (let x = 0; x < 8; x++) {
    const d = x - y;
    row += d === 1 ? 'w' : d === 0 || d === 2 ? 'l' : '.';
  }
  return row;
});

export const uiBarShine = defineSprite({
  id: 'ui_bar_shine',
  group: 'efectos',
  size: [8, PROGRESS_FILL.h],
  animations: { default: { fps: 1, loop: false, frames: [barShine] } },
});

// ---- Ajustes: engranaje e interruptor ----------------------------------------------------------

/** Engranaje dorado de 8 dientes; el eje es un ojo de gato verde. */
const gear = (() => {
  const S = 16;
  const c = S / 2;
  const shape: Rows = Array.from({ length: S }, (_, y) => {
    let row = '';
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      // Distancia angular al diente más cercano (cada 45°), convertida a píxeles de ancho.
      const step = Math.PI / 4;
      const off = Math.abs(((a + step / 2 + Math.PI * 2) % step) - step / 2);
      const tooth = r <= 6.8 && off * r <= 1.5;
      row += r <= 5.2 || tooth ? 'y' : '.';
    }
    return row;
  });
  const lit = volume(shape, { cx: c, cy: c, rx: 7.4, ry: 7.4 }, MATERIAL.gold);
  const eye = art`
    .AAAA.
    AGkkGA
    AhkkhA
    AHkkhA
    AhkkGA
    .AAAA.
  `;
  return finishIcon(overlay(lit, eye, 5, 5));
})();

export const iconSettings = defineSprite({
  id: 'icon_settings',
  group: 'interfaz',
  size: [16, 16],
  legend: OBJ,
  animations: { default: { fps: 1, loop: false, frames: [gear] } },
});

/** Perilla del interruptor: una cabecita de gato, despierta (encendido) o dormida (apagado). */
const knobAwake = art`
  l.....y
  ly...yY
  lyyyyyY
  yKyyyKY
  yKyyyKY
  yyyyYYU
  .YYYUU.
`;
const knobAsleep = art`
  q.....s
  qs...sS
  qsssssS
  sssssSS
  sKKsKKS
  ssssSSS
  .SSSSS.
`;

/** Interruptor: un tubo de neón, verde encendido con la perilla a la derecha, o apagado. */
function toggle(on: boolean): Rows {
  const W = 18;
  const H = 10;
  // Tonos del tubo, de arriba a abajo.
  const tones = on ? '.GgHHhhg..' : '.12333321.';
  const track: Rows = Array.from({ length: H }, (_, y) => {
    let row = '';
    for (let x = 0; x < W; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const inside =
        (px >= 5 && px <= 13 && Math.abs(py - 5) <= 4) ||
        Math.hypot(px - 5, py - 5) <= 4 ||
        Math.hypot(px - 13, py - 5) <= 4;
      row += inside ? (tones[y] === '.' ? (on ? 'G' : '1') : (tones[y] ?? '.')) : '.';
    }
    return row;
  });
  const knob = finishIcon(place(on ? knobAwake : knobAsleep, 9, 9, 1, 1));
  return overlay(finishIcon(track), knob, on ? 9 : 0, 0);
}

export const uiToggle = defineSprite({
  id: 'ui_toggle',
  group: 'interfaz',
  size: [18, 10],
  legend: OBJ,
  animations: {
    off: { fps: 1, loop: false, frames: [toggle(false)] },
    on: { fps: 1, loop: false, frames: [toggle(true)] },
  },
});

export const FX_SPRITES = [
  fxHeart,
  fxStar,
  fxSparkle,
  fxPuff,
  fxShell,
  fxConfetti,
  fxRing,
  uiBarShine,
  iconSettings,
  uiToggle,
];
