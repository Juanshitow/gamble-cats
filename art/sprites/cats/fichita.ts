/**
 * Fichita (Poco común): gato atigrado naranja de ojos verdes que abraza una ficha de póker roja
 * más grande que su panza. "No la suelta. Es su ficha favorita."
 */
import {
  art,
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
  iconEyeColored,
  iconHead,
  withFace,
} from './parts.ts';

const FUR = { base: 'o', shade: 'O', deep: 'O', light: 'c' };

/** Hocico y barbilla crema. */
const muzzle = art`
  .....######.....
  ....########....
  ...##########...
  ..############..
  ...##########...
  .....######.....
`;

/** Rayas de atigrado: tres en la frente y dos en cada cachete. */
const STRIPES: readonly [number, number][] = [
  [13, 5],
  [13, 6],
  [17, 5],
  [17, 6],
  [17, 7],
  [18, 5],
  [18, 6],
  [18, 7],
  [22, 5],
  [22, 6],
  [2, 13],
  [3, 13],
  [2, 15],
  [3, 15],
  [32, 13],
  [33, 13],
  [32, 15],
  [33, 15],
];

function head(eyes: Rows): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, muzzle, 10, 17, { o: 'c', O: 'c' });
  for (const [x, y] of STRIPES) h = overlay(h, art`O`, x, y);
  return withFace(h, { eyes });
}

const eyesOpen = eyeColored('h', 'g');
const eyesBlink = eyeClosed('o');

// ---- La ficha (16×16): borde rojo con marcas blancas y centro con anillo dorado ---------------
function chipRows(glint: boolean): Rows {
  const size = 16;
  const c = (size - 1) / 2;
  let rows: Rows = Array.from({ length: size }, (_, y) => {
    let row = '';
    for (let x = 0; x < size; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);
      // Marcas blancas del borde: 6 alrededor.
      const notch = Math.abs(Math.sin(angle * 3)) < 0.28;
      if (d > 7.6) row += '.';
      else if (d > 5.4) row += notch ? 'w' : 'r';
      else if (d > 4.4) row += 'l';
      else row += 't';
    }
    return row;
  });
  // Sombra abajo a la derecha (la luz viene de arriba a la izquierda).
  rows = rows.map((row, y) =>
    [...row]
      .map((ch, x) => (x + y > 20 && ch === 'r' ? 'R' : x + y > 20 && ch === 'w' ? 'q' : ch))
      .join(''),
  );
  rows = overlay(rows, art`y`, 7, 7);
  rows = overlay(rows, art`yy`, 7, 8);
  if (glint) {
    rows = overlay(
      rows,
      art`
        .w.
        www
        .w.
      `,
      3,
      2,
    );
  }
  return outline(rows);
}

const chip = chipRows(false);
const chipGlint = chipRows(true);

function frame(eyes: Rows, headDy = 0, glint = false, tailDx = 0): Rows {
  const paw = catPaw('o', 'O');
  return compose(48, 48, [
    { rows: catTail(FUR), x: 33 + tailDx, y: 31 },
    { rows: catBody(FUR, 'c'), x: 11, y: 29 },
    { rows: glint ? chipGlint : chip, x: 16, y: 30 },
    // Las patitas abrazan la ficha por los costados.
    { rows: paw, x: 13, y: 36 },
    { rows: mirror(paw), x: 29, y: 36 },
    { rows: head(eyes), x: 6, y: 4 + headDy },
  ]);
}

export const fichita = defineSprite({
  id: 'cat_fichita',
  group: 'gatos',
  size: [48, 48],
  animations: {
    // La ficha brilla un instante entre respiro y respiro.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyesOpen), 800),
        hold(frame(eyesOpen, 1), 600),
        hold(frame(eyesOpen, 0, true, 1), 300),
        hold(frame(eyesOpen, 0, false, 1), 500),
        hold(frame(eyesBlink), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza atigrada con la ficha -----------------------------------
const iconRows = (() => {
  let h = iconHead(FUR, iconEyeColored('h', 'g'));
  h = overlay(h, art`O.OO.O`, 9, 7);
  h = overlay(h, art`..OO..`, 9, 8);
  const smallChip = outline(art`
    ........
    ..rwwr..
    .rrrrrr.
    .wrllrR.
    .wrltrR.
    .rrrrRR.
    ..RqqR..
    ........
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 1 },
    { rows: smallChip, x: 15, y: 15 },
  ]);
})();

export const fichitaIcon = defineSprite({
  id: 'cat_fichita_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
