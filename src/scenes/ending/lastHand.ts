/**
 * Final, página 1: la última mano. La misma mesa de la intro: el Barón te desliza dos cartas y sonríe... y tu patita se
 * las devuelve. Se le borra la sonrisa.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  between,
  easeInOut,
  easeOut,
  NowAndThen,
  progress,
  show,
  type StoryPageDef,
  type View,
} from '../intro/page';
import { Air, Motes } from '../intro/weather';

// ---- Paso 1: las cartas cruzan la mesa, una detrás de la otra (ms desde que empieza el paso, igual que los de abajo)
const DEAL = { at: 700, every: 260, ms: 620 } as const;
// ---- Paso 2: la cámara va al Barón, que sonríe
const TO_BARON_MS = 1200;
const GRIN_AT = 900;
// ---- Paso 3: aparece tu patita, empuja las cartas de vuelta y al Barón se le va la sonrisa
const TO_TABLE_MS = 900;
const PAW = { at: 500, ms: 650 } as const;
const PUSH = { at: 1300, ms: 900 } as const;
const SERIOUS_AT = 2000;

const WIDE: View = { x: 897, y: 470, zoom: 1 };
const BARON: View = { x: 897, y: 420, zoom: 1.4 };
const TABLE: View = { x: 960, y: 940, zoom: 1.16 };

/** Cuánto se corren hacia ti, y cuánto crecen por estar más cerca. */
const NEAR = { x: -38, y: 78, grow: 0.36 } as const;
/** Tu patita: de dónde sale, dónde espera y hasta dónde empuja. */
const PAW_X = -86;
const PAW_Y = { hidden: 330, touch: 176, pushed: 84 } as const;
const LAMP = { x: 640, y: 150, w: 520, h: 560 } as const;

export const lastHand: StoryPageDef<'last_hand'> = {
  cropTop: 70,
  settle: [1700, 1900, 2700],
  build(stage, rng) {
    stage.layer('table');
    const dealerBlink = stage.layer('dealer_blink');
    const dealerDown = stage.layer('dealer_down', 'transition:opacity 220ms');
    const baronBlink = stage.layer('baron_blink');
    const baronGrin = stage.layer('baron_grin', 'transition:opacity 180ms');
    const shadow = 'will-change:transform;filter:drop-shadow(0 3px 3px rgba(6,24,14,.6))';
    const cards = [stage.layer('back1', shadow), stage.layer('back2', shadow)];
    const lamp = stage.box(
      'will-change:opacity;background:radial-gradient(ellipse 520px 640px at 897px 130px, rgba(255,214,130,.26), rgba(255,190,90,.1) 55%, transparent)',
    );
    const motes = new Air(new Motes(rng, LAMP));
    stage.add(motes.el);
    const paw = stage.layer('paw_right', 'will-change:transform;transform-origin:50% 100%');
    const blinks = new NowAndThen({ dealer: [[1, 140]], baron: [[1, 170]] }, [1300, 2800], rng);
    let dealt = 0;
    let pushed = false;

    return {
      update(now, delta, step, since) {
        motes.update(delta);
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [first, second, third] = [from(0), from(1), from(2)];
        const push = easeInOut(progress(third, PUSH.at, PUSH.ms));
        const grin = second >= GRIN_AT && third < SERIOUS_AT;

        cards.forEach((card, i) => {
          const at = DEAL.at + i * DEAL.every;
          if (first >= at && dealt === i) {
            dealt++;
            sfx().play('card_deal', { pitch: 0.9 + i * 0.1, vary: false });
          }
          const near = easeOut(progress(first, at, DEAL.ms)) * (1 - push);
          card.style.transform = `translate(${near * NEAR.x}px, ${near * NEAR.y}px) scale(${1 + near * NEAR.grow}) rotate(${near * (i ? 5 : -4)}deg)`;
        });
        if (third >= PUSH.at && !pushed) {
          pushed = true;
          sfx().play('card_deal', { pitch: 0.7, vary: false });
        }

        // El Crupier baja la mirada mientras el Barón habla: la otra vez se quedó callado.
        const down = second >= 500 && third < SERIOUS_AT;
        dealerDown.style.opacity = down ? '1' : '0';
        baronGrin.style.opacity = grin ? '1' : '0';
        show(dealerBlink, !down && blinks.frame('dealer', now) > 0);
        const taken = third >= SERIOUS_AT && third < SERIOUS_AT + 160;
        show(baronBlink, !grin && (taken || blinks.frame('baron', now) > 0));

        const rise = easeOut(progress(third, PAW.at, PAW.ms));
        const y =
          PAW_Y.hidden +
          (PAW_Y.touch - PAW_Y.hidden) * rise +
          (PAW_Y.pushed - PAW_Y.touch) * push +
          Math.sin(now / 620) * 2;
        show(paw, rise > 0);
        paw.style.transform = `translate(${PAW_X}px, ${y}px) scale(${1 - push * 0.08})`;

        lamp.style.opacity = String(0.85 + (effectsReduced() ? 0 : Math.sin(now / 900) * 0.15));
        let view = between(WIDE, BARON, easeInOut(progress(second, 0, TO_BARON_MS)));
        view = between(view, TABLE, easeInOut(progress(third, 0, TO_TABLE_MS)));
        const { x, y: at, zoom } = effectsReduced() ? WIDE : view;
        stage.zoom(zoom, x, at);
      },
      leave: () => 0,
    };
  },
};
