/**
 * "Gato por dibujar": silueta genérica con un "?" para los gatos que todavía no tienen sprite
 * (se dibujan en el Hito 4). Es blanca con sombras grises: el juego la tiñe del color de la rareza,
 * así que conserva el volumen.
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  outline,
  overlay,
  shade,
  type Rows,
} from '../dsl.ts';
import { catHead } from './parts.ts';

const head = catHead({ base: 'w', shade: 's', deep: 'S' });

const body = (() => {
  let b = ellipse(32, 20, 16, 10, 14.5, 9.8, 'w');
  b = shade(b, { side: 'right', depth: 3, from: 'w', to: 's' });
  b = shade(b, { side: 'bottom', depth: 2, from: 'w', to: 's' });
  b = shade(b, { side: 'right', depth: 1, from: 's', to: 'S' });
  return outline(b);
})();

const question = art`
  .SSSS.
  SS..SS
  ....SS
  ...SS.
  ..SS..
  ......
  ..SS..
  ..SS..
`;

const HEAD_X = 6;

function frame(headDy: number): Rows {
  return compose(48, 48, [
    { rows: body, x: 8, y: 26 },
    { rows: overlay(outline(head), question, 15, 9), x: HEAD_X, y: 6 + headDy },
  ]);
}

export const catUnknown = defineSprite({
  id: 'cat_unknown',
  group: 'marcadores',
  size: [48, 48],
  animations: {
    idle: {
      fps: 4,
      loop: true,
      frames: [hold(frame(0), 800), hold(frame(1), 600)],
    },
  },
});
