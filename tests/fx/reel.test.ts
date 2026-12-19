import { describe, expect, it } from 'vitest';
import { REEL_SPEED, ReelMotion } from '../../src/fx/reel';

const N = 20;

/** Corre hasta que frena y devuelve cuántas veces avisó que llegó. */
function settle(reel: ReelMotion, dt = 16): number {
  let hits = 0;
  for (let i = 0; i < 1000 && reel.moving; i++) if (reel.update(dt)) hits++;
  return hits;
}

describe('rodillo de la Tragamonedas', () => {
  it('frena siempre en la parada pedida y avisa una sola vez, rápido o con suspenso', () => {
    for (const slow of [false, true]) {
      for (let stop = 0; stop < N; stop++) {
        const reel = new ReelMotion(N, 7);
        expect(reel.view).toEqual({ stop: 7, drop: 0 });
        reel.start();
        for (let i = 0; i < 40 + stop; i++) reel.update(16);
        reel.stopAt(stop, slow ? 16 : 4, slow ? 1900 : 560, slow);
        expect(settle(reel)).toBe(1);
        expect(reel.view).toEqual({ stop, drop: 0 });
        expect(reel.speed).toBe(0);
      }
    }
  });

  it('apurarlo a mitad de la frenada no cambia dónde cae', () => {
    const reel = new ReelMotion(N, 0);
    reel.start();
    for (let i = 0; i < 40; i++) reel.update(16);
    reel.stopAt(13, 16, 1900, true);
    for (let i = 0; i < 20; i++) reel.update(16);
    reel.hurry(200);
    let ms = 0;
    while (reel.moving) {
      reel.update(16);
      ms += 16;
    }
    expect(ms).toBeLessThanOrEqual(224);
    expect(reel.view).toEqual({ stop: 13, drop: 0 });
  });

  it('los símbolos bajan: después del de la línea viene el de arriba en la tira', () => {
    const reel = new ReelMotion(N, 5);
    reel.start();
    while (reel.speed < REEL_SPEED) reel.update(4);
    const before = reel.view;
    reel.update(1000 / REEL_SPEED);
    expect(reel.view.stop).toBe((before.stop + N - 1) % N);
    expect(reel.view.drop).toBeCloseTo(before.drop, 6);
  });

  it('una pausa larga (pestaña tapada) no lo rompe', () => {
    const reel = new ReelMotion(N, 0);
    reel.start();
    reel.update(5000);
    reel.stopAt(3, 4, 560);
    expect(reel.update(60_000)).toBe(true);
    expect(reel.view).toEqual({ stop: 3, drop: 0 });
  });
});
