/**
 * Jackpot (Legendario): gato de pelaje dorado sentado sobre una montaña de monedas, con collar rojo
 * y una medalla con el 7. A su alrededor no paran de caer monedas que giran.
 * "Donde pisa, suena una campanita."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  mirror,
  outline,
  overlay,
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

const FUR = { base: 'y', shade: 'Y', deep: 'U', light: 'l' };

function head(eyes: Rows): Rows {
  return withFace(catHead(FUR), { eyes });
}

/** Collar de terciopelo con la medalla del 7. */
const collar = outline(art`
  ......................
  .tttttttttttttttttttt.
  .rrrrrrrrwwwwrrrrrrRR.
  .........wttq.........
  .........w.tq.........
  ..........tq..........
  ......................
`);

// ---- Monedas: de frente (cara) o de canto mientras giran ---------------------------------------
const coinFace = outline(art`
  ......
  ..yy..
  .ylyY.
  .yyYY.
  ..YY..
  ......
`);
const coinEdge = outline(art`
  ....
  .y..
  .l..
  .Y..
  .U..
  ....
`);
const coinTilt = outline(art`
  .....
  .yy..
  .lyY.
  .yYY.
  ..Y..
  .....
`);
const COIN_SPIN = [coinFace, coinTilt, coinEdge, coinTilt];

/** Carriles por donde caen las monedas: x y fase inicial. Caen 5 px por fotograma. */
const LANES: readonly [number, number][] = [
  [0, 0],
  [6, 22],
  [37, 11],
  [42, 31],
];
const FALL = { speed: 5, loop: 40 } as const;

// ---- La montaña de monedas: monedas apiladas en ladrillo, recortadas con forma de montaña --------
const PILE = { w: 48, h: 14 } as const;
const pileCoin = art`
  .yyyy.
  yllyyY
  .YYYY.
`;

const pile = (() => {
  let field: Rows = Array.from({ length: PILE.h }, () => 'U'.repeat(PILE.w));
  for (let y = 0; y < PILE.h; y += 3) {
    const offset = (y / 3) % 2 ? -3 : 0;
    for (let x = offset; x < PILE.w; x += 6) field = overlay(field, pileCoin, x, y);
  }
  const shape = ellipse(PILE.w, PILE.h, 23.5, 13, 23, 10, '#');
  const p = field.map((row, y) =>
    [...row].map((ch, x) => (shape[y]?.[x] === '#' ? ch : '.')).join(''),
  );
  return outline(p);
})();

const sparkle = art`
  .l.
  lwl
  .l.
`;

function frame(t: number, eyes: Rows, headDy = 0): Rows {
  const paw = catPaw('y', 'Y');
  let f = compose(48, 48, [
    { rows: catTail(FUR, 'l'), x: 33, y: 26 },
    { rows: catBody(FUR, 'l'), x: 11, y: 26 },
    { rows: head(eyes), x: 6, y: 3 + headDy },
    { rows: collar, x: 13, y: 25 + headDy },
    { rows: pile, x: 0, y: 34 },
    { rows: paw, x: 14, y: 33 },
    { rows: mirror(paw), x: 28, y: 33 },
  ]);
  // Monedas cayendo (desaparecen al llegar a la montaña).
  for (const [x, phase] of LANES) {
    const y = ((phase + t * FALL.speed) % FALL.loop) - 6;
    if (y > 30) continue;
    const coin = COIN_SPIN[(t + phase) % COIN_SPIN.length] ?? coinFace;
    f = overlay(f, coin, x, y);
  }
  if (t % 4 === 1) f = overlay(f, sparkle, 30, 1);
  if (t % 4 === 3) f = overlay(f, sparkle, 13, 0);
  return f;
}

const eyesOpen = eyeColored('h', 'g');
const FRAMES = 8;

export const jackpot = defineSprite({
  id: 'cat_jackpot',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // Llueven monedas sin parar; el gato se mece contento y parpadea.
    idle: {
      fps: 8,
      loop: true,
      frames: Array.from({ length: FRAMES }, (_, t) =>
        hold(frame(t, t === 6 ? eyeClosed('y') : eyesOpen, t % 4 < 2 ? 0 : 1), 120),
      ),
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza dorada con monedas ---------------------------------------
const iconRows = (() => {
  const h = iconHead(FUR, iconEyeColored('h', 'g'));
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 2 },
    { rows: coinFace, x: 9, y: 0 },
  ]);
})();

export const jackpotIcon = defineSprite({
  id: 'cat_jackpot_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
