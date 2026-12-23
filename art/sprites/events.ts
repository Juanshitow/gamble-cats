/**
 * Eventos (Hito 6, docs/GDD.md §6 y §12): la Ficha Dorada que gira, los focos de la Rueda, los
 * íconos de los premios (16×16), el Imán de Fichas y el trofeo de los logros.
 *
 * Igual que los íconos de la Tienda: se dibuja el relleno con 1 px libre en cada borde y `outline`
 * pone el contorno de tinta.
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  outline,
  overlay,
  place,
  recolor,
  shade,
  STD_LEGEND,
  type Rows,
  type SpriteDef,
} from './dsl.ts';
import { finishIcon, OBJ } from './objectKit.ts';
import { PAW } from './shop.ts';

const ICON = 16;
const EPIC = { e: 'rare_epic', E: 'night_3', v: 'pastel_lilac' } as const;

/** `sparkles`: lleva destellos sueltos a propósito (no avisar de píxeles sueltos). */
function icon(id: string, rows: Rows, group = 'eventos', sparkles = false): SpriteDef {
  return defineSprite({
    id,
    group,
    ...(sparkles ? { allowOrphans: true } : {}),
    size: [ICON, ICON],
    legend: { ...OBJ, ...EPIC },
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });
}

// ---- Ficha Dorada: gira sobre su eje (8 frames) --------------------------------------------------
/** La ficha vista con un ancho de `scaleX` (1 = de frente, ~0 = de canto). */
function chipFrame(scaleX: number): Rows {
  const R = 6.6;
  const rx = Math.max(0.7, R * scaleX);
  let c = ellipse(ICON, ICON, 8, 8, rx, R, 'y');
  if (scaleX > 0.3) {
    // Anillo interior y centro brillante, como una ficha de casino.
    c = overlay(c, ellipse(ICON, ICON, 8, 8, rx * 0.66, R * 0.66, 'Y'));
    c = overlay(c, ellipse(ICON, ICON, 8, 8, Math.max(0.6, rx * 0.5), R * 0.5, 'y'));
    c = overlay(c, ellipse(ICON, ICON, 8, 8, Math.max(0.6, rx * 0.25), R * 0.25, 'l'));
    // Muescas blancas arriba y abajo.
    c = overlay(c, art`w`, 7, 2);
    c = overlay(c, art`w`, 8, 2);
    c = overlay(c, art`w`, 7, 13);
    c = overlay(c, art`w`, 8, 13);
  } else {
    c = recolor(c, { y: 'Y' });
  }
  c = shade(c, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  return outline(c);
}

const CHIP_SCALES = [1, 0.92, 0.7, 0.38, 0.1, 0.38, 0.7, 0.92];

export const goldenChip = defineSprite({
  id: 'golden_chip',
  group: 'eventos',
  size: [ICON, ICON],
  animations: {
    spin: { fps: 10, loop: true, frames: CHIP_SCALES.map(chipFrame) },
  },
});

// ---- Focos de la Rueda (7×7): apagado y prendido --------------------------------------------------
export const wheelBulb = defineSprite({
  id: 'wheel_bulb',
  group: 'eventos',
  size: [7, 7],
  animations: {
    off: {
      fps: 1,
      loop: false,
      frames: [
        art`
          ..kkk..
          .kYYUk.
          kYyYUUk
          kYYUUUk
          kUUUUUk
          .kUUUk.
          ..kkk..
        `,
      ],
    },
    on: {
      fps: 1,
      loop: false,
      frames: [
        art`
          ..yly..
          .llwlly
          ylwwwly
          lwwwwll
          ylwwlly
          .yllly.
          ..yly..
        `,
      ],
    },
  },
});

// ---- Íconos de los premios -------------------------------------------------------------------------

/** Bolsa de arpillera atada con hilo dorado y un "$". */
const bag = (() => {
  let b = ellipse(ICON, ICON, 8, 10, 5.6, 4.3, 'o');
  b = overlay(
    b,
    art`
      .o..o.
      ..oo..
      .yyyy.
      ..oo..
    `,
    5,
    2,
  );
  b = shade(b, { side: 'right', depth: 1, from: 'o', to: 'O' });
  b = shade(b, { side: 'bottom', depth: 1, from: 'o', to: 'O' });
  b = overlay(
    b,
    art`
      .y.
      yyy
      y..
      yyy
      ..y
      yyy
      .y.
    `,
    7,
    7,
  );
  return b;
})();

const loot = outline(bag);

/** Botín grande: la bolsa con una pila de monedas al lado. */
const lootBig = (() => {
  const coins = art`
    .yyyY.
    .UUUU.
    .yyyY.
    .UUUU.
    .yyyY.
    .UUUU.
  `;
  return compose(ICON, ICON, [
    { rows: outline(place(bag, ICON, ICON, -2, 0)), x: 0, y: 0 },
    { rows: outline(place(coins, ICON, ICON, 9, 8)), x: 0, y: 0 },
  ]);
})();

/** Forma de huevo: como una elipse, pero más angosta arriba y más panzona abajo. */
function eggShape(cx: number, cy: number, rx: number, ry: number, ch: string): Rows {
  return Array.from({ length: ICON }, (_, y) => {
    let row = '';
    for (let x = 0; x < ICON; x++) {
      const ny = (y + 0.5 - cy) / ry;
      const nx = (x + 0.5 - cx) / (rx * (1 + 0.14 * ny));
      row += nx * nx + ny * ny <= 1 ? ch : '.';
    }
    return row;
  });
}

function egg(cx: number, cy: number, rx: number, ry: number, base = 'C', dark = 'q', hi = 'w') {
  let e = eggShape(cx, cy, rx, ry, base);
  e = shade(e, { side: 'right', depth: 1, from: base, to: dark });
  e = shade(e, { side: 'bottom', depth: 1, from: base, to: dark });
  e = overlay(e, art(hi), Math.floor(cx - rx / 2), Math.floor(cy - ry / 2));
  return outline(e);
}

/** Tres huevos. */
const eggs = compose(ICON, ICON, [
  { rows: egg(8, 5.6, 2.6, 3.3), x: 0, y: 0 },
  { rows: egg(4.6, 10.6, 2.6, 3.3), x: 0, y: 0 },
  { rows: egg(11.4, 10.6, 2.6, 3.3), x: 0, y: 0 },
]);

/** Montaña de huevos. */
const eggsMany = compose(ICON, ICON, [
  { rows: egg(5.6, 6.4, 2.2, 2.8), x: 0, y: 0 },
  { rows: egg(10.4, 6.4, 2.2, 2.8), x: 0, y: 0 },
  { rows: egg(3.4, 11.6, 2.2, 2.8), x: 0, y: 0 },
  { rows: egg(8, 11.6, 2.2, 2.8), x: 0, y: 0 },
  { rows: egg(12.6, 11.6, 2.2, 2.8), x: 0, y: 0 },
]);

/** Huevo grande con destellos (Épico en violeta, Legendario en oro). */
function bigEgg(base: string, dark: string, hi: string): Rows {
  const e = egg(8, 8.6, 4.4, 5.6, base, dark, hi);
  return compose(ICON, ICON, [
    { rows: e, x: 0, y: 0 },
    { rows: art`w`, x: 14, y: 2 },
    { rows: art`w`, x: 1, y: 4 },
  ]);
}

const epicEgg = bigEgg('e', 'E', 'v');
const legendaryEgg = bigEgg('y', 'Y', 'l');

/** Frenesí: moneda de oro con un 7 rojo (dinero ×7). */
const frenzy = (() => {
  let c = ellipse(ICON, ICON, 8, 8, 6.6, 6.6, 'y');
  c = shade(c, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  c = shade(c, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  c = overlay(
    c,
    art`
      rrrrr
      rrrrr
      ...rr
      ..rr.
      ..rr.
      .rr..
      .rr..
    `,
    5,
    4,
  );
  c = overlay(c, art`l`, 4, 3);
  return outline(c);
})();

/** Clic Furioso: la patita con un rayo. */
const clickFrenzy = (() => {
  const bolt = art`
    ...ly
    ..lyY
    .lyY.
    lyyyy
    ..lY.
    .lY..
    lY...
  `;
  return compose(ICON, ICON, [
    { rows: outline(recolor(PAW, { c: 'o', q: 'O' })), x: 0, y: 0 },
    { rows: outline(place(bolt, ICON, ICON, 10, 1)), x: 0, y: 0 },
  ]);
})();

/** Giro gratis: una ruedita de casillas rojas y doradas. */
const miniWheel = (() => {
  const rows: string[] = [];
  for (let y = 0; y < ICON; y++) {
    let row = '';
    for (let x = 0; x < ICON; x++) {
      const dx = x + 0.5 - 8;
      const dy = y + 0.5 - 8;
      const d = Math.hypot(dx, dy);
      const turns = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
      if (d > 6.6) row += '.';
      else if (d > 5.4) row += 'Y';
      else if (d < 1.6) row += 'l';
      else row += Math.floor(turns * 8) % 2 === 0 ? 'r' : '2';
    }
    rows.push(row);
  }
  return outline(rows);
})();

export const REWARD_ICON_SPRITES: readonly SpriteDef[] = [
  icon('reward_loot', loot),
  icon('reward_loot_big', lootBig),
  icon('reward_eggs', eggs),
  icon('reward_eggs_many', eggsMany),
  icon('reward_epic_egg', epicEgg, 'eventos', true),
  icon('reward_legendary_egg', legendaryEgg, 'eventos', true),
  icon('reward_frenzy', frenzy),
  icon('reward_click_frenzy', clickFrenzy),
  icon('reward_free_spin', miniWheel),
];

// ---- Imán de Fichas (ícono de la Tienda): las puntas de acero son orejas ----------------------------
const chipMagnet = (() => {
  const magnet = finishIcon(art`
    ................
    ................
    ................
    ................
    ................
    ..w..........q..
    ..wq........qs..
    ..wqs......wqs..
    ..trr......trR..
    ..trr......trR..
    ..trrr....trrR..
    ..rrrrttttrrRR..
    ...rrrrrrrrRR...
    ....RRRRRRvv....
    ................
    ................
  `);
  const chip = finishIcon(art`
    ........
    ..lyyy..
    .lyyyyY.
    .lyUlyY.
    .yyUlYY.
    .yyyYYU.
    ..YYUU..
    ........
  `);
  return compose(ICON, ICON, [
    { rows: magnet, x: 0, y: 0 },
    { rows: art`N........N`, x: 3, y: 3 },
    { rows: chip, x: 4, y: 1 },
  ]);
})();

export const chipMagnetIcon: SpriteDef = {
  ...icon('upgrade_chip_magnet', chipMagnet, 'tienda', true),
  legend: { ...STD_LEGEND, ...OBJ },
};

// ---- Trofeo de los logros (con silueta para los que faltan) -----------------------------------------
// Copa con una cabeza de gato grabada, asas de cola de gato y pie de terciopelo.
const trophy = finishIcon(art`
  ................
  ...llyyyyyyYY...
  .yylYYYYYYYYUYY.
  .y.lyAyyyyAYU.Y.
  .y.lyAAyyAAYU.Y.
  .y.lyAAAAAAYU.Y.
  ..yylAAAAAAUYY..
  ....lyAAAAYU....
  .....lyyYYU.....
  ......lyYU......
  .......yU.......
  ......lyYU......
  ....tttrrrRR....
  ....rrrrRRRv....
  ................
  ................
`);

export const iconTrophy = defineSprite({
  id: 'icon_trophy',
  group: 'eventos',
  size: [ICON, ICON],
  legend: OBJ,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [trophy] } },
});

export const EVENT_SPRITES: readonly SpriteDef[] = [
  goldenChip,
  wheelBulb,
  ...REWARD_ICON_SPRITES,
  chipMagnetIcon,
  iconTrophy,
];
