/**
 * Ovillo (Poco común): gato gris oscuro de ojos amarillos enredado en lana roja: hilos que le
 * cruzan la cabeza y el cuerpo, y el ovillo a sus pies.
 * "Iba a tejer una bufanda. Ahora ES la bufanda."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  outline,
  overlay,
  stroke,
  type Rows,
} from '../dsl.ts';
import {
  catBody,
  catHead,
  catPaw,
  catTail,
  eyeClosed,
  eyeColored,
  iconEyeColored,
  iconHead,
  withFace,
} from './parts.ts';

const FUR = { base: 'S', shade: 'b', deep: 'k', light: 's' };

const eyesOpen = eyeColored('y', 'Y');
const eyesBlink = eyeClosed('S');

/** Hilo de lana (1-2 px) por los puntos dados, rojo con brillo arriba. */
function yarn(points: readonly [number, number][]): Rows {
  return stroke(48, 48, points, 0.75, 't');
}

/** Hilos sobre la cabeza (coordenadas del dibujo completo). */
const HEAD_YARN: readonly [number, number][][] = [
  // Da la vuelta a la oreja izquierda y cruza la frente.
  [
    [9, 21],
    [10, 13],
    [13, 8],
    [20, 11],
    [29, 9],
    [38, 14],
  ],
];

/** Hilos que cruzan el cuerpo en X y bajan hasta el ovillo. */
const BODY_YARN: readonly [number, number][][] = [
  [
    [13, 31],
    [24, 38],
    [36, 44],
  ],
  [
    [35, 31],
    [22, 38],
    [14, 43],
  ],
  [
    [40, 30],
    [38, 34],
  ],
];

/** El ovillo (12×12): bola roja con vueltas de hilo marcadas. */
const ball = (() => {
  let b = ellipse(12, 12, 6, 6, 5.5, 5.5, 'r');
  b = overlay(
    b,
    art`
      ....tt....
      ..tt..t...
      .t...t....
      t...t...t.
      t..t...t..
      .tt...t...
      ..t..t..R.
      ...tt..RR.
    `,
    1,
    2,
  );
  b = overlay(b, art`RR`, 8, 9);
  return outline(b);
})();

function frame(eyes: Rows, headDy = 0, tailDx = 0): Rows {
  const paw = catPaw('S', 'b');
  let f = compose(48, 48, [
    { rows: catTail(FUR), x: 33 + tailDx, y: 31 },
    { rows: catBody(FUR, 's'), x: 11, y: 29 },
    ...BODY_YARN.map((points) => ({ rows: yarn(points), x: 0, y: 0 })),
    { rows: paw, x: 15, y: 40 },
    { rows: paw, x: 27, y: 40 },
    { rows: withFace(catHead(FUR), { eyes }), x: 6, y: 5 + headDy },
    ...HEAD_YARN.map((points) => ({ rows: yarn(points), x: 0, y: headDy })),
    { rows: ball, x: 0, y: 36 },
  ]);
  // Un hilo suelto que va del cuerpo al ovillo.
  f = overlay(
    f,
    yarn([
      [10, 38],
      [14, 43],
    ]),
    0,
    0,
  );
  return f;
}

export const ovillo = defineSprite({
  id: 'cat_ovillo',
  group: 'gatos',
  size: [48, 48],
  animations: {
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyesOpen), 800),
        hold(frame(eyesOpen, 1), 600),
        hold(frame(eyesOpen, 0, 1), 800),
        hold(frame(eyesBlink), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza gris con un hilo rojo cruzado ----------------------------
const iconRows = (() => {
  const h = outline(iconHead(FUR, iconEyeColored('y', 'Y')));
  const strand = stroke(
    24,
    24,
    [
      [2, 12],
      [6, 6],
      [12, 8],
      [22, 5],
    ],
    0.6,
    't',
  );
  const iconBall = outline(art`
    ......
    .rtr..
    .trtr.
    .rtRR.
    ..RR..
    ......
  `);
  return compose(24, 24, [
    { rows: h, x: 0, y: 1 },
    { rows: strand, x: 0, y: 1 },
    { rows: iconBall, x: 17, y: 17 },
  ]);
})();

export const ovilloIcon = defineSprite({
  id: 'cat_ovillo_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
