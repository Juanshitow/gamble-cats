/**
 * Efectos ("juice"): partículas, destellos y brillos (docs/GDD.md §9).
 *
 * Los que se tiñen en el juego (destello, trocitos de cascarón, confeti, anillo) son blancos con
 * sombra gris, igual que la silueta "?" de los gatos: el mismo dibujo sirve para el color de
 * cualquier rareza. Los que tienen color propio (corazón, estrella, humo) no se tiñen.
 */
import { PROGRESS_FILL } from '../backgrounds/casinoLayout.ts';
import { art, defineSprite, ellipse, outline, overlay, shade, type Rows } from './dsl.ts';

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

/** Engranaje dorado de 8 dientes con agujero al centro. */
const gear = (() => {
  const S = 16;
  const c = S / 2;
  let rows: Rows = Array.from({ length: S }, (_, y) => {
    let row = '';
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      // Distancia angular al diente más cercano (cada 45°), convertida a píxeles de ancho.
      const step = Math.PI / 4;
      const off = Math.abs(((a + step / 2 + Math.PI * 2) % step) - step / 2);
      const tooth = r <= 6.6 && off * r <= 1.3;
      row += r <= 2 ? '.' : r <= 4.8 || tooth ? 'y' : '.';
    }
    return row;
  });
  rows = shade(rows, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  rows = shade(rows, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  rows = shade(rows, { side: 'top', depth: 1, from: 'y', to: 'l' });
  return outline(rows);
})();

export const iconSettings = defineSprite({
  id: 'icon_settings',
  group: 'interfaz',
  size: [16, 16],
  animations: { default: { fps: 1, loop: false, frames: [gear] } },
});

/** Interruptor: cápsula oscura con la perilla a la izquierda (apagado) o verde a la derecha. */
function toggle(on: boolean): Rows {
  const W = 18;
  const H = 10;
  const track = on ? 'g' : '2';
  let rows: Rows = Array.from({ length: H }, (_, y) => {
    let row = '';
    for (let x = 0; x < W; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const inside =
        (px >= 5 && px <= 13 && Math.abs(py - 5) <= 4) ||
        Math.hypot(px - 5, py - 5) <= 4 ||
        Math.hypot(px - 13, py - 5) <= 4;
      row += inside ? track : '.';
    }
    return row;
  });
  const knobX = on ? 13 : 5;
  const knob = on ? 'y' : 'q';
  rows = overlay(rows, ellipse(W, H, knobX, 5, 3, 3, knob));
  rows = shade(rows, { side: 'bottom', depth: 1, from: knob, to: on ? 'Y' : 's' });
  return outline(rows);
}

export const uiToggle = defineSprite({
  id: 'ui_toggle',
  group: 'interfaz',
  size: [18, 10],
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
