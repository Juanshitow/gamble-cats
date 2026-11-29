/**
 * Mamá gata (64×64): gata calicó (crema con manchas naranja y negra), moño de terciopelo y una
 * ficha dorada de medalla. Se arma por partes (cola, cuerpo, patitas, cabeza, moño) para poder
 * animar moviendo solo lo necesario: la cabeza baja 1 px al respirar, los ojos parpadean, etc.
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  outline,
  overlay,
  recolor,
  recolorMask,
  shade,
  symmetric,
  type Rows,
} from './dsl.ts';

// ---- Cabeza (48×38 con margen para el contorno) ------------------------------------------------
const HEAD_HALF = 24;

/** Dónde empieza el pelaje en cada fila (mitad izquierda). Filas 1–7 son solo oreja. */
// prettier-ignore
const headStarts = [
  null, null, null, null, null, null, null, null, 3, 3, 3, 2, 2, 2, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  2, 3, 4, 6, 9, null,
];

const leftEar = art`
  ........................
  .....c..................
  .....cc.................
  ....cccc................
  ....ccccc...............
  ....cccccc..............
  ...cccccccc.............
  ...ccccccccc............
`;

const innerEar = art`
  pp...
  ppp..
  pppp.
  ppppp
  .ppp.
`;

const headHalf = overlay(overlay(halfShape(HEAD_HALF, headStarts, 'c'), leftEar), innerEar, 5, 4);

// Mancha naranja sobre la oreja izquierda y la frente.
const orangePatch = art`
  ..................
  .....#............
  .....##...........
  ....####..........
  ....#####.........
  ....######........
  ...########.......
  ...#########......
  ...############...
  ...#############..
  ...#############..
  ..#############...
  ..############....
  ..##########......
  .#########........
  .#######..........
  .#####............
  .###..............
`;

// Mancha negra sobre la oreja derecha.
const blackPatch = art`
  ....................
  ..............#.....
  .............##.....
  ............####....
  ...........#####....
  ..........######....
  .........########...
  ........#########...
  .....############...
  ....##############..
  .....#############..
  .......############.
  .........##########.
  ...........########.
  .............######.
`;

// Rayitas atigradas en la mancha naranja.
const stripes = art`
  ..OOO...
  ........
  .OOOO...
  ........
  OOO.....
`;

const headBase = (() => {
  let h = symmetric(headHalf);
  h = recolorMask(h, orangePatch, 0, 0, { c: 'o' });
  h = recolorMask(h, blackPatch, 28, 0, { c: 'b' });
  h = overlay(h, stripes, 8, 9);
  // Sombra a la derecha y abajo (la luz viene de arriba a la izquierda), luz arriba.
  h = shade(h, { side: 'right', depth: 3, from: 'c', to: 'q' });
  h = shade(h, { side: 'right', depth: 1, from: 'q', to: 's' });
  h = shade(h, { side: 'bottom', depth: 2, from: 'c', to: 'q' });
  h = shade(h, { side: 'bottom', depth: 2, from: 'o', to: 'O' });
  h = shade(h, { side: 'top', depth: 1, from: 'o', to: 'x' });
  return h;
})();

// Ojos grandes (8×10) con brillo arriba-izquierda; el mismo parche para los dos (la luz no se espeja).
const EYE_L = { x: 9, y: 17 };
const EYE_R = { x: 31, y: 17 };

const eyeOpen = art`
  ..kkkk..
  .kkkkkk.
  kwwkkkkk
  kwwwkkkk
  kwwkkkkk
  kkkkkkkk
  kkkkkkkk
  kkk333kk
  .kk33wk.
  ..kkkk..
`;

// Parpadeo: ojo cerrado y relajado (︶).
const eyeBlink = art`
  cccccccc
  cccccccc
  cccccccc
  cccccccc
  cccccccc
  kcccccck
  .kkkkkk.
  cccccccc
  cccccccc
  cccccccc
`;

// Feliz con los ojos cerrados (^ ^), para el click.
const eyeHappy = art`
  cccccccc
  cccccccc
  cccccccc
  ccckkccc
  cckcckcc
  ckcccckc
  kcccccck
  cccccccc
  cccccccc
  cccccccc
`;

const nose = art`
  pppp
  .pp.
`;

const mouthSmile = art`
  k..kk..k
  .kk..kk.
`;

const mouthOpen = art`
  ...kk...
  ..kppk..
  ..kppk..
  ...kk...
`;

const blush = art`
  .pp.
  pppp
`;

type Eyes = 'open' | 'blink' | 'happy';
type Mouth = 'smile' | 'open';

function head(eyes: Eyes, mouth: Mouth): Rows {
  const eye = eyes === 'open' ? eyeOpen : eyes === 'blink' ? eyeBlink : eyeHappy;
  let h = headBase;
  h = overlay(h, eye, EYE_L.x, EYE_L.y);
  h = overlay(h, eye, EYE_R.x, EYE_R.y);
  h = overlay(h, nose, 22, 25);
  h = overlay(h, mouth === 'smile' ? mouthSmile : mouthOpen, 20, 27);
  h = overlay(h, blush, 5, 26);
  h = overlay(h, blush, 39, 26);
  return outline(h);
}

// ---- Cuerpo (44×34) ------------------------------------------------------------------------
// prettier-ignore
const bodyStarts = [
  8, 7, 7, 7, 6, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 4,
  6, null,
];

const hipPatch = art`
  ..####......
  .######.....
  #########...
  ##########..
  ##########..
  #########...
  ########....
  ########....
  #######.....
  ######......
  #####.......
  ###.........
`;

const shoulderPatch = art`
  ..####..
  .######.
  ########
  .#######
  ..#####.
  ....##..
`;

const body = (() => {
  let b = symmetric(halfShape(22, bodyStarts, 'c'));
  b = recolorMask(b, hipPatch, 1, 13, { c: 'o' });
  b = recolorMask(b, shoulderPatch, 30, 8, { c: 'b' });
  b = shade(b, { side: 'right', depth: 3, from: 'c', to: 'q' });
  b = shade(b, { side: 'right', depth: 1, from: 'q', to: 's' });
  b = shade(b, { side: 'bottom', depth: 2, from: 'c', to: 'q' });
  b = shade(b, { side: 'bottom', depth: 2, from: 'o', to: 'O' });
  return outline(b);
})();

// ---- Patitas delanteras (10×9) -----------------------------------------------------------------
const paw = (() => {
  let p = art`
    ..........
    ..cccccc..
    .cccccccc.
    .cccccccc.
    .cccccccc.
    .cckcckcc.
    .cckcckcc.
    ..cccccc..
    ..........
  `;
  p = shade(p, { side: 'right', depth: 1, from: 'c', to: 'q' });
  p = shade(p, { side: 'bottom', depth: 1, from: 'c', to: 'q' });
  return outline(p);
})();

// ---- Cola (16×24): naranja atigrada con la punta negra; va detrás del cuerpo -------------------
const tail = (() => {
  let t = art`
    ................
    ..........bb....
    .........bbbb...
    .........bbbb...
    .........oooo...
    .........ooooo..
    ..........OOOO..
    ..........ooooo.
    ..........ooooo.
    ..........OOOOO.
    ..........ooooo.
    ..........ooooo.
    ..........OOOOO.
    .........ooooo..
    .........ooooo..
    ........OOOOOO..
    .......oooooo...
    .....ooooooo....
    ooooOooooooo....
    oooOooooooo.....
    ooOoooooooo.....
    oooooooooo......
    ................
    ................
  `;
  t = shade(t, { side: 'right', depth: 1, from: 'o', to: 'O' });
  return outline(t);
})();

// ---- Moño de terciopelo y medalla-ficha ----------------------------------------------------
const bow = outline(art`
  ..............
  .tt........RR.
  .ttrr.tr.rrRR.
  .trrrRttRrrrR.
  .trrrRtrRrrrR.
  .trrrRrrRrrrR.
  .ttrr.RR.rrRR.
  .tt........RR.
  ..............
`);

const medal = art`
  ..kkkk..
  .klllyk.
  klyCCyYk
  klCyyCYk
  kyCyyCYk
  kyyCCYUk
  .kYYYUk.
  ..kkkk..
`;

// ---- Ensamblado --------------------------------------------------------------------------------
interface Pose {
  headDy?: number;
  eyes?: Eyes;
  mouth?: Mouth;
  tailDx?: number;
}

const HEAD_Y = 1;

function mom({ headDy = 0, eyes = 'open', mouth = 'smile', tailDx = 0 }: Pose): Rows {
  return compose(64, 64, [
    { rows: tail, x: 44 + tailDx, y: 40 },
    { rows: body, x: 10, y: 30 },
    { rows: paw, x: 21, y: 55 },
    { rows: paw, x: 33, y: 55 },
    { rows: head(eyes, mouth), x: 8, y: HEAD_Y + headDy },
    { rows: bow, x: 25, y: 35 + headDy },
    { rows: medal, x: 28, y: 43 },
  ]);
}

export const mamaCat = defineSprite({
  id: 'mom',
  group: 'mamá',
  size: [64, 64],
  animations: {
    // Respira (la cabeza baja 1 px), mueve la cola y parpadea una vez por ciclo (~3 s).
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(mom({}), 900),
        hold(mom({ headDy: 1 }), 700),
        hold(mom({ tailDx: 1 }), 900),
        hold(mom({ eyes: 'blink' }), 140),
      ],
    },
    // Click: se aplasta feliz (^ ^), rebota hacia arriba y vuelve.
    click: {
      fps: 20,
      loop: false,
      frames: [
        hold(mom({ headDy: 3, eyes: 'happy', mouth: 'open' }), 70),
        hold(mom({ headDy: -1, mouth: 'open' }), 60),
        hold(mom({}), 60),
      ],
    },
  },
});

// ---- Cojín de terciopelo donde se sienta Mamá (76×21) ----------------------------------------
// prettier-ignore
const cushionStarts = [
  null, 12, 7, 4, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2,
  3, 5, 8, 13, null,
];

const tassel = art`
  .yy.
  yUUy
  .yy.
  .yY.
  yyYY
  yyYY
  yYYU
  yYYU
  yYUU
  .UU.
`;

const cushionRows = (() => {
  let c = symmetric(halfShape(38, cushionStarts, 'r'));
  c = recolor(c, { r: 't' }, { x: 0, y: 0, w: 76, h: 7 });
  c = recolor(c, { r: 'y' }, { x: 0, y: 7, w: 76, h: 1 });
  c = shade(c, { side: 'right', depth: 4, from: 'r', to: 'R' });
  c = shade(c, { side: 'right', depth: 4, from: 't', to: 'r' });
  c = shade(c, { side: 'bottom', depth: 3, from: 'r', to: 'R' });
  c = shade(c, { side: 'top', depth: 1, from: 't', to: 'C' });
  c = overlay(c, tassel, 1, 8);
  c = overlay(c, recolor(tassel, { y: 'Y', Y: 'U' }), 71, 8);
  return outline(c);
})();

export const momCushion = defineSprite({
  id: 'mom_cushion',
  group: 'mamá',
  size: [76, 21],
  animations: { default: { fps: 1, loop: false, frames: [cushionRows] } },
});

export const MOM_SPRITES = [mamaCat, momCushion];
