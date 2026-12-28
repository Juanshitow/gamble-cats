/**
 * Final, página 6: todos juntos. Mamá te mira y parpadea despacio (así dicen "te quiero" los gatos); atrás, los gatitos se
 * pasan una moneda mientras se cuentan los números de la partida; y aparece "Fin".
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import { getLang } from '../../i18n';
import {
  beatAt,
  between,
  easeInOut,
  easeOut,
  fade,
  NowAndThen,
  progress,
  pulse,
  show,
  type Beat,
  type StoryPageDef,
  type View,
} from '../intro/page';
import { Air, Glints, Motes } from '../intro/weather';

// ---- Paso 1: el parpadeo lento
const SLOW_BLINK: Beat = [
  [0, 1500],
  [1, 620],
  [0, 700],
  [1, 420],
];
const PURR_EVERY = 1500;
// ---- Paso 2: la cámara se aleja hacia los gatitos
const TO_WIDE_MS = 1700;
/** Cada cuánto uno de los dos le pega a la moneda, y cuánto vuela. */
const SWAT_MS = 900;
const FLY = { ms: 620, up: 34, dx: 15 } as const;
// ---- Paso 3: el cartel (ms desde que empieza el paso)
const TITLE = { at: 500, ms: 620 } as const;

const MOM: View = { x: 520, y: 560, zoom: 1.7 };
const WIDE: View = { x: 896, y: 560, zoom: 1.06 };
const LAST: View = { x: 896, y: 480, zoom: 1.02 };

const SUN_LIGHT = { x: 896, y: 505, rx: 620, ry: 520 } as const;
const TITLE_RECT = { x: 660, y: 150, w: 480, h: 200 } as const;
const STREET = { x: 600, y: 300, w: 600, h: 520 } as const;
/** Los gatitos, y cuánto tarda cada uno en dar un saltito. */
const KITTENS = [
  { id: 'black', feet: { x: 905, y: 735 }, up: 3 },
  { id: 'orange', feet: { x: 838, y: 745 }, up: 9 },
  { id: 'cream', feet: { x: 965, y: 745 }, up: 9 },
] as const;

export const together: StoryPageDef<'together'> = {
  settle: [3300, 2400, 1700],
  build(stage, rng) {
    stage.layer('street');
    const momBlink = stage.layer('mom_blink');
    const dealerBlink = stage.layer('dealer_blink');
    const glow = stage.light(
      SUN_LIGHT,
      'rgba(255,240,190,.55), rgba(255,214,140,.18) 45%, transparent',
    );
    const kittens = KITTENS.map((k) => ({
      ...k,
      el: stage.layer(k.id, 'will-change:transform;transform-origin:50% 100%'),
    }));
    const coin = stage.layer('coin', 'will-change:transform;transform-origin:50% 50%');
    const shine = new Glints(rng, [TITLE_RECT], 5);
    const air = new Air(new Motes(rng, STREET), shine);
    const title = stage.layer(
      getLang() === 'es' ? 'title_es' : 'title_en',
      'will-change:transform,opacity;transform-origin:50% 70%',
    );
    stage.add(air.el);
    const blinks = new NowAndThen({ mom: [[1, 160]], dealer: [[1, 150]] }, [1100, 2600], rng);
    let nextPurr = 0;
    let swats = 0;
    let shown = false;

    return {
      update(now, delta, step, since) {
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [first, second, third] = [from(0), from(1), from(2)];
        const calm = effectsReduced();
        air.update(delta);
        glow.style.opacity = String(calm ? 0.8 : 0.65 + 0.35 * pulse(now, 4200));

        if (now >= nextPurr && step < 2) {
          nextPurr = now + PURR_EVERY;
          sfx().play('purr', { volume: step === 0 ? 0.7 : 0.35 });
        }
        const slow = beatAt(SLOW_BLINK, first);
        show(momBlink, (slow ?? blinks.frame('mom', now)) > 0);
        show(dealerBlink, slow === null && blinks.frame('dealer', now) > 0);

        // Un golpe el naranja, otro el crema: la moneda va y viene por el aire.
        const swat = Math.floor(now / SWAT_MS);
        const t = progress(now % SWAT_MS, 0, FLY.ms);
        const side = swat % 2 === 0 ? 1 : -1;
        const arc = Math.sin(Math.PI * t);
        const hop = calm ? 0 : arc;
        for (const k of kittens) {
          const mine = k.id === 'black' || (k.id === 'orange') === side > 0;
          const y = mine ? -k.up * Math.sin(Math.PI * progress(now % SWAT_MS, 0, 360)) : 0;
          const tilt = k.id === 'black' ? 0 : (k.id === 'orange' ? 5 : -5) * (mine ? hop : 0);
          k.el.style.transform = calm ? '' : `translateY(${y}px) rotate(${tilt}deg)`;
        }
        const x = FLY.dx * side * (2 * easeOut(t) - 1);
        coin.style.transform = calm
          ? ''
          : `translate(${x}px, ${-arc * FLY.up}px) rotate(${side * t * 360}deg)`;
        if (step === 1 && !calm && swat !== swats && second > TO_WIDE_MS * 0.5) {
          swats = swat;
          sfx().play('coin', { volume: 0.28, pitch: side > 0 ? 1 : 1.12 });
        }

        const pop = progress(third, TITLE.at, TITLE.ms);
        if (pop > 0 && !shown) {
          shown = true;
          sfx().play('achievement', { vary: false });
        }
        fade(title, Math.min(1, pop * 3));
        const size = calm ? 1 : 0.6 + 0.4 * easeOut(pop) + Math.sin(Math.PI * pop) * 0.12;
        title.style.transform = `translateY(${calm ? 0 : Math.sin(now / 900) * 4}px) scale(${size})`;
        shine.strength = pop >= 1 ? 1 : 0;

        let view = between(MOM, WIDE, easeInOut(progress(second, 0, TO_WIDE_MS)));
        view = between(view, LAST, easeInOut(progress(third, 0, 1200)));
        stage.look(view);
      },
      leave: () => 0,
    };
  },
};
