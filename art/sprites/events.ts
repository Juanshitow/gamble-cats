/**
 * Eventos (Hito 6, docs/GDD.md §6 y §12): la Ficha Dorada que gira, los focos de la Rueda, los
 * íconos de los premios (16×16), el Imán de Fichas y el trofeo de los logros.
 *
 * Igual que los íconos de la Tienda: se dibuja el relleno con 1 px libre en cada borde y
 * `finishIcon` pone el contorno. En la Rueda los premios se ven al doble, sobre rojo y ciruela.
 */
import { art, compose, defineSprite, ellipse, overlay, type Rows, type SpriteDef } from './dsl.ts';
import { catEgg, chipFace, finishIcon, MATERIAL, MONEY_BAG, OBJ, spinFrames } from './objectKit.ts';
import { pawIn } from './shop.ts';
import { volume } from './volume.ts';

const ICON = 16;

/** `sparkles`: lleva destellos sueltos a propósito (no avisar de píxeles sueltos). */
function icon(id: string, rows: Rows, group = 'eventos', sparkles = false): SpriteDef {
  return defineSprite({
    id,
    group,
    ...(sparkles ? { allowOrphans: true } : {}),
    size: [ICON, ICON],
    legend: OBJ,
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });
}

// ---- Ficha Dorada: gira sobre su eje (8 frames) --------------------------------------------------
export const goldenChip = defineSprite({
  id: 'golden_chip',
  group: 'eventos',
  size: [ICON, ICON],
  legend: OBJ,
  animations: {
    spin: {
      fps: 10,
      loop: true,
      frames: spinFrames(
        chipFace({ size: ICON, r: 6.6, body: 'y', notch: 'C', center: 'l', mark: 'A' }),
        14,
        [14, 12, 8, 4, 2, 4, 8, 12],
        (y) => (y === 7 ? 'C' : y < 7 ? 'Y' : 'U'),
      ).map((rows) => finishIcon(rows)),
    },
  },
});

// ---- Focos de la Rueda (7×7): apagado y prendido --------------------------------------------------
export const wheelBulb = defineSprite({
  id: 'wheel_bulb',
  group: 'eventos',
  size: [7, 7],
  legend: OBJ,
  animations: {
    off: {
      fps: 1,
      loop: false,
      frames: [
        art`
          ..kkk..
          .kUYAk.
          kUyUAAk
          kYUAAAk
          kUAAAUk
          .kAAUk.
          ..kkk..
        `,
      ],
    },
    on: {
      fps: 1,
      loop: false,
      frames: [
        art`
          ..xyx..
          .xlllx.
          xlwwwlx
          ywwwwly
          xlwwllx
          .xllyx.
          ..xyx..
        `,
      ],
    },
  },
});

// ---- Íconos de los premios -------------------------------------------------------------------------

const loot = finishIcon(MONEY_BAG);

/** Botín grande: la bolsa con una pila de monedas al lado. */
const lootBig = compose(ICON, ICON, [
  { rows: loot, x: -2, y: 0 },
  {
    rows: finishIcon(art`
      ........
      ..lyyY..
      .lyyyYU.
      .AUUUUA.
      .lyyyYU.
      .AUUUUA.
      .lyyyYU.
      ..UUUU..
      ........
    `),
    x: 8,
    y: 7,
  },
]);

/** Tres huevos. */
const eggs = compose(ICON, ICON, [
  { rows: catEgg('m'), x: 3, y: 0 },
  { rows: catEgg('m', 'blue'), x: 0, y: 7 },
  { rows: catEgg('m', 'lilac'), x: 7, y: 7 },
]);

/** Montaña de huevos. */
const eggsMany = compose(ICON, ICON, [
  { rows: catEgg('s', 'mint'), x: 2, y: 1 },
  { rows: catEgg('s'), x: 7, y: 1 },
  { rows: catEgg('s', 'blue'), x: 0, y: 8 },
  { rows: catEgg('s', 'lilac'), x: 9, y: 8 },
  { rows: catEgg('s'), x: 4, y: 8 },
]);

/** Huevo grande con orejas y destellos: el Épico (violeta, con su zigzag) y el Legendario (oro y gema). */
function bigEgg(base: 'E' | 'y', decor: Rows, x: number, y: number): Rows {
  const shape = art`
    ................
    ....#......#....
    ....##....##....
    ....########....
    ....########....
    ...##########...
    ...##########...
    ..############..
    ..############..
    ..############..
    ..############..
    ..############..
    ...##########...
    ....########....
    ................
    ................
  `.map((row) => row.replaceAll('#', base));
  const lit = volume(
    shape,
    { cx: 8, cy: 8.6, rx: 6.8, ry: 7 },
    { E: ['L', 'E', 'Z', 'J'], ...MATERIAL.gold },
  );
  return compose(ICON, ICON, [
    { rows: finishIcon(overlay(lit, decor, x, y)), x: 0, y: 0 },
    { rows: art`w`, x: 14, y: 2 },
    { rows: art`w`, x: 1, y: 4 },
  ]);
}
const epicEgg = bigEgg(
  'E',
  art`
    p...m...m...
    mm.mmm.mmm.m
    .mmmPmmmPmmP
    ..P...P...P.
  `,
  2,
  7,
);
const legendaryEgg = bigEgg(
  'y',
  art`
    ..AAAA..
    .AtwrRA.
    AttrrRRA
    ArrrRRvA
    .ArRRvA.
    ..AAAA..
  `,
  4,
  6,
);

/** Frenesí: moneda de oro con canto y un 7 rojo (dinero ×7). */
const frenzy = (() => {
  const disc = (y: number, ch: string) => ellipse(ICON, ICON, 8, y, 6.6, 6.6, ch);
  const face = volume(disc(7.5, 'y'), { cx: 8, cy: 7.5, rx: 7.4, ry: 7.4 }, MATERIAL.gold);
  const seven = art`
    tttttr.
    rrrrrRv
    vvvrRv.
    ..rRv..
    ..rRv..
    .rRv...
    .rRv...
    ..v....
  `;
  return finishIcon(overlay(overlay(disc(8.5, 'U'), face), seven, 5, 4));
})();

/** Click Furioso: la patita con un rayo. */
const clickFrenzy = compose(ICON, ICON, [
  { rows: finishIcon(pawIn({ C: 'c', c: 'o', d: 'O', D: 'Q' })), x: 0, y: 0 },
  {
    rows: finishIcon(art`
      ........
      ....ly..
      ...lyY..
      ..lyY...
      .lyyyyY.
      ...lyY..
      ..lyY...
      ..yY....
      ........
    `),
    x: 9,
    y: 0,
  },
]);

/** Giro gratis: la Rueda en chiquito, con sus orejas de oro. */
const miniWheel = (() => {
  const cy = 8.8;
  const wheel: Rows = Array.from({ length: ICON }, (_, y) => {
    let row = '';
    for (let x = 0; x < ICON; x++) {
      const dx = x + 0.5 - 8;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const turns = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
      const lit = -(dx + dy) / (Math.max(d, 1) * Math.SQRT2);
      if (d > 6.2) row += '.';
      else if (d > 4.6) row += lit > 0.6 ? 'l' : lit > -0.1 ? 'y' : lit > -0.7 ? 'Y' : 'U';
      else if (d < 1.5) row += lit > 0 ? 'l' : 'Y';
      else row += Math.floor(turns * 8) % 2 === 0 ? (dy > 1 ? 'r' : 't') : dy > 1 ? 'J' : 'Z';
    }
    return row;
  });
  const ears = art`
    ................
    ..l..........Y..
    ..ly........yY..
    ..lpy......ypU..
    ..lppy....yppU..
  `;
  return finishIcon(overlay(overlay(wheel, ears), wheel));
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

export const chipMagnetIcon = icon('upgrade_chip_magnet', chipMagnet, 'tienda', true);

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
