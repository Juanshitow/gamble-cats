/**
 * Tienda (Hito 5, docs/GDD.md §5 y §5.1): los íconos de 16×16 de cada mejora y habilidad, la
 * llamita del medidor de combo y la Patita Mecánica que se sienta junto a Mamá.
 *
 * Convención de nombres: `upgrade_<id>` y `ability_<id>` (los ids de src/data/upgrades.ts y
 * src/data/abilities.ts). Se dibuja solo el relleno, con 1 px libre en cada borde: `outline` pone
 * el contorno de tinta.
 */
import {
  art,
  blank,
  compose,
  defineSprite,
  ellipse,
  hold,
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

function iconSprite(id: string, rows: Rows, legend?: SpriteDef['legend']): SpriteDef {
  return defineSprite({
    id,
    group: 'tienda',
    size: [ICON, ICON],
    ...(legend ? { legend } : {}),
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });
}

/** Une varias formas del mismo lienzo (las de después tapan a las de antes). */
function union(...shapes: Rows[]): Rows {
  return shapes.reduce((acc, s) => overlay(acc, s), blank(ICON, ICON));
}

// ---- Patita (base de tres íconos) -------------------------------------------------------------
// Vista desde abajo: cuatro dedos y la almohadilla grande con "frijolitos". Entre las partes queda
// 1 px libre, que `outline` vuelve tinta: así los dedos se leen separados a 16×16.
// c = pelaje, q = su sombra, p = almohadilla.
export const PAW = art`
  ................
  ....ccc..ccc....
  ....cpq..cpq....
  ....cpq..cpq....
  ....cqq..cqq....
  .ccc........ccc.
  .cpq........cpq.
  .cpq..cccc..cpq.
  .cqq.cccccq.cqq.
  ....ccppppcq....
  ....cppppppq....
  ....cppppppq....
  ....cpppppqq....
  .....cqqqqq.....
  ................
  ................
`;

/** Patitas Fuertes: patita crema con almohadillas rosas. */
const strongPaws = outline(PAW);

/** Toque de Midas: la patita en oro, con un destello. */
const midasTouch = outline(
  overlay(
    recolor(PAW, { c: 'y', q: 'Y', p: 'l' }),
    art`
      .w.
      www
      .w.
    `,
    12,
    0,
  ),
);

/**
 * Patita Barredora: la patita pasando a toda velocidad (rayas de viento a la izquierda) y un
 * cascarón que salta a la derecha: abre los huevos con solo pasar.
 */
const sweepingPaw = overlay(
  overlay(
    outline(recolor(PAW, { c: 'n', q: 'v' })),
    art`
      ww
      ...
      sww
      ...
      ww
    `,
    0,
    10,
  ),
  art`
    .w.
    w.w
  `,
  13,
  10,
);

/** Patita Mecánica: patita de metal con almohadillas de luz dorada y un remache. */
const roboPaw = outline(overlay(recolor(PAW, { c: 's', q: 'S', p: 'y' }), art`w`, 2, 6));

// ---- Barra Exprés: barrita de progreso con un rayo ----------------------------------------------
const expressBar = outline(
  overlay(
    art`
      ................
      ................
      ................
      ................
      ................
      .UUUUUUUUUUUUUU.
      .UppppppmmmmmmU.
      .UppppppmmmmmmU.
      .UttttttmmmmmmU.
      .UUUUUUUUUUUUUU.
      ................
      ................
      ................
      ................
      ................
      ................
    `,
    art`
      .....ly
      ....lyY
      ...lyY.
      ..lyY..
      .lyyyyy
      ...lyY.
      ..lyY..
      .lyY...
      .yY....
      .Y.....
    `,
    6,
    1,
  ),
);

// ---- Leche de Oro: botella de leche con tapa y etiqueta dorada ---------------------------------
const goldenMilk = outline(art`
  ................
  ......yyyy......
  ......YYYY......
  ......wCCq......
  ......wCCq......
  .....wCCCCq.....
  ....wwCCCCCq....
  ....wCCCCCCq....
  ....yyyyyyyY....
  ....yllyyyYY....
  ....yyyyyyYY....
  ....YYYYYYYU....
  ....wCCCCCCq....
  ....wCCCCCCq....
  ....CCCCCCqq....
  ................
`);

// ---- Nido Extra: nido de paja con dos huevos ---------------------------------------------------
const extraNest = (() => {
  const egg = (cx: number, cy: number) => {
    let e = ellipse(ICON, ICON, cx, cy, 2.7, 3.4, 'C');
    e = shade(e, { side: 'right', depth: 1, from: 'C', to: 'q' });
    e = overlay(e, art`w`, Math.floor(cx) - 1, Math.floor(cy) - 2);
    return outline(e);
  };
  let nest = polygon(
    ICON,
    ICON,
    [
      [1, 9],
      [15, 9],
      [13, 14.5],
      [3, 14.5],
    ],
    'o',
  );
  nest = overlay(
    nest,
    art`
      .OoOoOoOoOoOoO.
      ..oOoOoOoOoOo..
      ..OoOoOoOoOoO..
      ...oOoOoOoOo...
      ....OOOOOOO....
    `,
    0,
    10,
  );
  nest = recolor(nest, { o: 'y', O: 'Y' }, { x: 0, y: 9, w: ICON, h: 1 });
  nest = shade(nest, { side: 'right', depth: 1, from: 'o', to: 'O' });
  return compose(ICON, ICON, [
    { rows: egg(10.4, 5.4), x: 0, y: 0 },
    { rows: egg(5.6, 6.4), x: 0, y: 0 },
    { rows: outline(nest), x: 0, y: 0 },
  ]);
})();

// ---- Zarpazo Crítico: tres arañazos -------------------------------------------------------------
const critSwipe = (() => {
  const claws = [0, 1, 2].map((i) =>
    stroke(
      ICON,
      ICON,
      [
        [5.5 + i * 3.4, 1.8],
        [2.5 + i * 3.4, 13.8],
      ],
      0.9,
      'w',
    ),
  );
  let c = union(...claws);
  c = shade(c, { side: 'bottom', depth: 3, from: 'w', to: 't' });
  return outline(c);
})();

// ---- Trébol de 4 Hojas ---------------------------------------------------------------------------
const fourLeaf = (() => {
  const leaf = (cx: number, cy: number) => {
    let l = ellipse(ICON, ICON, cx, cy, 3.3, 3.3, 'h');
    l = shade(l, { side: 'right', depth: 1, from: 'h', to: 'g' });
    l = shade(l, { side: 'bottom', depth: 1, from: 'h', to: 'g' });
    l = shade(l, { side: 'top', depth: 1, from: 'h', to: 'n' });
    return outline(l);
  };
  const stem = outline(
    stroke(
      ICON,
      ICON,
      [
        [9, 9],
        [11, 12],
        [13.5, 14],
      ],
      0.75,
      'g',
    ),
  );
  return compose(ICON, ICON, [
    { rows: stem, x: 0, y: 0 },
    { rows: leaf(4.6, 10.4), x: 0, y: 0 },
    { rows: leaf(10.4, 10.4), x: 0, y: 0 },
    { rows: leaf(4.6, 4.6), x: 0, y: 0 },
    { rows: leaf(10.4, 4.6), x: 0, y: 0 },
    { rows: art`n`, x: 7, y: 7 },
  ]);
})();

// ---- Racha Gatuna: llama con orejitas de gato ---------------------------------------------------
const flameCat = art`
  ................
  ..x.........x...
  ..xx.......xx...
  ..xxx.....xxx...
  ..xxxxxxxxxxx...
  ..xxyyxxxyyxx...
  .xxxyyyxyyyxxx..
  .xxyyyyyyyyyxx..
  .xxyyyllyyyyxx..
  .xxyyllllyyyxx..
  .xxyylllllyyxx..
  .xxyyllllllyxx..
  ..xxyllllllyx...
  ..xxyyllllyyx...
  ...xxyyyyyyx....
  ................
`;
const catStreak = outline(
  overlay(
    flameCat,
    art`
      k.k
    `,
    6,
    9,
  ),
);

// ---- Habilidades ---------------------------------------------------------------------------------

/** Hora Feliz: copa de cóctel rosa con una cereza. */
const happyHour = outline(art`
  ................
  ...........rr...
  ..........rtr...
  .wwwwwwwwwwrr...
  .CppppppppppC...
  ..CpwpppppppC...
  ...CpwppppC.....
  ....CpppppC.....
  .....CppC.......
  ......Cq........
  ......Cq........
  ......Cq........
  ......Cq........
  ....CCCCqq......
  ...CCCCCqqq.....
  ................
`);

/** Lluvia de Huevos: nube con dos huevitos cayendo (y sus rayitas de velocidad). */
const eggRain = (() => {
  let cloud = union(
    ellipse(ICON, ICON, 5, 4.6, 3.6, 3.2, 'w'),
    ellipse(ICON, ICON, 9.5, 3.6, 4, 3, 'w'),
    ellipse(ICON, ICON, 12, 5.4, 2.8, 2.4, 'w'),
    ellipse(ICON, ICON, 8, 6.2, 6.5, 1.6, 'w'),
  );
  cloud = shade(cloud, { side: 'bottom', depth: 2, from: 'w', to: 'q' });
  const egg = outline(art`
    ......
    ..CC..
    .CwCC.
    .CCCq.
    .CCqq.
    ..qq..
    ......
  `);
  const fall = art`
    q
    .
    q
  `;
  return compose(ICON, ICON, [
    { rows: fall, x: 3, y: 8 },
    { rows: fall, x: 11, y: 7 },
    { rows: egg, x: 1, y: 9 },
    { rows: egg, x: 8, y: 8 },
    { rows: outline(cloud), x: 0, y: 0 },
  ]);
})();

/** Todo al Rojo: ficha de casino roja con muescas blancas. */
const allOnRed = (() => {
  let c = ellipse(ICON, ICON, 8, 8, 6.6, 6.6, 'r');
  c = overlay(
    c,
    art`
      .....www.....
      .............
      .............
      .............
      .............
      w...........w
      w...........w
      w...........w
      .............
      .............
      .............
      .............
      .....www.....
    `,
    2,
    2,
  );
  c = overlay(c, ellipse(ICON, ICON, 8, 8, 3.6, 3.6, 't'));
  c = overlay(c, ellipse(ICON, ICON, 8, 8, 2.2, 2.2, 'r'));
  c = overlay(
    c,
    art`
      .y.
      yly
      .y.
    `,
    7,
    7,
  );
  c = shade(c, { side: 'right', depth: 1, from: 'r', to: 'R' });
  c = shade(c, { side: 'bottom', depth: 1, from: 'r', to: 'R' });
  return outline(c);
})();

export const UPGRADE_ICON_SPRITES: readonly SpriteDef[] = [
  iconSprite('upgrade_strong_paws', strongPaws),
  iconSprite('upgrade_express_bar', expressBar, { m: 'rare_mythic' }),
  iconSprite('upgrade_golden_milk', goldenMilk),
  iconSprite('upgrade_midas_touch', midasTouch),
  iconSprite('upgrade_extra_nest', extraNest),
  iconSprite('upgrade_crit_swipe', critSwipe),
  iconSprite('upgrade_four_leaf', fourLeaf, { n: 'pastel_mint' }),
  iconSprite('upgrade_cat_streak', catStreak),
  iconSprite('upgrade_robo_paw', roboPaw),
  iconSprite('upgrade_sweeping_paw', sweepingPaw, { n: 'pastel_blue', v: 'rare_special' }),
];

export const ABILITY_ICON_SPRITES: readonly SpriteDef[] = [
  iconSprite('ability_happy_hour', happyHour),
  iconSprite('ability_egg_rain', eggRain),
  iconSprite('ability_all_on_red', allOnRed),
];

// ---- Llamita del combo (8×11, 4 frames) ---------------------------------------------------------
const flameFrames = [
  art`
    ...x....
    ...xx...
    ..xxx...
    ..xyxx..
    .xxyyx..
    .xyyyxx.
    .xyllyx.
    .xylllx.
    .xyllyx.
    ..xyyx..
    ...xx...
  `,
  art`
    ....x...
    ...xx...
    ...xxx..
    ..xxyx..
    ..xyyxx.
    .xxyyyx.
    .xyllyx.
    .xylllx.
    .xyllyx.
    ..xyyx..
    ...xx...
  `,
  art`
    ........
    ...x....
    ..xxx...
    ..xyxx..
    .xxyyx..
    .xyyyxx.
    .xylyyx.
    .xylllx.
    .xyllyx.
    ..xyyx..
    ...xx...
  `,
  art`
    ....x...
    ....xx..
    ...xxx..
    ..xxyx..
    ..xyyxx.
    .xyyyyx.
    .xyllyx.
    .xylllx.
    .xyllyx.
    ..xyyx..
    ...xx...
  `,
];

export const fxFlame = defineSprite({
  id: 'fx_flame',
  group: 'tienda',
  size: [8, 11],
  allowOrphans: true,
  animations: { default: { fps: 10, loop: true, frames: flameFrames } },
});

// ---- Patita Mecánica junto a Mamá (40×40) ------------------------------------------------------
// Un brazo de metal sobre un pedestal dorado que le da toquecitos a Mamá. La patita apunta a la
// derecha; el juego la pone a la izquierda del cojín. `tap` estira el brazo y vuelve.
const ROBO = { w: 40, h: 40 } as const;

const pedestal = (() => {
  let p = polygon(
    18,
    12,
    [
      [2, 3],
      [16, 3],
      [17.5, 12],
      [0.5, 12],
    ],
    'y',
  );
  p = overlay(p, ellipse(18, 12, 9, 3.2, 5.5, 2.4, 'Y'));
  p = recolor(p, { y: 'l' }, { x: 0, y: 5, w: 18, h: 1 });
  p = shade(p, { side: 'right', depth: 3, from: 'y', to: 'Y' });
  p = shade(p, { side: 'bottom', depth: 2, from: 'y', to: 'U' });
  return p;
})();

/** Brazo del pedestal (en 40×40) hasta el codo y después hacia la derecha `reach` px. */
function roboArm(reach: number, lift: number): Rows {
  const elbow: [number, number] = [11, 12 + lift];
  const hand: [number, number] = [24 + reach, 18 + lift];
  let a = stroke(ROBO.w, ROBO.h, [[9, 31], elbow], 1.8, 's');
  a = overlay(a, stroke(ROBO.w, ROBO.h, [elbow, hand], 1.6, 's'));
  a = shade(a, { side: 'bottom', depth: 1, from: 's', to: 'S' });
  // Codo: una bisagra dorada.
  a = overlay(a, ellipse(ROBO.w, ROBO.h, elbow[0], elbow[1], 2.6, 2.6, 'y'));
  a = overlay(a, ellipse(ROBO.w, ROBO.h, elbow[0], elbow[1], 1, 1, 'U'));
  return a;
}

/** Gira un dibujo 90° a la derecha (lo de arriba queda a la derecha). */
function rotateCW(rows: Rows): Rows {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  return Array.from({ length: w }, (_, y) =>
    Array.from({ length: h }, (_, x) => rows[h - 1 - x]?.[y] ?? '.').join(''),
  );
}

/** La patita de metal al final del brazo: la palma mira a Mamá (los dedos, a la derecha). */
const roboHand = recolor(rotateCW(PAW), { c: 's', q: 'S' });

/** Lucecita del pedestal: verde (lista) o apagada. */
function roboFrame(reach: number, lift: number, light: boolean): Rows {
  let r = compose(ROBO.w, ROBO.h, [
    { rows: roboArm(reach, lift), x: 0, y: 0 },
    { rows: pedestal, x: 0, y: ROBO.h - 13 },
    { rows: outline(roboHand), x: 20 + reach, y: 9 + lift },
  ]);
  r = overlay(r, art(light ? 'v' : 'S'), 8, ROBO.h - 6);
  return outline(r);
}

export const roboPawMachine = defineSprite({
  id: 'robo_paw',
  group: 'tienda',
  size: [ROBO.w, ROBO.h],
  legend: { v: 'rare_uncommon' },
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
        hold(roboFrame(5, 1, true), 80),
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
