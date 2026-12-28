/**
 * Página 1: la calle. Llueve, al neón le falla el contacto, el edificio parpadea (sus ventanas son dos ojos) y tus
 * patitas empujan la puerta, que recién se abre del todo al pasar de página: ahí la cámara entra contigo.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  easeInOut,
  easeOut,
  NowAndThen,
  progress,
  show,
  type Beat,
  type StoryPageDef,
} from './page';
import { Air, Rain } from './weather';

/** Lo que se mueve va en su propia capa de la placa de video: moverla no obliga a pintarla de nuevo. */
const MOVES = 'will-change:transform,opacity;transform-origin:50% 60%';
/** El hueco de la puerta. */
const DOOR = { x: 669, y: 528, w: 458, h: 307 } as const;
const CENTER = { x: 897, y: 690 } as const;
/** Con la puerta abierta del todo, cada hoja quedó casi de canto. */
const OPEN_DEG = 82;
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
const FLICKER: Beat = [
  [1, 70],
  [0, 90],
  [1, 130],
  [0, 60],
  [1, 50],
];
/** Los párpados bajan en tres pasos: cuánto falta para cerrarse, de abajo hacia arriba (%). */
const LIDS = [100, 58, 32, 0] as const;
const BLINK: Beat = [
  [1, 55],
  [2, 55],
  [3, 150],
  [2, 65],
  [1, 65],
];
/** El sonido de la lluvia dura unos 2 s y se encima con el siguiente: así no se nota el corte. */
const RAIN_SOUND_EVERY = 1300;
const PUDDLES = [
  { x: 60, y: 850, w: 340, h: 70 },
  { x: 450, y: 850, w: 130, h: 30 },
  { x: 1310, y: 850, w: 380, h: 70 },
] as const;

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
    // De atrás para adelante: el salón, las hojas, la calle (con el hueco de la puerta), las luces, tus patitas y la lluvia.
    const way = stage.box('overflow:hidden;perspective:620px;perspective-origin:50% 44%', DOOR);
    stage.layer('hall', '', way, DOOR);
    const doors = [
      stage.layer('door_left', 'transform-origin:0 50%', way, DOOR),
      stage.layer('door_right', 'transform-origin:100% 50%', way, DOOR),
    ];
    stage.layer('street');
    const floor = stage.layer('floor_lit');
    const lids = stage.layer('lids');
    const signOff = stage.layer('sign_off');
    const halo = stage.box(
      `${MOVES};background:radial-gradient(ellipse 620px 480px at ${CENTER.x}px ${CENTER.y + 20}px, rgba(255,170,70,.3), rgba(255,140,40,.12) 60%, transparent)`,
    );
    const paws = [stage.layer('paw_left', MOVES), stage.layer('paw_right', MOVES)];
    const rain = new Air(new Rain(rng, PUDDLES));
    stage.add(rain.el);

    // De a uno: el parpadeo y la falla del neón no se pisan.
    const sometimes = new NowAndThen({ sign: FLICKER, eyes: BLINK }, [1500, 3000], rng);
    let clock = 0;
    let leftAt: number | null = null;
    let from = 0;
    let nextRain = 0;
    let wasOff = false;

    return {
      update(now, delta) {
        clock = now;
        rain.update(delta);
        if (now >= nextRain) {
          nextRain = now + RAIN_SOUND_EVERY;
          sfx().play('rain', { volume: 0.6 });
        }
        const off = !effectsReduced() && sometimes.frame('sign', now) > 0;
        if (off && !wasOff) sfx().play('neon_buzz', { volume: 0.5 });
        wasOff = off;
        show(signOff, off);
        const lid = sometimes.frame('eyes', now);
        show(lids, lid > 0);
        lids.style.clipPath = `inset(0 0 ${LIDS[lid] ?? 0}% 0)`;

        const gone = leftAt === null ? 0 : progress(now, leftAt, OPEN_MS);
        const open = leftAt === null ? pushAt(now % PUSH_MS) : from + (1 - from) * easeOut(gone);
        doors.forEach(
          (el, i) => (el.style.transform = `rotateY(${(i ? -1 : 1) * open * OPEN_DEG}deg)`),
        );
        halo.style.opacity = floor.style.opacity = String(Math.min(1, open * 1.6));
        const arrive = 1 - easeOut(progress(now, 150, ARRIVE_MS));
        paws.forEach((paw, i) => {
          const bob = Math.sin(now / 620 + i) * 2.2;
          const x = (i ? 1 : -1) * open * 74;
          paw.style.transform = `translate(${x}px, ${arrive * 380 - open * 20 + bob}px) scale(${1 - open * 0.08})`;
        });
        const into =
          leftAt === null || effectsReduced() ? 0 : easeInOut(progress(now, leftAt + 250, 1400));
        stage.zoom(1 + into * 0.75, CENTER.x, CENTER.y);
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
