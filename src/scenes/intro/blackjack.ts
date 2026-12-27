/**
 * Página 6: la mano trucada. Tienes veinte; el Crupier baja la mirada, y con el segundo renglón el Barón da vuelta sus
 * cartas, una por una, y sonríe.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import { easeInOut, easeOut, NowAndThen, progress, show, type IntroPageDef } from './page';
import { Motes } from './weather';

const ARRIVE_MS = 900;
/** Cuándo el Crupier baja la mirada: más o menos al leer su parte del renglón. */
const DEALER_LOOKS_DOWN = 2000;
/** Desde que empieza el segundo renglón. */
const REVEAL_WAIT = 700;
const CARD_EVERY = 420;
const FLIP_MS = 260;
const GRIN_AT = 1150;
/** La cara del Barón, adonde se acerca la cámara. */
const BARON = { x: 897, y: 410 } as const;
const LAMP = { x: 640, y: 150, w: 520, h: 560 } as const;

export const blackjack: IntroPageDef<'blackjack'> = {
  cropTop: 70,
  build(stage, rng) {
    stage.layer('table');
    const dealerBlink = stage.layer('dealer_blink');
    const dealerDown = stage.layer('dealer_down', 'transition:opacity 160ms');
    const baronBlink = stage.layer('baron_blink');
    const baronGrin = stage.layer('baron_grin', 'transition:opacity 110ms');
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
    let revealAt: number | null = null;
    let flipped = 0;

    return {
      update(now, delta, line) {
        motes.update(delta);
        // Si terminas el texto de un click, no te hace esperar.
        if (revealAt === null && line >= 1) revealAt = now + (line > 1 ? 150 : REVEAL_WAIT);
        const since = revealAt === null ? -1 : now - revealAt;
        const grin = since >= GRIN_AT;
        const down = now >= DEALER_LOOKS_DOWN || since >= 0;

        dealerDown.style.opacity = down ? '1' : '0';
        baronGrin.style.opacity = grin ? '1' : '0';
        show(dealerBlink, !down && blinks.frame('dealer', now) > 0);
        show(baronBlink, !grin && blinks.frame('baron', now) > 0);

        cards.forEach(({ back, face }, i) => {
          const t = progress(since, i * CARD_EVERY, FLIP_MS);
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
        const arrive = 1 - easeOut(progress(now, 200, ARRIVE_MS));
        // Al ver el veintiuno, tus cartas se caen un poco.
        const drop = easeInOut(progress(since, GRIN_AT + 150, 700));
        const bob = Math.sin(now / 700) * 3;
        hands.style.transform = `translateY(${arrive * 460 + drop * 34 + bob}px) rotate(${drop * 2.5}deg)`;
        const close = effectsReduced() ? 0 : easeInOut(progress(since, GRIN_AT - 250, 1300));
        stage.zoom(1 + close * 0.1, BARON.x, BARON.y);
      },
      leave: () => 0,
    };
  },
};
