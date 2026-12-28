/**
 * Final, página 5: la calle. Escampa; el edificio cierra los ojos, se apaga el neón y sale el sol; y el retrato del Barón se
 * descuelga de la pared.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  between,
  easeInOut,
  fade,
  progress,
  show,
  type StoryPageDef,
  type View,
} from '../intro/page';
import { Air, Glints, Rain } from '../intro/weather';

// ---- Paso 1: la lluvia se va de a poco
const DRY = { at: 900, ms: 2200 } as const;
// ---- Paso 2: los párpados, el sol y el retrato (ms desde que empieza el paso)
const LIDS = { at: 400, ms: 1100 } as const;
const SIGN_OFF_AT = 1500;
const SUNRISE = { at: 1400, ms: 2600 } as const;
/** Se suelta de un clavo, queda colgando y se cae. */
const HANG = { at: 4300, ms: 420 } as const;
const FALL = { at: 5150, ms: 420 } as const;
const BIRDS_EVERY = 2600;

const WIDE: View = { x: 896, y: 520, zoom: 1 };
const CLOSER: View = { x: 830, y: 468, zoom: 1.1 };
const DOOR = { x: 669, y: 528, w: 458, h: 307 } as const;
const PUDDLES = [
  { x: 60, y: 850, w: 340, h: 70 },
  { x: 450, y: 850, w: 130, h: 30 },
  { x: 1310, y: 850, w: 380, h: 70 },
] as const;
/** Lo que brilla al sol: los vidrios de arriba y los faroles. */
const SHINY = [
  { x: 440, y: 20, w: 120, h: 180 },
  { x: 1220, y: 20, w: 120, h: 180 },
  { x: 120, y: 240, w: 100, h: 90 },
  { x: 1570, y: 240, w: 100, h: 90 },
] as const;

export const dawn: StoryPageDef<'dawn'> = {
  settle: [2600, 5900],
  build(stage, rng) {
    const way = stage.box('overflow:hidden', DOOR);
    stage.layer('hall', '', way, DOOR);
    const night = [stage.layer('street'), stage.layer('floor_lit'), way];
    const lids = stage.layer('lids');
    const signOff = stage.layer('sign_off');
    const day = stage.layer('day', 'will-change:opacity');
    const portrait = stage.layer(
      'portrait',
      'will-change:transform,opacity;transform-origin:14px 14px',
    );
    const sun = stage.light(
      { x: 1700, y: 60, rx: 1500, ry: 900 },
      'rgba(255,226,160,.42), rgba(255,190,130,.14) 55%, transparent',
    );
    // Dos lienzos, pero nunca a la vez: cuando sale el sol la lluvia ya se escondió.
    const wet = new Air(new Rain(rng, PUDDLES));
    const shine = new Glints(rng, SHINY, 5);
    const bright = new Air(shine);
    stage.add(wet.el);
    stage.add(bright.el);
    let nextRain = 0;
    let nextBirds = 0;
    let slipped = false;
    let crashed = false;
    let off = false;

    return {
      update(now, delta, step, since) {
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [first, second] = [from(0), from(1)];
        const calm = effectsReduced();
        const wetness = 1 - easeInOut(progress(first, DRY.at, DRY.ms));
        const light = easeInOut(progress(second, SUNRISE.at, SUNRISE.ms));

        if (wetness > 0) wet.update(delta);
        fade(wet.el, wetness);
        if (now >= nextRain && wetness > 0.15) {
          nextRain = now + 1300;
          sfx().play('rain', { volume: 0.6 * wetness });
        }
        if (light > 0.5 && now >= nextBirds) {
          nextBirds = now + BIRDS_EVERY;
          sfx().play('birds', { volume: 0.7 });
        }

        // Los párpados bajan despacio, de sueño y no de susto.
        const shutting = easeInOut(progress(second, LIDS.at, LIDS.ms));
        // Ya de día, lo de abajo no se ve: se esconde para que el navegador no lo mezcle.
        for (const el of night) show(el, light < 1);
        show(lids, shutting > 0 && light < 1);
        lids.style.clipPath = `inset(0 0 ${(1 - shutting) * 100}% 0)`;
        if (second >= SIGN_OFF_AT && !off) {
          off = true;
          sfx().play('neon_buzz', { pitch: 0.8, volume: 0.6, vary: false });
        }
        show(signOff, off && light < 1);
        fade(day, light);
        fade(sun, light);
        shine.strength = calm ? 0 : light;
        bright.update(delta);

        const hang = progress(second, HANG.at, HANG.ms);
        const fall = progress(second, FALL.at, FALL.ms);
        if (hang > 0 && !slipped) {
          slipped = true;
          sfx().play('lock_close', { pitch: 1.8, volume: 0.5, vary: false });
        }
        if (fall >= 1 && !crashed) {
          crashed = true;
          sfx().play('table_thump', { volume: 0.9, vary: false });
        }
        // Colgando de una esquina se hamaca; al caer, se pierde detrás del borde de abajo.
        const sway = hang >= 1 ? Math.exp(-(second - HANG.at - HANG.ms) / 260) : 0;
        const tilt = 19 * easeInOut(hang) + Math.sin((second - HANG.at) / 70) * 6 * sway;
        portrait.style.transform = `translateY(${fall * fall * 620}px) rotate(${tilt + fall * 22}deg)`;
        fade(portrait, fall < 1 ? light : 0);

        const near = easeInOut(progress(second, 0, 5000));
        stage.look(calm ? WIDE : between(WIDE, CLOSER, near));
      },
      leave: () => 0,
    };
  },
};
