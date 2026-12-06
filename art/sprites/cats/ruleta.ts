/**
 * Gata Ruleta (Legendaria): gata blanca sentada en el centro de una ruleta que gira a su alrededor
 * (casillas rojas y negras, el 0 verde y la bolita blanca dando vueltas). Una oreja y un ojo rojos,
 * la otra oreja y el otro ojo negros. "Si la acaricias, gira."
 */
import {
  art,
  blank,
  compose,
  defineSprite,
  hold,
  mirror,
  outline,
  overlay,
  recolorMask,
  type Rows,
} from '../dsl.ts';
import {
  catBody,
  catHead,
  catPaw,
  catTail,
  eyeClosed,
  eyeColored,
  eyeDark,
  iconEyeColored,
  iconEyeDark,
  iconHead,
  EYES,
  nose,
  mouth,
  blush,
} from './parts.ts';

const FUR = { base: 'w', shade: 'q', deep: 's' };

// ---- La cara: ojo rojo y ojo negro; oreja roja y oreja negra -----------------------------------
/** Solo la oreja izquierda de `catHead` (la derecha es su espejo). */
const earMask = art`
  ..........
  ....#.....
  ....##....
  ...#####..
  ...#######
  ...###....
  ...#......
`;

function head(left: Rows, right: Rows): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, earMask, 0, 0, { w: 'r', q: 'R', s: 'R' });
  h = recolorMask(h, mirror(earMask), 26, 0, { w: 'b', q: 'k', s: 'k' });
  h = overlay(h, left, EYES.left.x, EYES.left.y);
  h = overlay(h, right, EYES.right.x, EYES.right.y);
  h = overlay(h, nose, 16, 18);
  h = overlay(h, mouth, 15, 20);
  h = overlay(h, blush, 5, 20);
  h = overlay(h, blush, 28, 20);
  return outline(h);
}

const eyeRed = eyeColored('t', 'r');

// ---- La ruleta: elipse en perspectiva con aro dorado, casillas y cono central -----------------
const WHEEL = { cx: 23.5, cy: 36.5, rx: 22.5, ry: 10 } as const;
const POCKETS = 16;
/** Bandas de la ruleta, de afuera hacia adentro (fracción del radio). */
const RIM = 0.86;
const POCKET_IN = 0.62;
const CONE = 0.56;

function ring(x: number, y: number): number {
  return Math.sqrt(((x - WHEEL.cx) / WHEEL.rx) ** 2 + ((y - WHEEL.cy) / WHEEL.ry) ** 2);
}

function angleOf(x: number, y: number): number {
  const a = Math.atan2((y - WHEEL.cy) / WHEEL.ry, (x - WHEEL.cx) / WHEEL.rx);
  return (a + Math.PI * 2) % (Math.PI * 2);
}

/** La ruleta girada `rot` radianes, con la bolita en el ángulo `ball`. */
function wheel(rot: number, ball: number): Rows {
  const rows: string[] = [];
  const seg = (Math.PI * 2) / POCKETS;
  for (let y = 0; y < 48; y++) {
    let row = '';
    for (let x = 0; x < 48; x++) {
      const d = ring(x, y);
      if (d > 1) {
        row += '.';
        continue;
      }
      if (d > RIM) {
        row += y < WHEEL.cy - 2 ? 'y' : y > WHEEL.cy + 3 ? 'U' : 'Y';
        continue;
      }
      if (d > POCKET_IN) {
        const i = Math.floor((((angleOf(x, y) + rot) % (Math.PI * 2)) / seg) % POCKETS);
        // Casilla 0 verde; el resto alterna rojo y negro.
        row += i === 0 ? 'g' : i % 2 ? 't' : 'k';
        continue;
      }
      row += d > CONE ? 'U' : y < WHEEL.cy ? 'O' : 'Y';
    }
    rows.push(row);
  }
  let w = outline(rows);
  // La bolita: sobre las casillas, en el ángulo `ball`.
  const r = (RIM + POCKET_IN) / 2;
  const bx = Math.round(WHEEL.cx + Math.cos(ball) * WHEEL.rx * r);
  const by = Math.round(WHEEL.cy + Math.sin(ball) * WHEEL.ry * r);
  w = overlay(w, art`w`, bx, by);
  return w;
}

/** Solo la mitad de adelante (va encima del cuerpo, que queda "adentro" de la ruleta). */
function front(w: Rows): Rows {
  return w.map((row, y) => (y >= 37 ? row : '.'.repeat(row.length)));
}

const FRAMES = 12;

function frame(t: number, eyes: [Rows, Rows] = [eyeRed, eyeDark], headDy = 0): Rows {
  // La rueda da media vuelta por ciclo (en el sentido del reloj) y la bolita una vuelta entera al revés.
  const rot = (t / FRAMES) * Math.PI;
  const ball = Math.PI * 2 - (t / FRAMES) * Math.PI * 2 + Math.PI / 2;
  const w = wheel(rot, ball);
  const paw = catPaw('w', 'q');
  return compose(48, 48, [
    { rows: w, x: 0, y: 0 },
    { rows: catTail(FUR, 'b'), x: 32, y: 24 },
    { rows: catBody(FUR), x: 11, y: 26 },
    { rows: head(eyes[0], eyes[1]), x: 6, y: 2 + headDy },
    { rows: front(w), x: 0, y: 0 },
    { rows: paw, x: 14, y: 34 },
    { rows: mirror(paw), x: 28, y: 34 },
  ]);
}

const blinkFrame = 9;

export const ruleta = defineSprite({
  id: 'cat_ruleta',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // La ruleta gira bajo ella, la bolita corre al revés y la gata se mece un poquito.
    idle: {
      fps: 8,
      loop: true,
      frames: Array.from({ length: FRAMES }, (_, t) =>
        hold(
          t === blinkFrame
            ? frame(t, [eyeClosed('w'), eyeClosed('w')])
            : frame(t, undefined, t % 6 < 3 ? 0 : 1),
          110,
        ),
      ),
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza con un ojo rojo y uno negro, sobre la ruleta -------------
const iconRows = (() => {
  let h = iconHead(FUR, blank(2, 3));
  h = overlay(h, iconEyeColored('t', 'r'), 6, 12);
  h = overlay(h, iconEyeDark, 16, 12);
  const iconEarMask = art`
    ..#...
    ..##..
    .####.
    .#####
  `;
  h = recolorMask(h, iconEarMask, 0, 3, { w: 'r', q: 'R', p: 'p' });
  h = recolorMask(h, mirror(iconEarMask), 18, 3, { w: 'b', q: 'k' });
  const mini = outline(art`
    ......................
    ...yyyyyyyyyyyyyyyy...
    .yytktgtktktktktktkyy.
    .UUUUUUUUUUUUUUUUUUUU.
    ......................
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 0 },
    { rows: mini, x: 1, y: 19 },
  ]);
})();

export const ruletaIcon = defineSprite({
  id: 'cat_ruleta_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
