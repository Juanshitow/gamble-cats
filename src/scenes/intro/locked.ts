/**
 * Página 8: encerrado. A oscuras, los cinco candados se cierran de a uno; dos ojos te miran; se prende una luz y es Mamá,
 * triste, hasta que te ve. Al pasar se encienden los neones y el dibujo se convierte en el juego de verdad.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  beatAt,
  between,
  easeInOut,
  fade,
  progress,
  show,
  type Beat,
  type IntroPageDef,
  type View,
} from './page';

const DOOR: View = { x: 454, y: 505, zoom: 2.1 };
const MOM: View = { x: 912, y: 560, zoom: 2.3 };
const EVERYTHING: View = { x: 896, y: 504, zoom: 1 };

const LOCKS = ['lock1', 'lock2', 'lock3', 'lock4', 'lock5'] as const;
// ---- Paso 1 (ms desde que empieza, igual que los de abajo)
const SNAP = { at: 700, every: 430, ms: 150 } as const;
// ---- Paso 2: los ojos se abren, parpadean y se quedan mirando
const EYES_AT = 1100;
const EYES: Beat = [
  [1, 900],
  [0, 130],
  [1, 260],
  [0, 110],
  [1, 1e9],
];
// ---- Paso 3
const LIGHT_AT = 250;
const HOPE = { at: 1900, ms: 300 } as const;
// ---- Al pasar: el neón falla dos veces y se queda
const NEON: Beat = [
  [1, 80],
  [0, 130],
  [1, 90],
  [0, 210],
];
const LEAVE_MS = 1900;

const NIGHT = '9,6,22';
/** Todo a oscuras menos un círculo de luz. */
const spot = (inside: number): string => `rgba(${NIGHT},${inside}) 35%, rgba(${NIGHT},.985)`;

/** El tamaño del dibujo de cada ojo, con su brillo alrededor, y a qué altura van. */
const EYE = 72;
const EYE_Y = 507;

/**
 * Un ojo que brilla en la oscuridad. Se dibuja de antemano: hecho con CSS, el navegador lo preparaba recién al aparecer y
 * la intro se trababa casi medio segundo.
 */
function glowingEye(): HTMLCanvasElement {
  const el = document.createElement('canvas');
  // Al doble, porque la cámara está cerca.
  el.width = el.height = EYE * 2;
  el.style.cssText = `will-change:transform;width:${EYE}px`;
  const ctx = el.getContext('2d');
  if (!ctx) return el;
  ctx.scale(2, 2);
  ctx.translate(EYE / 2, EYE / 2);
  const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, EYE / 2);
  glow.addColorStop(0, 'rgba(255,160,50,.5)');
  glow.addColorStop(1, 'rgba(255,160,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-EYE / 2, -EYE / 2, EYE, EYE);
  const iris = ctx.createRadialGradient(0, 0, 0, 0, 0, 17);
  for (const [at, color] of [
    [0.44, '#2a1420'],
    [0.49, '#ffc04a'],
    [0.92, '#f08a24'],
  ] as const)
    iris.addColorStop(at, color);
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  return el;
}

export const locked: IntroPageDef<'locked'> = {
  settle: [3300, 2600, 2700],
  build(stage) {
    stage.layer('casino');
    stage.layer('door');
    const locks = LOCKS.map((id) =>
      stage.layer(id, 'will-change:transform;transform-origin:50% 50%'),
    );
    const sad = stage.layer('mom_sad', 'will-change:opacity,transform');
    const atDoor = stage.light({ x: 454, y: 500, rx: 330, ry: 330 }, spot(0.3));
    const atMom = stage.light({ x: 905, y: 570, rx: 330, ry: 300 }, spot(0));
    const night = stage.box(`will-change:opacity,transform;background:rgba(${NIGHT},.985)`);
    const eyes = [862, 942].map((x) => {
      const el = glowingEye();
      el.style.left = `${x - EYE / 2}px`;
      el.style.top = `${EYE_Y - EYE / 2}px`;
      stage.add(el);
      return el;
    });

    let clock = 0;
    let leftAt: number | null = null;
    let snapped = 0;
    let lit = false;

    return {
      update(now, _delta, step, since) {
        clock = now;
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [first, second, third] = [from(0), from(1), from(2)];
        const calm = effectsReduced();

        // Cada candado cae de golpe sobre su cadena, y la puerta tiembla.
        let shake = 0;
        locks.forEach((el, i) => {
          const at = SNAP.at + i * SNAP.every;
          const t = progress(first, at, SNAP.ms);
          show(el, t > 0);
          el.style.transform = `scale(${1 + (1 - t) ** 2 * 0.7})`;
          el.style.opacity = String(Math.min(1, t * 2));
          if (snapped === i && t >= 1) {
            snapped++;
            sfx().play('lock_close', { pitch: 1 - i * 0.05, vary: false });
          }
          const after = first - at - SNAP.ms;
          if (after > 0 && after < 160) shake = Math.sin(after / 12) * (1 - after / 160) * (4 + i);
        });

        const on = third >= LIGHT_AT;
        if (on && !lit) {
          lit = true;
          sfx().play('light_on', { vary: false });
        }
        const gone = leftAt === null ? -1 : now - leftAt;
        const neon = gone < 0 ? null : calm ? 0 : (beatAt(NEON, gone) ?? 0);
        fade(atDoor, 1 - easeInOut(progress(second, 0, 700)));
        fade(night, on ? 0 : easeInOut(progress(second, 0, 700)));
        // Cuando se prende todo, la oscuridad se va de a poco en vez de cortarse.
        fade(
          atMom,
          !on
            ? 0
            : neon === null || neon === 1
              ? 1
              : 1 - easeInOut(progress(gone, 0, 900)) * 0.6 - 0.4 * progress(gone, 200, 900),
        );
        const eye = second < EYES_AT ? 0 : (beatAt(EYES, second - EYES_AT) ?? 0);
        for (const el of eyes) show(el, !on && eye === 1);
        fade(sad, 1 - easeInOut(progress(third, HOPE.at, HOPE.ms)));

        let view = between(DOOR, MOM, easeInOut(progress(second, 100, 1000)));
        view = between(view, EVERYTHING, easeInOut(progress(gone, 300, LEAVE_MS - 400)));
        if (calm) view = gone >= 0 ? EVERYTHING : step === 0 ? DOOR : MOM;
        stage.look({ ...view, x: view.x + (calm ? 0 : shake) });
      },
      leave() {
        leftAt = clock;
        sfx().play('neon_buzz', { volume: 0.9 });
        sfx().play('level_up', { volume: 0.5, pitch: 0.8, vary: false });
        return LEAVE_MS;
      },
    };
  },
};
