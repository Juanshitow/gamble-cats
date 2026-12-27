/**
 * Página 6: la mano trucada, en cuatro pasos. Tienes veinte; el Crupier baja la mirada; el Barón da vuelta sus cartas,
 * una por una; veintiuno, y sonríe. La cámara se acerca a lo que toca mirar.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import { easeInOut, easeOut, NowAndThen, progress, show, type IntroPageDef } from './page';
import { Motes } from './weather';

// ---- Paso 1: suben tus cartas (ms desde que empieza el paso, igual que los de abajo)
const HANDS = { at: 250, ms: 1300 } as const;
// ---- Paso 2: la cámara va al Crupier, que cierra los ojos y los abre mirando la mesa
const TO_DEALER_MS = 1100;
const DEALER_CLOSES = 1000;
const DEALER_LOOKS_DOWN = 1200;
// ---- Paso 3: las cartas, de a una
const TO_CARDS_MS = 1100;
const FLIPS_AT = [900, 1800] as const;
const FLIP_MS = 420;
// ---- Paso 4: la cámara sube a la sonrisa
const TO_GRIN_MS = 1100;
const GRIN_AT = 300;
const DROP = { at: 550, ms: 900 } as const;

/** Adónde mira la cámara en cada momento, y cuánto se acerca. */
const WIDE = { x: 365, y: 470, zoom: 1 } as const;
const DEALER = { x: 365, y: 470, zoom: 1.13 } as const;
const CARDS = { x: 1010, y: 730, zoom: 1.4 } as const;
const GRIN = { x: 897, y: 410, zoom: 1.15 } as const;
type View = Readonly<Record<'x' | 'y' | 'zoom', number>>;

const LAMP = { x: 640, y: 150, w: 520, h: 560 } as const;

function between(a: View, b: View, t: number): View {
  const mix = (k: keyof View): number => a[k] + (b[k] - a[k]) * t;
  return { x: mix('x'), y: mix('y'), zoom: mix('zoom') };
}

function viewAt(step: number, since: number): View {
  if (step === 0) return WIDE;
  if (step === 1) return between(WIDE, DEALER, easeInOut(progress(since, 0, TO_DEALER_MS)));
  if (step === 2) return between(DEALER, CARDS, easeInOut(progress(since, 0, TO_CARDS_MS)));
  return between(CARDS, GRIN, easeInOut(progress(since, 0, TO_GRIN_MS)));
}

export const blackjack: IntroPageDef<'blackjack'> = {
  cropTop: 70,
  settle: [1700, 1900, 2500, 1600],
  build(stage, rng) {
    stage.layer('table');
    const dealerBlink = stage.layer('dealer_blink');
    const dealerDown = stage.layer('dealer_down', 'transition:opacity 220ms');
    const baronBlink = stage.layer('baron_blink');
    const baronGrin = stage.layer('baron_grin', 'transition:opacity 180ms');
    const shadow = 'will-change:transform;filter:drop-shadow(0 3px 3px rgba(6,24,14,.6))';
    const cards = [
      { back: stage.layer('back1', shadow), face: stage.layer('face1', shadow) },
      { back: stage.layer('back2', shadow), face: stage.layer('face2', shadow) },
    ];
    const lamp = stage.box(
      'will-change:opacity;background:radial-gradient(ellipse 520px 640px at 897px 130px, rgba(255,214,130,.26), rgba(255,190,90,.1) 55%, transparent)',
    );
    const motes = new Motes(rng, LAMP);
    stage.add(motes.el);
    const hands = stage.layer('hands', 'transform-origin:50% 100%;will-change:transform');
    const blinks = new NowAndThen({ dealer: [[1, 140]], baron: [[1, 170]] }, [1300, 2800], rng);
    let flipped = 0;

    return {
      update(now, delta, step, since) {
        motes.update(delta);
        /** Los ms desde que empezó un paso: -1 si no llegó, y ya terminado si pasó. */
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [onDealer, reveal, end] = [from(1), from(2), from(3)];
        const down = onDealer >= DEALER_LOOKS_DOWN;
        const grin = end >= GRIN_AT;

        dealerDown.style.opacity = down ? '1' : '0';
        baronGrin.style.opacity = grin ? '1' : '0';
        const closes = onDealer >= DEALER_CLOSES;
        show(dealerBlink, !down && (closes || blinks.frame('dealer', now) > 0));
        show(baronBlink, !grin && blinks.frame('baron', now) > 0);

        cards.forEach(({ back, face }, i) => {
          const t = progress(reveal, FLIPS_AT[i] ?? 0, FLIP_MS);
          if (t > 0 && flipped === i) {
            flipped++;
            sfx().play('card_flip', { pitch: 0.95 + i * 0.12, vary: false });
          }
          // Se angosta de lado hasta quedar de canto, ahí cambia de cara y se abre de nuevo.
          const lift = Math.sin(Math.PI * t) * -34;
          back.style.transform = `translateY(${lift}px) scaleX(${Math.max(0, 1 - t * 2)})`;
          face.style.transform = `translateY(${lift}px) scaleX(${Math.max(0, t * 2 - 1)})`;
        });

        lamp.style.opacity = String(0.85 + (effectsReduced() ? 0 : Math.sin(now / 900) * 0.15));
        const arrive = 1 - easeOut(progress(now, HANDS.at, HANDS.ms));
        // Al ver el veintiuno, tus cartas se caen un poco.
        const drop = easeInOut(progress(end, DROP.at, DROP.ms));
        const bob = Math.sin(now / 700) * 3;
        hands.style.transform = `translateY(${arrive * 460 + drop * 34 + bob}px) rotate(${drop * 2.5}deg)`;
        const { x, y, zoom } = effectsReduced() ? WIDE : viewAt(step, since);
        stage.zoom(zoom, x, y);
      },
      leave: () => 0,
    };
  },
};
