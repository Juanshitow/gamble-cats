/**
 * Página 1: la calle. Llueve, al neón le falla el contacto, el edificio parpadea (sus ventanas son dos ojos) y tus
 * patitas empujan la puerta, que recién se abre del todo al pasar de página: ahí la cámara entra contigo.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import { nightFacade } from './facade';
import { easeInOut, easeOut, progress, type StoryPageDef } from './page';

/** Cuánto abierta (0 a 1) en cada momento: empujas, cede un poco, y vuelve. */
const PUSH: readonly (readonly [ms: number, open: number])[] = [
  [0, 0],
  [1500, 0],
  [1760, 0.13],
  [2350, 0.16],
  [2700, 0.03],
  [3300, 0.04],
  [3560, 0.22],
  [4300, 0.26],
  [4750, 0],
  [6600, 0],
];
const PUSH_MS = 6600;
const ARRIVE_MS = 850;
const OPEN_MS = 1000;
const LEAVE_MS = 1650;

function pushAt(ms: number): number {
  const i = PUSH.findIndex(([at]) => at > ms);
  const [a, b] = [PUSH[i - 1], PUSH[i]];
  if (!a || !b) return 0;
  return a[1] + (b[1] - a[1]) * easeInOut(progress(ms, a[0], b[0] - a[0]));
}

export const street: StoryPageDef<'street'> = {
  cropTop: 27,
  settle: [0],
  build(stage, rng) {
    const facade = nightFacade(stage, rng);
    let clock = 0;
    let leftAt: number | null = null;
    let from = 0;

    return {
      update(now, delta) {
        clock = now;
        const gone = leftAt === null ? 0 : progress(now, leftAt, OPEN_MS);
        const into =
          leftAt === null || effectsReduced() ? 0 : easeInOut(progress(now, leftAt + 250, 1400));
        facade.update(now, delta, {
          open: leftAt === null ? pushAt(now % PUSH_MS) : from + (1 - from) * easeOut(gone),
          paws: easeOut(progress(now, 150, ARRIVE_MS)),
          zoom: 1 + into * 0.75,
        });
      },
      leave() {
        from = pushAt(clock % PUSH_MS);
        leftAt = clock;
        sfx().play('curtain', { pitch: 0.8, volume: 0.8 });
        return LEAVE_MS;
      },
    };
  },
};
