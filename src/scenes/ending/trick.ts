/**
 * Final, página 2: la trampa. El Barón estira la pata hacia sus cartas y algo brilla en el puño; el Crupier lo agarra de
 * golpe; y de la manga caen tres ases, uno por uno, sobre el paño.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  between,
  easeInOut,
  NowAndThen,
  progress,
  show,
  type StoryPageDef,
  type View,
} from '../intro/page';
import { Air, Glints, Motes } from '../intro/weather';

// ---- Paso 1: la cámara va al puño, que brilla
const TO_CUFF_MS = 1500;
// ---- Paso 2: el golpe (ms desde que empieza el paso, igual que los de abajo)
const GRAB_AT = 350;
const SHAKE_MS = 420;
const TO_BOTH_MS = 260;
// ---- Paso 3: los ases, de a uno
const TO_TABLE_MS = 900;
const FALL = { at: 700, every: 850, ms: 620 } as const;

const WIDE: View = { x: 760, y: 470, zoom: 1.12 };
const CUFF: View = { x: 790, y: 640, zoom: 1.75 };
const BOTH: View = { x: 680, y: 430, zoom: 1.5 };
const TABLE: View = { x: 730, y: 660, zoom: 1.45 };

/** El puño del Barón, cuando todavía está apoyado en la mesa. */
const SLEEVE = { x: 742, y: 654, w: 46, h: 34 } as const;
/** Dónde queda cada as, contado desde la manga, y cuánto giró. */
const LANDS = [
  { x: 72, y: 214, turn: -14 },
  { x: 196, y: 246, turn: 11 },
  { x: 128, y: 292, turn: 372 },
] as const;
/** Acostada en la mesa se ve así de aplastada. */
const FLAT = 0.62;
const LAMP = { x: 640, y: 150, w: 520, h: 560 } as const;

export const trick: StoryPageDef<'trick'> = {
  settle: [1900, 1300, 3300],
  build(stage, rng) {
    stage.layer('table');
    const dealerBlink = stage.layer('dealer_blink');
    const dealerDown = stage.layer('dealer_down', 'transition:opacity 220ms');
    const baronGrin = stage.layer('baron_grin', 'transition:opacity 180ms');
    const baronBlink = stage.layer('baron_blink');
    const caught = stage.layer('caught');
    stage.layer('back1');
    stage.layer('back2');
    const aces = (['ace1', 'ace2', 'ace3'] as const).map((id) =>
      stage.layer(id, 'will-change:transform;transform-origin:50% 50%'),
    );
    const lamp = stage.light(
      { x: 897, y: 130, rx: 520, ry: 640 },
      'rgba(255,214,130,.26), rgba(255,190,90,.1) 55%, transparent',
    );
    const shine = new Glints(rng, [SLEEVE], 2);
    const air = new Air(new Motes(rng, LAMP), shine);
    stage.add(air.el);
    const blinks = new NowAndThen({ dealer: [[1, 140]], baron: [[1, 170]] }, [1300, 2800], rng);
    let grabbed = false;
    let dropped = 0;
    let landed = 0;

    return {
      update(now, delta, step, since) {
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [first, second, third] = [from(0), from(1), from(2)];
        const calm = effectsReduced();
        const grab = second >= GRAB_AT;
        shine.strength = grab ? 0 : progress(first, 900, 500);
        air.update(delta);

        if (grab && !grabbed) {
          grabbed = true;
          sfx().play('table_thump', { vary: false });
          sfx().play('dealer_angry', { volume: 0.8 });
        }
        show(caught, grab);
        // Antes, el Crupier levanta la mirada: vio brillar la manga.
        dealerDown.style.opacity = first < 1300 ? '1' : '0';
        baronGrin.style.opacity = '1';
        show(dealerBlink, first >= 1300 && !grab && blinks.frame('dealer', now) > 0);
        show(baronBlink, false);

        aces.forEach((el, i) => {
          const land = LANDS[i] ?? LANDS[0];
          const at = FALL.at + i * FALL.every;
          const t = progress(third, at, FALL.ms);
          show(el, t > 0);
          if (t > 0 && dropped === i) {
            dropped++;
            sfx().play('card_flip', { pitch: 1 + i * 0.12, vary: false });
          }
          if (t >= 1 && landed === i) {
            landed++;
            sfx().play('card_deal', { pitch: 0.85 + i * 0.08, vary: false });
          }
          // Asoma despacio, cae cada vez más rápido y se acuesta en el paño.
          const fall = t * t;
          const x = land.x * t;
          const flat = 1 - (1 - FLAT) * progress(t, 0.75, 0.25);
          el.style.transform = `translate(${x}px, ${land.y * fall}px) scaleY(${flat}) rotate(${land.turn * t}deg) scale(${0.55 + 0.45 * Math.min(1, t * 2)})`;
        });

        lamp.style.opacity = String(0.85 + (calm ? 0 : Math.sin(now / 900) * 0.15));
        let view = between(WIDE, CUFF, easeInOut(progress(first, 200, TO_CUFF_MS)));
        view = between(view, BOTH, easeInOut(progress(second, GRAB_AT, TO_BOTH_MS)));
        view = between(view, TABLE, easeInOut(progress(third, 0, TO_TABLE_MS)));
        const jolt = calm || !grab ? 0 : 1 - progress(second, GRAB_AT, SHAKE_MS);
        const shake = jolt > 0 ? Math.sin(second / 14) * jolt * 14 : 0;
        if (calm) view = step === 0 ? WIDE : step === 1 ? BOTH : TABLE;
        stage.look({ ...view, x: view.x + shake, y: view.y + shake * 0.6 });
      },
      leave: () => 0,
    };
  },
};
