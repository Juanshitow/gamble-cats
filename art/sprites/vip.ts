/**
 * Renacer y Árbol Cósmico (Hito 7, docs/GDD.md §7): la ficha roja del renacer (distinta de la Ficha
 * Dorada de los eventos), el ícono del botón Renacer y los íconos de 16×16 de cada mejora VIP.
 *
 * Convención de nombres: `vip_<id>` (los ids de src/data/vip.ts). Igual que los íconos de la
 * Tienda: se dibuja el relleno con 1 px libre en cada borde y `outline` pone el contorno de tinta.
 */
import {
  art,
  defineSprite,
  ellipse,
  mirror,
  outline,
  overlay,
  polygon,
  recolor,
  shade,
  stroke,
  type Rows,
  type SpriteDef,
} from './dsl.ts';

const ICON = 16;
const CHIP = 12;

function icon(id: string, rows: Rows, legend?: SpriteDef['legend']): SpriteDef {
  return defineSprite({
    id,
    group: 'renacer',
    size: [ICON, ICON],
    ...(legend ? { legend } : {}),
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });
}

// ---- Ficha del renacer: roja con muescas crema, gira sobre su eje (8 frames) -------------------
/** La ficha vista con un ancho de `scaleX` (1 = de frente, ~0 = de canto). */
function luckyChipFrame(scaleX: number): Rows {
  const R = 4.9;
  const rx = Math.max(0.7, R * scaleX);
  let c = ellipse(CHIP, CHIP, 6, 6, rx, R, 'r');
  if (scaleX > 0.3) {
    // Anillo crema y centro rojo, como una ficha de casino.
    c = overlay(c, ellipse(CHIP, CHIP, 6, 6, rx * 0.66, R * 0.66, 'C'));
    c = overlay(c, ellipse(CHIP, CHIP, 6, 6, Math.max(0.6, rx * 0.46), R * 0.46, 'r'));
    // Muescas crema en el canto, arriba y abajo (y a los lados si se ve de frente).
    for (const [x, y] of [
      [5, 1],
      [6, 1],
      [5, 10],
      [6, 10],
    ] as const)
      c = overlay(c, art`C`, x, y);
    if (scaleX > 0.85) {
      for (const [x, y] of [
        [1, 5],
        [1, 6],
        [10, 5],
        [10, 6],
      ] as const)
        c = overlay(c, art`C`, x, y);
    }
  } else {
    c = recolor(c, { r: 'R' });
  }
  c = shade(c, { side: 'right', depth: 1, from: 'r', to: 'R' });
  c = shade(c, { side: 'top', depth: 1, from: 'r', to: 't' });
  return outline(c);
}

const CHIP_SCALES = [1, 0.92, 0.7, 0.38, 0.1, 0.38, 0.7, 0.92];

/** `spin` gira (la cascada del renacer); el frame 0 es la ficha de frente (contador del HUD). */
export const luckyChip = defineSprite({
  id: 'lucky_chip',
  group: 'renacer',
  size: [CHIP, CHIP],
  animations: {
    spin: { fps: 12, loop: true, frames: CHIP_SCALES.map(luckyChipFrame) },
  },
});

// ---- Botón Renacer: flecha circular dorada alrededor de una ficha roja --------------------------
const rebirthIcon = (() => {
  let s = ellipse(ICON, ICON, 8, 8, 6.6, 6.6, 'y');
  s = overlay(s, ellipse(ICON, ICON, 8, 8, 4.5, 4.5, '_'));
  // Hueco arriba a la derecha: ahí termina la flecha (gira en el sentido del reloj).
  s = overlay(
    s,
    art`
      ____
      ____
      ____
    `,
    9,
    1,
  );
  s = shade(s, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'top', depth: 1, from: 'y', to: 'l' });
  // Punta de la flecha, bajando por la derecha.
  s = overlay(
    s,
    art`
      lyyyY
      .yyY.
      ..Y..
    `,
    10,
    4,
  );
  // La ficha del centro.
  s = overlay(s, ellipse(ICON, ICON, 8, 8, 2.6, 2.6, 'r'));
  s = overlay(s, art`CC`, 7, 7);
  s = overlay(s, art`CC`, 7, 8);
  s = shade(s, { side: 'right', depth: 1, from: 'r', to: 'R' });
  return outline(s);
})();

// ---- Íconos del Árbol Cósmico -------------------------------------------------------------------

/** Bolsillos Profundos: una bolsa de terciopelo rebosando monedas. */
const deepPockets = outline(art`
  ................
  ................
  .....lyy.yy.....
  ....lyyYyyYY....
  ...yyYlyyYyyY...
  ...yyyyYyyyYY...
  ..tttttttttttr..
  ..trrrrrrrrrrR..
  ..trrrrrrrrrrR..
  ..trrrryyrrrrR..
  ..trrrylyYrrrR..
  ..trrrryYrrrrR..
  ..trrrrrrrrrrR..
  ...trrrrrrrrR...
  ....RRRRRRRR....
  ................
`);

/** Crupier Amigo: una mano... patita dando una moneda de propina. */
const friendlyDealer = outline(art`
  ................
  ......lyyy......
  .....lyyYyY.....
  .....yyYYyY.....
  .....yyyYyY.....
  ......yYYY......
  ................
  ....bb.bb.bb....
  ...bpbbpbbpbb...
  ...bbbbbbbbbb...
  ..bbbppppppbbb..
  ..bbbppppppbbb..
  ..bbbbppppbbbb..
  ...bbbbbbbbbb...
  ...wwwwwwwwww...
  ................
`);

/** Herencia Felina (dinero ×1.5): medallón de oro con cara de gato. */
const felineLegacy = (() => {
  const ear = polygon(
    ICON,
    ICON,
    [
      [1.5, 8],
      [2.5, 1.5],
      [7, 5],
    ],
    'y',
  );
  let s = overlay(ellipse(ICON, ICON, 8, 9, 6.3, 5.6, 'y'), overlay(ear, mirror(ear)));
  s = overlay(s, art`l`, 3, 4);
  s = overlay(s, art`l`, 12, 4);
  s = shade(s, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'top', depth: 1, from: 'y', to: 'l' });
  // Ojitos cerrados y felices, nariz rosa y bigotes.
  s = overlay(
    s,
    art`
      .k.....k.
      k.k...k.k
      .........
      ....pp....
      .Y..YY..Y.
    `,
    3,
    8,
  );
  return outline(s);
})();

/** Suerte de Nacimiento (+2 de suerte): herradura dorada con sus clavos. */
const bornLucky = (() => {
  let s = stroke(
    ICON,
    ICON,
    [
      [4.5, 2.5],
      [3.4, 7.5],
      [4.6, 11.5],
      [8, 13.3],
      [11.4, 11.5],
      [12.6, 7.5],
      [11.5, 2.5],
    ],
    1.6,
    'y',
  );
  s = shade(s, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  for (const [x, y] of [
    [3, 6],
    [4, 10],
    [7, 13],
    [11, 10],
    [12, 6],
  ] as const)
    s = overlay(s, art`U`, x, y);
  s = overlay(s, art`ll`, 3, 2);
  s = overlay(s, art`ll`, 11, 2);
  return outline(s);
})();

/** Capital Inicial (empezar con dinero): una matita que da una moneda, en su maceta. */
const seedMoney = (() => {
  let s = polygon(
    ICON,
    ICON,
    [
      [3.5, 10],
      [12.5, 10],
      [11.2, 14.6],
      [4.8, 14.6],
    ],
    'r',
  );
  s = overlay(s, art`tttttttttt`, 3, 10);
  s = shade(s, { side: 'right', depth: 1, from: 'r', to: 'R' });
  // Tallo y dos hojas.
  s = overlay(
    s,
    art`
      ....g....
      ....g....
      hh..g..hh
      hhh.g.hhh
      .hhhghhh.
      ....g....
    `,
    3,
    4,
  );
  s = shade(s, { side: 'bottom', depth: 1, from: 'h', to: 'g' });
  // La moneda arriba del todo.
  s = overlay(s, ellipse(ICON, ICON, 8, 3.2, 2.6, 2.4, 'y'));
  s = overlay(s, art`Y`, 8, 3);
  s = overlay(s, art`l`, 7, 2);
  return outline(s);
})();

/** Mamá Veterana (la barra pide menos clicks): medalla con cinta de terciopelo y una huellita. */
const veteranMom = (() => {
  let s = polygon(
    ICON,
    ICON,
    [
      [3.5, 1],
      [7, 1],
      [8.5, 7],
      [6.5, 8],
    ],
    'r',
  );
  s = overlay(s, mirror(s));
  s = overlay(
    s,
    polygon(
      ICON,
      ICON,
      [
        [7, 1],
        [9, 1],
        [8.5, 7],
        [7.5, 7],
      ],
      't',
    ),
  );
  s = overlay(s, ellipse(ICON, ICON, 8, 10.5, 4.6, 4.3, 'y'));
  s = shade(s, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'right', depth: 1, from: 'r', to: 'R' });
  s = overlay(
    s,
    art`
      U.U.U
      .....
      .UUU.
      .UUU.
    `,
    6,
    8,
  );
  s = overlay(s, art`l`, 5, 8);
  return outline(s);
})();

/** Mejor Tasa (lotes más chicos): etiqueta de precio con un "%". */
const betterRate = (() => {
  let s = polygon(
    ICON,
    ICON,
    [
      [1.5, 8],
      [5, 3.5],
      [14.5, 3.5],
      [14.5, 12.5],
      [5, 12.5],
    ],
    'C',
  );
  s = shade(s, { side: 'bottom', depth: 1, from: 'C', to: 'q' });
  s = shade(s, { side: 'right', depth: 1, from: 'C', to: 'q' });
  s = overlay(s, art`_`, 4, 7);
  s = overlay(s, art`_`, 4, 8);
  s = overlay(
    s,
    art`
      rr...r
      rr..r.
      ...r..
      ..r...
      .r..rr
      r...rr
    `,
    7,
    5,
  );
  return outline(s);
})();

/** Abrelatas (los huevos se abren solos): un huevo que se destapa solo, con un engranaje. */
const autoOpener = (() => {
  const egg = ellipse(ICON, ICON, 7, 9, 4.8, 6, 'C');
  // La tapa (arriba de la grieta) sube 2 px.
  const zig = (x: number): number => 7 + (x % 2);
  const bottom = egg.map((row, y) => [...row].map((c, x) => (y >= zig(x) ? c : '.')).join(''));
  const top = egg.map((row, y) => [...row].map((c, x) => (y < zig(x) ? c : '.')).join(''));
  let s = overlay(bottom, top.slice(2).concat(['.'.repeat(ICON), '.'.repeat(ICON)]));
  s = shade(s, { side: 'right', depth: 1, from: 'C', to: 'q' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'C', to: 'q' });
  // Engranaje dorado abajo a la derecha.
  s = overlay(
    s,
    art`
      .y.y.
      yyyyy
      .yUy.
      yyyyy
      .y.y.
    `,
    10,
    10,
  );
  return outline(s);
})();

/** Telescopio (desbloquea el Cósmico): telescopio de terciopelo apuntando a una estrella lila. */
const telescope = (() => {
  let s = stroke(
    ICON,
    ICON,
    [
      [3, 10.5],
      [11, 4.5],
    ],
    1.9,
    'r',
  );
  s = shade(s, { side: 'bottom', depth: 1, from: 'r', to: 'R' });
  // Aros dorados y la lente.
  s = overlay(s, art`y`, 5, 8);
  s = overlay(s, art`y`, 6, 9);
  s = overlay(s, art`y`, 8, 6);
  s = overlay(s, art`y`, 9, 7);
  s = overlay(s, art`ll`, 11, 3);
  s = overlay(s, art`l`, 12, 4);
  // Trípode.
  s = overlay(
    s,
    art`
      ..U..
      .U.U.
      .U.U.
      U...U
    `,
    5,
    10,
  );
  // Estrella.
  s = overlay(
    s,
    art`
      .v.
      vwv
      .v.
    `,
    1,
    1,
  );
  return outline(s);
})();

export const iconRebirth = defineSprite({
  id: 'icon_rebirth',
  group: 'renacer',
  size: [ICON, ICON],
  animations: { default: { fps: 1, loop: false, frames: [rebirthIcon] } },
});

export const VIP_ICON_SPRITES: readonly SpriteDef[] = [
  icon('vip_feline_legacy', felineLegacy),
  icon('vip_born_lucky', bornLucky),
  icon('vip_seed_money', seedMoney),
  icon('vip_veteran_mom', veteranMom),
  icon('vip_better_rate', betterRate),
  icon('vip_auto_opener', autoOpener),
  icon('vip_telescope', telescope, { v: 'pastel_lilac' }),
  icon('vip_deep_pockets', deepPockets),
  icon('vip_friendly_dealer', friendlyDealer),
];

export const VIP_SPRITES: readonly SpriteDef[] = [luckyChip, iconRebirth, ...VIP_ICON_SPRITES];
