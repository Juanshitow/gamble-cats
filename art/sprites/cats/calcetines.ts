/**
 * Calcetines (Común): gato negro de ojos ámbar con las cuatro patitas blancas, como calcetines.
 * "Nunca pierde un calcetín. Los tiene puestos."
 */
import { art, compose, defineSprite, hold, mirror, outline, recolor, type Rows } from '../dsl.ts';
import {
  catBody,
  catHead,
  catTail,
  eyeClosed,
  eyeColored,
  iconEyeColored,
  iconHead,
  withFace,
} from './parts.ts';

const FUR = { base: 'b', shade: 'b', deep: 'k', light: 'S' };

const eyesOpen = eyeColored('x', 'O');
const eyesBlink = eyeClosed('b');

/** Pata delantera con su calcetín blanco hasta arriba (dedos marcados). */
const frontLeg = outline(
  recolor(
    art`
      ......
      .####.
      .####.
      .####.
      .####.
      #####%
      .#k#%.
      ......
    `,
    { '#': 'w', '%': 'q' },
  ),
);

/** Pata trasera asomando al costado del cuerpo. */
const hindFoot = outline(
  recolor(
    art`
      ........
      ..####..
      .######%
      ..####%.
      ........
    `,
    { '#': 'w', '%': 'q' },
  ),
);

function frame(eyes: Rows, headDy = 0, tailDx = 0): Rows {
  return compose(48, 48, [
    { rows: catTail(FUR), x: 33 + tailDx, y: 31 },
    { rows: catBody(FUR), x: 11, y: 29 },
    { rows: hindFoot, x: 6, y: 41 },
    { rows: mirror(hindFoot), x: 34, y: 41 },
    { rows: frontLeg, x: 16, y: 38 },
    { rows: mirror(frontLeg), x: 26, y: 38 },
    { rows: withFace(catHead(FUR), { eyes }), x: 6, y: 5 + headDy },
  ]);
}

export const calcetines = defineSprite({
  id: 'cat_calcetines',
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

// ---- Ícono del Catdex (24×24): cabeza negra con una patita blanca saludando --------------------
const iconRows = (() => {
  const h = iconHead(FUR, iconEyeColored('x', 'O'));
  const paw = outline(art`
    ......
    .w.w..
    .wwww.
    .wwwq.
    .wwqq.
    ......
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 2 },
    { rows: paw, x: 17, y: 16 },
  ]);
})();

export const calcetinesIcon = defineSprite({
  id: 'cat_calcetines_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
