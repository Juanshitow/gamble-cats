/**
 * Piezas de interfaz. Los paneles son "9-slice": la imagen se corta en 9 partes; las 4 esquinas
 * se dibujan tal cual, los bordes se estiran en una dirección y el centro en ambas. Así un mismo
 * dibujo de 18×18 sirve para paneles de cualquier tamaño sin deformar las esquinas.
 */
import {
  art,
  defineSprite,
  ellipse,
  outline,
  overlay,
  place,
  polygon,
  recolor,
  shade,
  type Rows,
} from './dsl.ts';
import { PROGRESS_BAR, PROGRESS_FILL } from '../backgrounds/casinoLayout.ts';

// Marco déco: filo de luz, oro, y un filete oscuro que hunde el fondo. En cada esquina, un cuarto de
// abanico dorado (las esquinas de 6×6 no se estiran).
const panel = art`
  ..kkkkkkkkkkkkkk..
  .kllllllllllllyYk.
  klyYYYYYYYYYYYYYUk
  klYUuuuuuuuuuuUYUk
  klYulYu2222uYyuYUk
  klYuYu222222uYuYUk
  klYuu22222222uuYUk
  klYu2222222222uYUk
  klYu2222222222uYUk
  klYu2222222222uYUk
  klYu2222222222uYUk
  klYuu22222222uuYUk
  klYuYu222222uYuYUk
  klYuyYu2222uYyuYUk
  klYUuuuuuuuuuuUYUk
  kyYYYYYYYYYYYYYYUk
  .kUUUUUUUUUUUUUUk.
  ..kkkkkkkkkkkkkk..
`;

export const uiPanel = defineSprite({
  id: 'ui_panel',
  group: 'interfaz',
  size: [18, 18],
  legend: { u: 'gold_0' },
  animations: { default: { fps: 1, loop: false, frames: [panel] } },
});

// ---- Íconos de los botones del borde (16×16) ------------------------------------------------

/** Tienda: saco de monedas con el signo $. */
const shopIcon = (() => {
  let s = overlay(
    ellipse(16, 16, 8, 10.5, 6.2, 4.6, 'o'),
    polygon(
      16,
      16,
      [
        [4.5, 1.5],
        [11.5, 1.5],
        [9.5, 6.5],
        [6.5, 6.5],
      ],
      'o',
    ),
  );
  s = recolor(s, { o: 'y' }, { x: 0, y: 5, w: 16, h: 1 });
  s = shade(s, { side: 'right', depth: 2, from: 'o', to: 'O' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'o', to: 'O' });
  s = overlay(
    s,
    art`
      .y.
      yyy
      y..
      yyy
      ..y
      yyy
      .y.
    `,
    6,
    7,
  );
  return outline(s);
})();

/** Catdex: libro de terciopelo con una huellita dorada en la tapa. */
const catdexIcon = outline(
  place(
    art`
      Rtttttttt...
      RrrrrrrrrC..
      RrrrrrrrrCq.
      RrryryryrCq.
      RrrrrrrrrCq.
      RrrryyyrrCq.
      RrryyyyyrCq.
      RrrryyyrrCq.
      RrrrrrrrrCq.
      RrrrrrrrrCq.
      RRRRRRRRRCq.
      .CCCCCCCCCq.
      ..qqqqqqqqq.
    `,
    16,
    16,
    2,
    1,
  ),
);

/** Cerrar: botón rojo con una X crema. */
const closeIcon = (() => {
  let c = ellipse(12, 12, 6, 6, 5, 5, 'r');
  c = shade(c, { side: 'right', depth: 1, from: 'r', to: 'R' });
  c = shade(c, { side: 'bottom', depth: 1, from: 'r', to: 'R' });
  c = shade(c, { side: 'top', depth: 1, from: 'r', to: 't' });
  c = overlay(
    c,
    art`
      C...C
      .C.C.
      ..C..
      .C.C.
      C...C
    `,
    3,
    3,
  );
  return outline(c);
})();

const icon = (id: string, size: number, rows: Rows) =>
  defineSprite({
    id,
    group: 'interfaz',
    size: [size, size],
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });

export const iconShop = icon('icon_shop', 16, shopIcon);
export const iconCatdex = icon('icon_catdex', 16, catdexIcon);
export const iconClose = icon('icon_close', 12, closeIcon);

/**
 * Tramado para oscurecer la pantalla detrás de un menú o una tarjeta: 1 de cada 2 píxeles en
 * tinta (sin semitransparencias, así no aparecen colores fuera de la paleta). Se repite en mosaico.
 */
export const uiDim = defineSprite({
  id: 'ui_dim',
  group: 'interfaz',
  size: [2, 2],
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [['k.', '.k']] } },
});

// ---- Barra de progreso de Mamá ----------------------------------------------------------------

/** Marco: contorno de tinta, bisel dorado (luz arriba-izquierda) y fondo oscuro. */
function barFrame(w: number, h: number): Rows {
  return Array.from({ length: h }, (_, y) => {
    let row = '';
    for (let x = 0; x < w; x++) {
      const edgeX = x === 0 || x === w - 1;
      const edgeY = y === 0 || y === h - 1;
      if (edgeX && edgeY) row += '.';
      else if (edgeX || edgeY) row += 'k';
      else if (x === 1 || y === 1) row += x === w - 2 || y === h - 2 ? 'Y' : 'y';
      else if (x === w - 2 || y === h - 2) row += 'Y';
      else if (x === 2 || y === 2 || x === w - 3 || y === h - 3) row += 'U';
      else row += '1';
    }
    return row;
  });
}

export const uiBar = defineSprite({
  id: 'ui_bar',
  group: 'interfaz',
  size: [PROGRESS_BAR.w, PROGRESS_BAR.h],
  animations: {
    default: { fps: 1, loop: false, frames: [barFrame(PROGRESS_BAR.w, PROGRESS_BAR.h)] },
  },
});

/** Relleno rosa neón con rayas diagonales que avanzan (se recorta al ancho del progreso). */
const STRIPE_PERIOD = 8;
function barFill(step: number): Rows {
  const { w, h } = PROGRESS_FILL;
  return Array.from({ length: h }, (_, y) => {
    let row = '';
    for (let x = 0; x < w; x++) {
      // Tubo de neón líquido: brillo arriba, rayas que corren y la panza en sombra.
      if (y === 0) row += (x - step * 2 + STRIPE_PERIOD * 100) % 32 < 10 ? 'w' : 'p';
      else if (y === h - 1) row += 'v';
      else if (y === h - 2) row += 'V';
      else row += (x - y - step * 2 + STRIPE_PERIOD * 100) % STRIPE_PERIOD < 3 ? 'p' : 'm';
    }
    return row;
  });
}

export const uiBarFill = defineSprite({
  id: 'ui_bar_fill',
  group: 'interfaz',
  size: [PROGRESS_FILL.w, PROGRESS_FILL.h],
  legend: { m: 'rare_mythic', V: 'plum_3', v: 'plum_2' },
  animations: {
    default: {
      fps: 8,
      loop: true,
      frames: Array.from({ length: 16 }, (_, step) => barFill(step)),
    },
  },
});

// ---- Cinta de terciopelo ("¡NUEVO!") ---------------------------------------------------------
// 3-slice: las puntas en V (8 px a cada lado) no se deforman; el centro se estira a lo ancho del
// texto. Terciopelo con luz arriba, sombra abajo y dos hilos dorados (continuos: se estiran bien).
export const RIBBON = { w: 24, h: 16, end: 8 } as const;

const ribbonRows: Rows = (() => {
  const { w, h } = RIBBON;
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const inside = y >= 1 && y <= h - 2 && x >= 1 && x <= w - 2;
      // Muesca en V en cada punta.
      const notch = Math.max(0, 3.5 - Math.abs(y - (h - 1) / 2) * 0.9);
      const cut = x - 1 < notch || w - 2 - x < notch;
      if (!inside || cut) row += '.';
      else if (y <= 2) row += 't';
      else if (y >= h - 3) row += 'R';
      else if ((y === 4 || y === h - 5) && x > 4 && x < w - 5) row += 'y';
      else row += 'r';
    }
    rows.push(row);
  }
  return outline(rows);
})();

export const uiRibbon = defineSprite({
  id: 'ui_ribbon',
  group: 'interfaz',
  size: [RIBBON.w, RIBBON.h],
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [ribbonRows] } },
});

// ---- Sellos del Catdex: "visto en dorado" y "visto en holo" -----------------------------------
// Medallitas de 11×11 con una estrella. Tienen silueta: la de una variante todavía no vista se
// muestra apagada (gris) en el Catdex.
const STAMP = 11;
const stampStar = art`
  ..w..
  .lwl.
  wllll
  .lll.
  .l.l.
`;

const stampGolden: Rows = (() => {
  let c = ellipse(STAMP, STAMP, 5, 5, 4.6, 4.6, 'y');
  c = shade(c, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  c = shade(c, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  c = shade(c, { side: 'top', depth: 1, from: 'y', to: 'l' });
  c = overlay(c, recolor(stampStar, { l: 'U', w: 'U' }), 3, 3);
  return outline(c);
})();

/** Holo: bandas diagonales de arcoíris (como la variante) y la estrella blanca. */
const stampHolo: Rows = (() => {
  const bands = ['t', 'x', 'y', 'v', 'n', 'e', 'm'];
  const disc = ellipse(STAMP, STAMP, 5, 5, 4.6, 4.6, '#');
  let c: Rows = disc.map((row, y) =>
    [...row]
      .map((ch, x) => (ch === '#' ? (bands[Math.floor((x + y) / 2) % 7] ?? 'w') : '.'))
      .join(''),
  );
  c = overlay(c, recolor(stampStar, { l: 'w' }), 3, 3);
  return outline(c);
})();

export const stampGoldenSprite = defineSprite({
  id: 'stamp_golden',
  group: 'interfaz',
  size: [STAMP, STAMP],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [stampGolden] } },
});

export const stampHoloSprite = defineSprite({
  id: 'stamp_holo',
  group: 'interfaz',
  size: [STAMP, STAMP],
  silhouette: true,
  legend: { v: 'rare_uncommon', n: 'rare_special', e: 'rare_epic', m: 'rare_mythic' },
  animations: { default: { fps: 1, loop: false, frames: [stampHolo] } },
});

/** Flechita dorada para desplazar listas (apunta arriba; abajo = dada vuelta). */
export const uiArrow = defineSprite({
  id: 'ui_arrow',
  group: 'interfaz',
  size: [9, 6],
  animations: {
    default: {
      fps: 1,
      loop: false,
      frames: [
        outline(art`
          .........
          ....l....
          ...yyy...
          ..yyyyY..
          .........
          .........
        `),
      ],
    },
  },
});

// ---- Espera de una habilidad (18×18, 24 frames) ---------------------------------------------
// Un círculo tramado (1 de cada 2 píxeles en tinta, como ui_dim) que tapa la parte de la espera
// que falta: el frame i deja ver i/24 de la vuelta, en sentido horario desde arriba. Así el
// "reloj" queda en la grilla de píxeles y sin colores fuera de la paleta.
export const COOLDOWN = { size: 18, frames: 24 } as const;

function cooldownFrame(i: number): Rows {
  const { size, frames } = COOLDOWN;
  const r = size / 2;
  const revealed = (i / frames) * Math.PI * 2;
  return Array.from({ length: size }, (_, y) => {
    let row = '';
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - r;
      const dy = y + 0.5 - r;
      // Ángulo desde las 12 en punto, en sentido horario (0 → 2π).
      const a = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);
      const dark = dx * dx + dy * dy <= r * r && a >= revealed && (x + y) % 2 === 0;
      row += dark ? 'k' : '.';
    }
    return row;
  });
}

export const uiCooldown = defineSprite({
  id: 'ui_cooldown',
  group: 'interfaz',
  size: [COOLDOWN.size, COOLDOWN.size],
  allowOrphans: true,
  animations: {
    default: {
      fps: 1,
      loop: false,
      frames: Array.from({ length: COOLDOWN.frames }, (_, i) => cooldownFrame(i)),
    },
  },
});

export const UI_SPRITES = [
  uiPanel,
  iconShop,
  iconCatdex,
  iconClose,
  uiDim,
  uiBar,
  uiBarFill,
  uiRibbon,
  stampGoldenSprite,
  stampHoloSprite,
  uiArrow,
  uiCooldown,
];
