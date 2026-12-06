/**
 * Fénix Gatuno (Mítico): gato de fuego con alas de llamas que lo envuelven y aletean, una cresta de fuego en la
 * cabeza y chispas que suben. Las puntas de las llamas titilan en cada fotograma.
 * "Renace cada vez que tú renaces."
 */
import { art, compose, defineSprite, hold, mirror, outline, overlay, type Rows } from '../dsl.ts';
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

const FUR = { base: 'x', shade: 't', deep: 'r', light: 'y' };

// ---- Ala izquierda (la derecha es su espejo): plumas de fuego, de la punta roja al centro claro --
const wingRows = art`
  ..t...........
  .tx...t.......
  .txt.txt......
  txyx.txyt.....
  txyxttxyxt....
  txyyxxxyyxt...
  .txyyxyyyyxt..
  .txylyyylyxt..
  ttxylllllyxt..
  txyyllllllyx..
  txyllllllyxt..
  .txyllllyyx...
  ttxyllllyxt...
  txyylllyyxt...
  txyllllyxt....
  .txyllyyxt....
  ttxyllyxt.....
  txyyllyxt.....
  txyllyyxt.....
  .txylyyxxt....
  ttxyyyyxxt....
  txyyyyyxxt....
  .txyyyyxxxt...
  ..txyyyxxxxt..
  ...txxxxxxxxt.
  ....ttxxxxxxxt
  ......ttttxxxt
  ..........tttt
`;

/** Titileo: en cada columna, la llama de arriba crece o se achica un píxel según `phase`. */
function flicker(rows: Rows, phase: number): Rows {
  const out = rows.map((r) => [...r]);
  const width = rows[0]?.length ?? 0;
  for (let x = 0; x < width; x++) {
    const top = rows.findIndex((r) => r[x] !== '.');
    if (top < 0) continue;
    const grow = (x + phase) % 3 === 0;
    const shrink = (x + phase) % 3 === 1;
    const row = out[top];
    const above = out[top - 1];
    if (grow && above) above[x] = 't';
    else if (shrink && row && out[top + 1]?.[x] !== '.') row[x] = '.';
  }
  return out.map((r) => r.join(''));
}

function wing(phase: number): Rows {
  const rows = flicker(wingRows, phase).map((r) => `.${r}.`);
  return outline(['.'.repeat(16), ...rows, '.'.repeat(16)]);
}

/** Cresta de fuego sobre la cabeza. */
function crest(phase: number): Rows {
  const rows = art`
    ...........
    ....t......
    ...tx...t..
    ..txy..tx..
    ..txyxxyt..
    ...xyllyx..
    ...........
  `;
  return outline(flicker(rows, phase));
}

function head(eyes: Rows): Rows {
  return withFace(catHead(FUR), { eyes });
}

/** Chispas que suben: x, fase. */
const EMBERS: readonly [number, number][] = [
  [3, 0],
  [10, 14],
  [38, 6],
  [44, 20],
  [24, 10],
];
const RISE = { speed: 4, loop: 32 } as const;

function frame(t: number, eyes: Rows): Rows {
  const flap = t % 4 < 2 ? 0 : 2;
  const bob = t % 4 < 2 ? 0 : 1;
  const paw = catPaw('x', 't');
  let f = compose(48, 48, [
    { rows: wing(t), x: 0, y: 2 + flap },
    { rows: mirror(wing(t + 1)), x: 32, y: 2 + flap },
    { rows: catTail(FUR, 'y'), x: 33, y: 31 },
    { rows: catBody(FUR, 'y'), x: 11, y: 30 },
    { rows: paw, x: 16, y: 41 },
    { rows: mirror(paw), x: 27, y: 41 },
    { rows: head(eyes), x: 6, y: 7 + bob },
    { rows: crest(t), x: 18, y: 5 + bob },
  ]);
  for (const [x, phase] of EMBERS) {
    const y = 44 - ((phase + t * RISE.speed) % RISE.loop);
    f = overlay(f, [t % 2 ? 'l' : 'y'], x, y);
  }
  return f;
}

const eyesOpen = eyeColored('l', 'y');
const FRAMES = 8;

export const fenix = defineSprite({
  id: 'cat_fenix',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // Aletea despacio, las llamas titilan y suben chispas.
    idle: {
      fps: 8,
      loop: true,
      frames: Array.from({ length: FRAMES }, (_, t) =>
        hold(frame(t, t === 5 ? eyeClosed('x') : eyesOpen), 120),
      ),
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza de fuego con cresta -------------------------------------
const iconRows = (() => {
  const h = iconHead(FUR, iconEyeColored('l', 'y'));
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 3 },
    { rows: crest(0), x: 7, y: 2 },
  ]);
})();

export const fenixIcon = defineSprite({
  id: 'cat_fenix_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
