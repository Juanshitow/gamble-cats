/**
 * Tienda (Hito 5, docs/GDD.md §5 y §5.1): los íconos de 16×16 de cada mejora y habilidad, la
 * llamita del medidor de combo y la Patita Mecánica que se sienta junto a Mamá.
 *
 * Convención de nombres: `upgrade_<id>` y `ability_<id>` (los ids de src/data/upgrades.ts y
 * src/data/abilities.ts). Se dibuja solo el relleno, con sus tonos ya puestos (luz arriba-izquierda) y
 * 1 px libre en cada borde: `finishIcon` pone el contorno.
 */
import { poly, tube } from './cats/deco.ts';
import {
  art,
  blank,
  compose,
  defineSprite,
  ellipse,
  hold,
  overlay,
  place,
  recolor,
  stroke,
  type Rows,
  type SpriteDef,
} from './dsl.ts';
import { chipFace, finishIcon, MATERIAL, OBJ } from './objectKit.ts';
import { volume } from './volume.ts';

const ICON = 16;

function iconSprite(id: string, rows: Rows): SpriteDef {
  return defineSprite({
    id,
    group: 'tienda',
    size: [ICON, ICON],
    legend: OBJ,
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });
}

/** Apila capas del mismo lienzo (la primera, al fondo). */
function stack(...layers: Rows[]): Rows {
  return compose(
    ICON,
    ICON,
    layers.map((rows) => ({ rows, x: 0, y: 0 })),
  );
}

// ---- Patita (base de cuatro íconos y de la Patita Mecánica) --------------------------------------
// Vista desde abajo: cuatro dedos y la almohadilla grande con "frijolitos". Entre las partes queda
// 1 px libre, que el contorno vuelve tinta: así los dedos se leen separados a 16×16.
// C c d D = pelaje (luz → fondo); p P = almohadillas y su sombra; w = brillo.
export const PAW = art`
  ................
  ....Ccc..Ccc....
  ....cpp..cpp....
  ....cPd..cPd....
  ....cdD..cdD....
  .Ccc........Ccc.
  .cpp..Cccc..cpp.
  .cPd.Cccccd.cPd.
  .cdD.cppppd.cdD.
  ....cpwpppPd....
  ....cppppPPd....
  ....cpppPPPD....
  ....cdPPPdDD....
  .....dDDDDD.....
  ................
  ................
`;

/** La patita en otro material: el mismo dibujo con otra rampa. */
const pawIn = (tones: Readonly<Record<string, string>>): Rows => recolor(PAW, tones);
const sparkle = art`
  .w.
  www
  .w.
`;

/** Patitas Fuertes: patita crema con almohadillas rosas. */
const strongPaws = finishIcon(PAW);

/** Toque de Midas: la patita en oro, con un destello. */
const midasTouch = overlay(
  finishIcon(pawIn({ C: 'l', c: 'y', d: 'Y', D: 'U', p: 'l', P: 'Y' })),
  sparkle,
  12,
  1,
);

/** Patita Mecánica: patita de acero con almohadillas de luz celeste y remaches dorados. */
const roboPaw = overlay(
  finishIcon(pawIn({ C: 'w', c: 's', d: 'S', D: '3', p: 'N', P: 'T' })),
  art`
    y....y
  `,
  5,
  7,
);

/**
 * Patita Barredora: la patita celeste pasando a toda velocidad (rayas de viento a la izquierda) y un
 * cascarón que salta a la derecha: abre los huevos con solo pasar.
 */
const sweepingPaw = overlay(
  overlay(
    finishIcon(pawIn({ C: 'w', c: 'i', d: 'T', D: 'X' })),
    art`
      .ww.
      ....
      NNN.
      ....
      .ww.
    `,
    0,
    10,
  ),
  art`
    .C.
    C.d
  `,
  12,
  11,
);

// ---- Barra Exprés: un tubo de neón con tapas de oro y un rayo que lo cruza -----------------------
const bolt = finishIcon(art`
  .........
  ......ly.
  .....lyY.
  ....lyY..
  ...lyY...
  ..lyyyyy.
  ....lyY..
  ...lyY...
  ..lyY....
  ..yY.....
  ..Y......
  .........
`);
const expressBar = overlay(
  finishIcon(art`
    ................
    ................
    ................
    ................
    .ly..........yY.
    .lyppppppp333yY.
    .lywwwppmm222yY.
    .lymmmmmmm222YU.
    .yYmmmmmmm111YU.
    .yYPPPPPPP111YU.
    .yYZZZZZZZ111YU.
    .YU..........UU.
    ................
    ................
    ................
    ................
  `),
  bolt,
  4,
  2,
);

// ---- Leche de Oro: botella panzona con tapa y etiqueta de oro -------------------------------------
const goldenMilk = finishIcon(art`
  ................
  .....lyyyyY.....
  .....YYYYYU.....
  ......wCCd......
  ......wCCd......
  .....wCCCCd.....
  ....wCCCCCCd....
  ...wCCCCCCCdd...
  ...lyyyyyyyYY...
  ...lyAyyyyAYU...
  ...lyAAyyAAYU...
  ...lyAAAAAAYU...
  ...YYYAAAAYUU...
  ...CCCCCCCdDD...
  ....ddddDDDD....
  ................
`);

// ---- Nido Extra: canasta tejida con dos huevos con orejitas ---------------------------------------
const nestEgg = art`
  .........
  ..C...c..
  ..cc.cd..
  .Ccccccd.
  .wccccdd.
  .ccccccd.
  .ccccddD.
  ..cdddD..
  .........
`;
const extraNest = compose(ICON, ICON, [
  { rows: finishIcon(recolor(nestEgg, { C: 'w', c: 'i', d: 'T', D: 'X' })), x: 7, y: 0 },
  { rows: finishIcon(nestEgg), x: 0, y: 1 },
  {
    rows: finishIcon(
      place(
        art`
          .llyyyyyyyyyYYU.
          ..coOooOooOoOQ..
          ..oOooOooOooQQ..
          ..OooOooOooOQQ..
          ...oOooOooOQQ...
          ....QQQQQQQQ....
        `,
        ICON,
        ICON,
        0,
        9,
      ),
    ),
    x: 0,
    y: 0,
  },
]);

// ---- Zarpazo Crítico: tres tajos de neón que se afinan --------------------------------------------
const critSwipe = (() => {
  const slash = (dx: number, r: number, ch: string) =>
    tube(
      ICON,
      ICON,
      [
        [6.4 + dx, 1.6, 0.5 * r],
        [4.8 + dx, 7, 1.5 * r],
        [2 + dx, 14, 0.5 * r],
      ],
      ch,
    );
  const marks = [0, 4, 8];
  const glow = finishIcon(stack(...marks.map((dx) => slash(dx, 1, 'm'))));
  return stack(glow, ...marks.map((dx) => slash(dx - 0.4, 0.62, 'w')));
})();

// ---- Trébol de 4 Hojas: hojas de corazón, cada una con su luz -------------------------------------
const fourLeaf = (() => {
  const c = 7.5;
  const leaf = (sx: number, sy: number) => {
    const shape = stack(
      poly(
        ICON,
        ICON,
        [
          [c + sx * 0.4, c + sy * 0.4],
          [c + sx * 6.2, c + sy * 1.6],
          [c + sx * 4.6, c + sy * 4.6],
          [c + sx * 1.6, c + sy * 6.2],
        ],
        'h',
      ),
      ellipse(ICON, ICON, c + sx * 4.4, c + sy * 2.6, 2.2, 2.2, 'h'),
      ellipse(ICON, ICON, c + sx * 2.6, c + sy * 4.4, 2.2, 2.2, 'h'),
    );
    const ball = { cx: c + sx * 3.6, cy: c + sy * 3.6, rx: 4, ry: 4 };
    return finishIcon(
      volume(shape, ball, { h: ['M', 'h', 'g', 'G'] }, undefined, {
        light: 0.86,
        base: 0.2,
        shade: -0.1,
      }),
    );
  };
  const stem = finishIcon(
    tube(
      ICON,
      ICON,
      [
        [8, 8, 0.7],
        [10.6, 12, 0.8],
        [13.6, 14, 0.9],
      ],
      'g',
    ),
  );
  return stack(stem, leaf(-1, 1), leaf(1, 1), leaf(-1, -1), leaf(1, -1));
})();

// ---- Racha Gatuna: un gatito en llamas ------------------------------------------------------------
const catStreak = finishIcon(art`
  ................
  ..t..........t..
  ..xt...t....tx..
  ..xxt.txt..txx..
  ..xyxtxyxttxyx..
  ..xyyxyyyxxyyx..
  .txyyyyyyyyyyxt.
  .xyyyyyyyyyyyyx.
  .xyykwyyyykwyyx.
  .xyykkllllkkyyx.
  .xyylllPPlllyyx.
  .txyyllllllyyxt.
  ..xyyyllllyyyx..
  ..txxyyyyyyxxt..
  ....ttxxxxtt....
  ................
`);

// ---- Habilidades ---------------------------------------------------------------------------------

/** Hora Feliz: copa de cóctel rosa neón con una cereza y pie de oro. */
const happyHour = finishIcon(art`
  ................
  ...........h....
  ..........g.....
  ........ttr.....
  .wwwwwwwtrrwwwq.
  ..wpwpppprrpps..
  ...wppppppmms...
  ....wpppmmms....
  .....wpmmms.....
  ......wmPs......
  .......wq.......
  .......wq.......
  .......wq.......
  .....lyyyYY.....
  ....lyyyyYYU....
  ................
`);

/** Lluvia de Huevos: una nube con orejas (dormida) de la que caen huevitos. */
const eggRain = (() => {
  const cloud = finishIcon(art`
    ................
    ...w......w.....
    ...ww....wwq....
    ..wwwwwwwwwwqq..
    .wwwwwwwwwwwwqq.
    .wwKKwwwwKKwwqL.
    .wwwwwppwwwwqLL.
    ..LLLLLLLLLLLL..
    ................
  `);
  const egg = finishIcon(art`
    .......
    ..c.c..
    ..ccc..
    .wcccd.
    .ccccd.
    .ccddD.
    ..ddD..
    .......
  `);
  const fall = art`
    i
    i
  `;
  return compose(ICON, ICON, [
    { rows: egg, x: 1, y: 8 },
    { rows: recolor(egg, { w: 'w', c: 'i', d: 'T', D: 'X' }), x: 8, y: 8 },
    { rows: fall, x: 0, y: 9 },
    { rows: fall, x: 15, y: 9 },
    { rows: cloud, x: 0, y: 0 },
  ]);
})();

/** Todo al Rojo: ficha de casino roja, con canto y un gato grabado. */
const allOnRed = finishIcon(chipFace({ size: ICON, r: 6.6, body: 'r', notch: 'C' }));

export const UPGRADE_ICON_SPRITES: readonly SpriteDef[] = [
  iconSprite('upgrade_strong_paws', strongPaws),
  iconSprite('upgrade_express_bar', expressBar),
  iconSprite('upgrade_golden_milk', goldenMilk),
  iconSprite('upgrade_midas_touch', midasTouch),
  iconSprite('upgrade_extra_nest', extraNest),
  iconSprite('upgrade_crit_swipe', critSwipe),
  iconSprite('upgrade_four_leaf', fourLeaf),
  iconSprite('upgrade_cat_streak', catStreak),
  iconSprite('upgrade_robo_paw', roboPaw),
  iconSprite('upgrade_sweeping_paw', sweepingPaw),
];

export const ABILITY_ICON_SPRITES: readonly SpriteDef[] = [
  iconSprite('ability_happy_hour', happyHour),
  iconSprite('ability_egg_rain', eggRain),
  iconSprite('ability_all_on_red', allOnRed),
];

// ---- Llamita del combo (8×11, 4 frames) ---------------------------------------------------------
// Dos lenguas que suben y bajan alternadas (como orejas) sobre un cuerpo que titila.
const flameTips = [
  art`
    ..x..t..
    ..xt.xt.
    .txx.xx.
    .xxxxxxt
  `,
  art`
    .t...x..
    .xt..xt.
    .xxt.xx.
    .xxxxxxt
  `,
  art`
    .....t..
    ..t..x..
    .tx.txx.
    .xxxxxxt
  `,
  art`
    ..t.....
    ..x...t.
    .xx..tx.
    .xxxxxxt
  `,
];
const flameBodies = [
  art`
    txyxxyxt
    xxyyyyxx
    xyyllyyx
    xyllllyx
    xyllwlyx
    .xylllx.
    ..xyyx..
  `,
  art`
    xxyxxyxt
    txyyyyxx
    xyyyllyx
    xyylllyx
    xylwllyx
    .xllyyx.
    ..xyyx..
  `,
];

export const fxFlame = defineSprite({
  id: 'fx_flame',
  group: 'tienda',
  size: [8, 11],
  allowOrphans: true,
  animations: {
    default: {
      fps: 10,
      loop: true,
      frames: flameTips.map((tips, i) => [...tips, ...(flameBodies[i % 2] ?? [])]),
    },
  },
});

// ---- Patita Mecánica junto a Mamá (40×40) ------------------------------------------------------
// Una maquinita de latón con cabeza de gato y un brazo de acero que le da toquecitos a Mamá. La patita
// apunta a la derecha; el juego la pone a la izquierda del cojín. `tap` estira el brazo y vuelve.
const ROBO = { w: 40, h: 40 } as const;

/** La base: cabeza de gato déco sobre una banda de terciopelo y un zócalo escalonado. `e` = los ojos. */
const roboBase = art`
  ..l............Y..
  ..ly..........yY..
  ..lyyyyyyyyyyyyY..
  .lyyyyyyyyyyyyyYU.
  .lykkkyyyyyykkkYU.
  .lykekyyppyykekYU.
  .lyyyyyyKKyyyyyYU.
  .YYYYYYYYYYYYYYUU.
  ..RttttttrrrrrRv..
  ..RrrrrrrrrrrRRv..
  .lyyyyyyyyyyyyyYU.
  lyyyyyyyyyyyyyyYYU
  UUUUUUUUUUUUUUUUUU
`;

/** Tubo de acero con brillo arriba y panza en sombra. */
function steelTube(points: readonly [number, number][], radius: number): Rows {
  const body = stroke(ROBO.w, ROBO.h, points, radius, 's');
  const up = points.map(([x, y]): [number, number] => [x - 0.7, y - 0.9]);
  const down = points.map(([x, y]): [number, number] => [x + 0.8, y + 1]);
  const inside = (mask: Rows, ch: string) =>
    body.map((row, y) =>
      [...row].map((c, x) => (c === 's' && mask[y]?.[x] !== '#' ? ch : '.')).join(''),
    );
  let t = overlay(body, inside(stroke(ROBO.w, ROBO.h, up, radius, '#'), 'S'));
  t = overlay(t, inside(stroke(ROBO.w, ROBO.h, down, radius, '#'), 'q'));
  return t;
}

/** Brazo de la base (en 40×40) hasta el codo y después hacia la derecha `reach` px. */
function roboArm(reach: number, lift: number): Rows {
  const elbow: [number, number] = [11, 12 + lift];
  const hand: [number, number] = [23 + reach, 17 + lift];
  const disc = (r: number, ch: string) =>
    ellipse(ROBO.w, ROBO.h, elbow[0] + 0.5, elbow[1] + 0.5, r, r, ch);
  const ball = { cx: elbow[0] + 0.5, cy: elbow[1] + 0.5, rx: 3.8, ry: 3.8 };
  // Codo: una bisagra de oro con su perno.
  const hinge = overlay(volume(disc(3.5, 'y'), ball, MATERIAL.gold), disc(1.1, 'A'));
  return [
    finishIcon(steelTube([[10, 30], elbow], 2)),
    finishIcon(steelTube([elbow, hand], 1.9)),
    finishIcon(hinge),
  ].reduce((acc, part) => overlay(acc, part), blank(ROBO.w, ROBO.h));
}

/** Gira un dibujo 90° a la derecha (lo de arriba queda a la derecha). */
function rotateCW(rows: Rows): Rows {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  return Array.from({ length: w }, (_, y) =>
    Array.from({ length: h }, (_, x) => rows[h - 1 - x]?.[y] ?? '.').join(''),
  );
}

/** La patita de acero al final del brazo: la palma mira a Mamá (los dedos, a la derecha). */
const roboHand = finishIcon(rotateCW(pawIn({ C: 'w', c: 'q', d: 's', D: 'S' })));

/** Los ojos de la base son su lucecita: verdes (lista) o apagados. */
function roboFrame(reach: number, lift: number, light: boolean): Rows {
  const base = finishIcon(
    place(recolor(roboBase, { e: light ? 'H' : 'G' }), ROBO.w, ROBO.h, 1, ROBO.h - 13),
  );
  return compose(ROBO.w, ROBO.h, [
    { rows: roboArm(reach, lift), x: 0, y: 0 },
    { rows: base, x: 0, y: 0 },
    { rows: roboHand, x: 20 + reach, y: 9 + lift },
  ]);
}

export const roboPawMachine = defineSprite({
  id: 'robo_paw',
  group: 'tienda',
  size: [ROBO.w, ROBO.h],
  legend: OBJ,
  animations: {
    idle: {
      fps: 2,
      loop: true,
      frames: [hold(roboFrame(0, 0, true), 900), hold(roboFrame(0, 1, false), 500)],
    },
    tap: {
      fps: 20,
      loop: false,
      frames: [
        hold(roboFrame(-2, -1, true), 60),
        hold(roboFrame(4, 1, true), 80),
        hold(roboFrame(2, 0, true), 80),
      ],
    },
  },
});

export const SHOP_SPRITES: readonly SpriteDef[] = [
  ...UPGRADE_ICON_SPRITES,
  ...ABILITY_ICON_SPRITES,
  fxFlame,
  roboPawMachine,
];
