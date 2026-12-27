/**
 * Página 5: la sombra. A la lámpara le falla la luz, la mesa se oscurece y hay alguien sentado enfrente. Se le abren los
 * ojos; después se le abre la sonrisa.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  beatAt,
  between,
  easeInOut,
  easeOut,
  fade,
  progress,
  pulse,
  show,
  type Beat,
  type IntroPageDef,
  type View,
} from './page';
import { Air, Motes } from './weather';

const WIDE: View = { x: 896, y: 504, zoom: 1 };
const CLOSER: View = { x: 896, y: 470, zoom: 1.1 };
const EYES: View = { x: 896, y: 372, zoom: 1.9 };
const GRIN: View = { x: 896, y: 398, zoom: 2.3 };

// ---- Paso 1 (ms desde que empieza, igual que los de abajo)
const FLICKER_AT = 500;
const FLICKER: Beat = [
  [1, 70],
  [0, 110],
  [1, 150],
  [0, 60],
  [1, 420],
];
const SHADE = { at: 1050, ms: 900 } as const;
const BARON = { at: 1750, ms: 1100 } as const;
// ---- Paso 2
const OPEN = { at: 1000, ms: 260 } as const;
// ---- Paso 3
const WIDEN_AT = 350;
const SMILE = { at: 560, ms: 420 } as const;

const LAMP = { x: 640, y: 150, w: 520, h: 540 } as const;

export const shadow: IntroPageDef<'shadow'> = {
  settle: [3100, 1700, 1700],
  build(stage, rng) {
    const room = stage.layer('room');
    const motes = new Air(new Motes(rng, LAMP));
    stage.add(motes.el);
    const shade = stage.layer('shade', 'will-change:opacity,transform');
    const baron = stage.layer('baron', 'will-change:opacity,transform');
    const eyes = stage.layer('eyes');
    const wide = stage.layer('eyes_wide');
    const grin = stage.layer('grin', 'will-change:opacity,transform;transform-origin:50% 40%');
    const glow = stage.light(
      { x: 896, y: 360, rx: 230, ry: 120 },
      'rgba(255,170,50,.24), transparent',
    );
    const dark = stage.box('background:rgba(8,4,18,.62)');
    let heard = 0;
    /** Cada sonido suena una vez, en orden. */
    const once = (n: number, when: boolean, play: () => void): void => {
      if (heard !== n || !when) return;
      heard++;
      play();
    };

    return {
      update(now, delta, step, since) {
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [first, second, third] = [from(0), from(1), from(2)];
        motes.update(delta);

        const flicker = first < FLICKER_AT ? null : beatAt(FLICKER, first - FLICKER_AT);
        show(dark, !effectsReduced() && flicker === 1);
        const there = easeInOut(progress(first, BARON.at, BARON.ms));
        fade(baron, there);
        // Con él sentado, lo de atrás ya no se ve.
        fade(shade, there < 1 ? easeInOut(progress(first, SHADE.at, SHADE.ms)) : 0);
        show(room, there < 1);

        // Los párpados se separan desde el medio.
        const open = easeOut(progress(second, OPEN.at, OPEN.ms));
        const lid = `inset(${50 - open * 50}% 0)`;
        eyes.style.clipPath = lid;
        show(eyes, open > 0);
        show(wide, third >= WIDEN_AT);
        // La sonrisa crece del medio hacia los costados.
        const smile = easeOut(progress(third, SMILE.at, SMILE.ms));
        // Se estira desde el medio, como quien no la puede aguantar.
        grin.style.transform = `scale(${0.35 + smile * 0.65}, ${0.5 + smile * 0.5})`;
        fade(grin, Math.min(1, smile * 2.5));
        fade(glow, open * (effectsReduced() ? 0.7 : 0.55 + 0.45 * pulse(now, 2400)));

        once(0, first >= FLICKER_AT, () => sfx().play('neon_buzz', { volume: 0.8 }));
        once(1, first >= BARON.at, () => sfx().play('baron_enter', { vary: false }));
        once(2, second >= OPEN.at, () => sfx().play('heartbeat', { vary: false }));
        once(3, third >= SMILE.at, () => sfx().play('baron_chuckle', { vary: false }));

        let view = between(WIDE, CLOSER, easeInOut(progress(first, SHADE.at, 2000)));
        view = between(view, EYES, easeInOut(progress(second, 0, 1200)));
        view = between(view, GRIN, easeInOut(progress(third, 0, 1500)));
        if (effectsReduced()) view = [WIDE, EYES, GRIN][step] ?? WIDE;
        stage.look(view);
      },
      leave: () => 0,
    };
  },
};
