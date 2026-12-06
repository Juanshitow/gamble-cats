/**
 * As de Gatos (Épico): un gato atigrado naranja retratado dentro de una carta de póker (un as de
 * corazones, con su marco de fieltro y oro) y, detrás, asoman los otros tres ases.
 * "Siempre gana la mano. Tiene cuatro."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  flipV,
  hold,
  mirror,
  outline,
  overlay,
  recolor,
  shade,
  type Rows,
} from '../dsl.ts';
import { iconEyeColored, iconHead } from './parts.ts';

const FUR = { base: 'o', shade: 'O', deep: 'O', light: 'c' };

const CARD = { w: 34, h: 46 } as const;
const WINDOW = { x: 4, y: 8, w: 26, h: 30 } as const;

/** Rectángulo de esquinas redondeadas (radio 2), relleno con `ch`. */
function roundRect(w: number, h: number, ch: string): Rows {
  return Array.from({ length: h }, (_, y) => {
    const cut = y === 0 || y === h - 1 ? 2 : y === 1 || y === h - 2 ? 1 : 0;
    return '.'.repeat(cut) + ch.repeat(w - 2 * cut) + '.'.repeat(cut);
  });
}

/** Letra "A" (3×5) y los cuatro palos (3×3). */
const LETTER_A = art`
  .#.
  #.#
  ###
  #.#
  #.#
`;
const SUITS = {
  heart: art`
    #.#
    ###
    .#.
  `,
  spade: art`
    .#.
    ###
    #.#
  `,
  diamond: art`
    .#.
    ###
    .#.
  `,
  club: art`
    .#.
    ###
    .#.
  `,
} as const;

function cornerMark(suit: keyof typeof SUITS, ch: string): Rows {
  return [...recolor(LETTER_A, { '#': ch }), '...', ...recolor(SUITS[suit], { '#': ch })];
}

/** El retrato: cabeza de gato con su cuerpito, sobre fieltro verde. */
function portrait(eyes: Rows, dy: number): Rows {
  let p: Rows = Array.from({ length: WINDOW.h }, () => 'g'.repeat(WINDOW.w));
  p = shade(p, { side: 'top', depth: 2, from: 'g', to: 'G' });
  p = shade(p, { side: 'left', depth: 1, from: 'g', to: 'G' });
  // Cuerpito abajo (se corta en el borde del marco).
  let body = ellipse(WINDOW.w, WINDOW.h + 6, 13, 30, 9, 7, 'o');
  body = overlay(body, ellipse(WINDOW.w, WINDOW.h + 6, 13, 31, 4.5, 5, 'c'));
  body = shade(body, { side: 'right', depth: 1, from: 'o', to: 'O' });
  p = overlay(p, outline(body).slice(0, WINDOW.h));
  // Cabeza (la del ícono: chibi de 24 de ancho), con rayas.
  let h = iconHead(FUR, eyes);
  h = overlay(h, art`O.OO.O`, 9, 7);
  p = overlay(p, outline(h), 1, 4 + dy);
  return p;
}

function card(eyes: Rows, dy: number): Rows {
  let c = roundRect(CARD.w, CARD.h, 'w');
  c = shade(c, { side: 'right', depth: 1, from: 'w', to: 'q' });
  c = shade(c, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  // Marco dorado alrededor del retrato.
  const frameRows = roundRect(WINDOW.w + 2, WINDOW.h + 2, 'y');
  c = overlay(
    c,
    shade(frameRows, { side: 'right', depth: 1, from: 'y', to: 'Y' }),
    WINDOW.x - 1,
    WINDOW.y - 1,
  );
  c = overlay(c, portrait(eyes, dy), WINDOW.x, WINDOW.y);
  // "A♥" arriba a la izquierda y, dado vuelta, abajo a la derecha.
  const mark = cornerMark('heart', 't');
  c = overlay(c, mark, 1, 1);
  c = overlay(c, flipV(mirror(mark)), CARD.w - 4, CARD.h - 10);
  return outline(c);
}

/** Los otros tres ases, asomando detrás (solo se ve su borde). */
function backCard(suit: keyof typeof SUITS, ch: string): Rows {
  let c = roundRect(CARD.w, CARD.h, 'w');
  c = shade(c, { side: 'right', depth: 1, from: 'w', to: 'q' });
  c = overlay(c, cornerMark(suit, ch), 1, 1);
  c = overlay(c, flipV(mirror(cornerMark(suit, ch))), CARD.w - 4, CARD.h - 10);
  return outline(c);
}

const eyesOpen = iconEyeColored('h', 'g');
const eyesBlink = art`
  ..
  kk
  ..
`;

const shine = art`
  ..w
  .w.
  w..
`;

function frame(eyes: Rows, dy = 0, shineAt: number | null = null): Rows {
  let f = compose(48, 48, [
    { rows: backCard('spade', 'b'), x: 1, y: 2 },
    { rows: backCard('club', 'b'), x: 13, y: 0 },
    { rows: backCard('diamond', 't'), x: 9, y: 1 },
    { rows: card(eyes, dy), x: 7, y: 2 },
  ]);
  if (shineAt !== null) f = overlay(f, shine, shineAt, 4);
  return f;
}

export const asDeGatos = defineSprite({
  id: 'cat_as_de_gatos',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // El gato respira dentro de la carta y un brillo cruza la carta.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyesOpen), 800),
        hold(frame(eyesOpen, 1), 600),
        hold(frame(eyesOpen, 0, 9), 120),
        hold(frame(eyesOpen, 0, 36), 120),
        hold(frame(eyesOpen), 600),
        hold(frame(eyesBlink), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): una carta chiquita con la cara del gato --------------------------
const iconRows = (() => {
  let c = roundRect(16, 22, 'w');
  c = shade(c, { side: 'right', depth: 1, from: 'w', to: 'q' });
  c = overlay(c, recolor(SUITS.heart, { '#': 't' }), 1, 1);
  c = overlay(
    c,
    art`
      ............
      .ggggggggggg
      .g.o.....o.g
      .goopoopoog.
      .goooooooog.
      .gowkoowkog.
      .gokkookkog.
      .goooppooog.
      .goookkooog.
      .gccooooccg.
      .gggggggggg.
    `,
    2,
    5,
  );
  const back = outline(roundRect(16, 22, 'w'));
  return compose(24, 24, [
    { rows: back, x: 7, y: 0 },
    { rows: outline(c), x: 2, y: 1 },
  ]);
})();

export const asDeGatosIcon = defineSprite({
  id: 'cat_as_de_gatos_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
