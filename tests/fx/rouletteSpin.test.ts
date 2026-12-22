import { describe, expect, it } from 'vitest';
import {
  ROULETTE_FRAMES,
  ROULETTE_GEOM,
  frameWithPocketOnTop,
  pocketAngle,
} from '../../art/backgrounds/rouletteLayout';
import { createRng } from '../../src/core/rng';
import {
  planRouletteSpin,
  rouletteHops,
  rouletteSpinAt,
  SPIN_TIMING,
} from '../../src/fx/rouletteSpin';

const HOPS = [
  { height: 5, length: 1 },
  { height: 3, length: 0.7 },
  { height: 1.5, length: 0.5 },
];

describe('el giro de la Ruleta', () => {
  it.each([0, 1, 17, 36])(
    'casilla %i: la rueda frena con ella arriba y la bola adentro',
    (pocket) => {
      for (const from of [0, 5, ROULETTE_FRAMES - 1]) {
        const spin = planRouletteSpin(pocket, from, HOPS);
        const end = rouletteSpinAt(spin, SPIN_TIMING.endAt);
        expect(end).toMatchObject({
          frame: frameWithPocketOnTop(pocket),
          landed: true,
          done: true,
        });
        // Arriba de todo, en el fondo de su casilla.
        expect(end.ball.x).toBeCloseTo(0, 6);
        expect(end.ball.y).toBeCloseTo(-ROULETTE_GEOM.ballRest, 6);
        expect(rouletteSpinAt(spin, 0).frame).toBe(from);
      }
    },
  );

  it('desde que cae, la bola va siempre en el centro de su casilla y gira con la rueda', () => {
    const spin = planRouletteSpin(9, 30, HOPS);
    for (let t = SPIN_TIMING.settleAt; t <= SPIN_TIMING.endAt + 500; t += 50) {
      const view = rouletteSpinAt(spin, t);
      const a = pocketAngle(9, view.frame);
      expect(view.ball.x).toBeCloseTo(Math.cos(a) * ROULETTE_GEOM.ballRest, 6);
      expect(view.ball.y).toBeCloseTo(Math.sin(a) * ROULETTE_GEOM.ballRest, 6);
    }
  });

  it('la bola no salta: entre dos cuadros (60 FPS) se mueve poco, también al soltarse y al caer', () => {
    for (const pocket of [0, 12, 30]) {
      const spin = planRouletteSpin(pocket, 41, HOPS);
      let prev = rouletteSpinAt(spin, 0).ball;
      for (let t = 16; t <= SPIN_TIMING.endAt; t += 16) {
        const { ball } = rouletteSpinAt(spin, t);
        // A toda velocidad recorre unos 0,2 radianes de la pista por cuadro (unos 13 px con la rueda
        // grande); más que eso sería un salto.
        const step = Math.hypot(ball.x - prev.x, ball.y - prev.y);
        expect(step, `t=${t}`).toBeLessThan(0.22 * ROULETTE_GEOM.ballTrack);
        prev = ball;
      }
    }
  });

  it('corre por la pista, cae, rebota y queda: en ese orden, sin salirse de la rueda', () => {
    const spin = planRouletteSpin(20, 0, HOPS);
    const order = ['track', 'fall', 'bounce', 'rest'];
    let last = 0;
    let hops = 0;
    for (let t = 0; t <= SPIN_TIMING.endAt; t += 10) {
      const view = rouletteSpinAt(spin, t);
      const i = order.indexOf(view.phase);
      expect(i).toBeGreaterThanOrEqual(last);
      expect(view.hops).toBeGreaterThanOrEqual(hops);
      last = i;
      hops = view.hops;
      const r = Math.hypot(view.ball.x, view.ball.y);
      expect(r).toBeLessThanOrEqual(ROULETTE_GEOM.ballTrack + 1e-6);
      expect(r).toBeGreaterThanOrEqual(ROULETTE_GEOM.ballRest - 1e-6);
    }
    expect(hops).toBe(HOPS.length);
  });

  it('los rebotes al azar: de 2 a 4, cada uno más bajo; con Reducir efectos, 2', () => {
    const rng = createRng(4);
    for (let i = 0; i < 50; i++) {
      const hops = rouletteHops(() => rng.next(), false);
      expect(hops.length).toBeGreaterThanOrEqual(2);
      expect(hops.length).toBeLessThanOrEqual(4);
      for (let k = 1; k < hops.length; k++) {
        expect(hops[k]!.height).toBeLessThan(hops[k - 1]!.height);
      }
    }
    expect(rouletteHops(() => 0.99, true)).toHaveLength(2);
  });
});
