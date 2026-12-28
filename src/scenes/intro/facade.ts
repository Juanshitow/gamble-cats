/**
 * La fachada del casino: de noche, con lluvia, el neón que falla, los ojos que parpadean y la puerta que empujan tus patitas; y a la
 * mañana, dormida y con la puerta abierta. Es la primera página de la intro y también el menú (MenuScene).
 */
import type { Rng } from '../../core/rng';
import { ambience } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import { NowAndThen, pulse, show, type Beat } from './page';
import type { Stage } from './stage';
import { Air, Glints, Rain } from './weather';

/** Lo que se mueve va en su propia capa de la placa de video: moverla no obliga a pintarla de nuevo. */
const MOVES = 'will-change:transform,opacity;transform-origin:50% 60%';
/** El hueco de la puerta. */
export const DOOR = { x: 669, y: 528, w: 458, h: 307 } as const;
/** Hacia dónde entra la cámara. */
const CENTER = { x: 897, y: 690 } as const;
/** Con la puerta abierta del todo, cada hoja quedó casi de canto. */
const OPEN_DEG = 82;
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
const BIRDS_EVERY = 5200;
export const PUDDLES = [
  { x: 60, y: 850, w: 340, h: 70 },
  { x: 450, y: 850, w: 130, h: 30 },
  { x: 1310, y: 850, w: 380, h: 70 },
] as const;
/** Lo que brilla al sol: los vidrios de arriba y los faroles. */
export const SHINY = [
  { x: 440, y: 20, w: 120, h: 180 },
  { x: 1220, y: 20, w: 120, h: 180 },
  { x: 120, y: 240, w: 100, h: 90 },
  { x: 1570, y: 240, w: 100, h: 90 },
] as const;

/** Cómo está en un momento: la puerta (0 a 1), tus patitas (0 = todavía no llegaron) y cuánto se acercó la cámara. */
export interface Pose {
  open: number;
  paws: number;
  zoom: number;
}

export interface Facade {
  update(now: number, delta: number, pose: Pose): void;
}

export function nightFacade(stage: Stage<'street'>, rng: Rng): Facade {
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
  const hands = [stage.layer('paw_left', MOVES), stage.layer('paw_right', MOVES)];
  const rain = new Air(new Rain(rng, PUDDLES));
  stage.add(rain.el);

  // De a uno: el parpadeo y la falla del neón no se pisan.
  const sometimes = new NowAndThen({ sign: FLICKER, eyes: BLINK }, [1500, 3000], rng);
  let nextRain = 0;
  let wasOff = false;

  return {
    update(now, delta, { open, paws, zoom }) {
      rain.update(delta);
      if (now >= nextRain) {
        nextRain = now + RAIN_SOUND_EVERY;
        ambience('rain', { volume: 0.6 });
      }
      const off = !effectsReduced() && sometimes.frame('sign', now) > 0;
      if (off && !wasOff) ambience('neon_buzz', { volume: 0.5 });
      wasOff = off;
      show(signOff, off);
      const lid = sometimes.frame('eyes', now);
      show(lids, lid > 0);
      lids.style.clipPath = `inset(0 0 ${LIDS[lid] ?? 0}% 0)`;

      doors.forEach(
        (el, i) => (el.style.transform = `rotateY(${(i ? -1 : 1) * open * OPEN_DEG}deg)`),
      );
      halo.style.opacity = floor.style.opacity = String(Math.min(1, open * 1.6));
      hands.forEach((paw, i) => {
        show(paw, paws > 0);
        const bob = Math.sin(now / 620 + i) * 2.2;
        const x = (i ? 1 : -1) * open * 74;
        paw.style.transform = `translate(${x}px, ${(1 - paws) * 380 - open * 20 + bob}px) scale(${1 - open * 0.08})`;
      });
      stage.zoom(zoom, CENTER.x, CENTER.y);
    },
  };
}

/** Después del final: sale el sol, los ojos siguen cerrados y la puerta quedó abierta. Solo se mueve la cámara. */
export function morningFacade(stage: Stage<'dawn'>, rng: Rng): Facade {
  stage.layer('day');
  const sun = stage.light(
    { x: 1700, y: 60, rx: 1500, ry: 900 },
    'rgba(255,226,160,.42), rgba(255,190,130,.14) 55%, transparent',
  );
  const shine = new Glints(rng, SHINY, 5);
  const bright = new Air(shine);
  stage.add(bright.el);
  let nextBirds = 0;

  return {
    update(now, delta, { zoom }) {
      const calm = effectsReduced();
      shine.strength = calm ? 0 : 1;
      bright.update(delta);
      sun.style.opacity = String(calm ? 1 : 0.78 + 0.22 * pulse(now, 7000));
      if (now >= nextBirds) {
        nextBirds = now + BIRDS_EVERY;
        ambience('birds', { volume: 0.5 });
      }
      stage.zoom(zoom, CENTER.x, CENTER.y);
    },
  };
}
