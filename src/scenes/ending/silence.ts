/**
 * Final, página 3: todos lo ven. La cámara pasa por las caras de los invitados, que esta vez no aplauden; el Barón se
 * encoge hasta quedar como el más chico del salón; y se le cae la llave.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  between,
  easeInOut,
  fade,
  progress,
  pulse,
  show,
  type StoryPageDef,
  type View,
} from '../intro/page';
import { Air, Glints } from '../intro/weather';

// ---- Paso 1: de izquierda a derecha, sin apuro
const PAN = { at: 500, ms: 3600 } as const;
// ---- Paso 2 (ms desde que empieza, igual que los de abajo)
const TO_BARON_MS = 1200;
const SHRINK = { at: 1000, ms: 1500 } as const;
// ---- Paso 3
const TO_KEY_MS = 1000;
const DROP = { at: 700, ms: 480 } as const;
const BOUNCE = { ms: 260, up: 46 } as const;

const LEFT: View = { x: 420, y: 370, zoom: 1.75 };
const RIGHT: View = { x: 1370, y: 370, zoom: 1.75 };
const BARON: View = { x: 895, y: 610, zoom: 1.3 };
const KEY: View = { x: 960, y: 790, zoom: 1.75 };

/** Dónde pisa: se encoge hacia ahí. */
const FEET = { x: 895, y: 888 } as const;
const BIG = 1.3;
/** De dónde se suelta la llave (sus patas), contado desde donde queda. */
const HANDS = { x: -112, y: -290, turn: -420 } as const;
const CHANDELIER = [
  { x: 760, y: 130, w: 270, h: 130 },
  { x: 845, y: 40, w: 100, h: 250 },
] as const;
const ON_KEY = [{ x: 915, y: 885, w: 180, h: 80 }] as const;

export const silence: StoryPageDef<'silence'> = {
  settle: [4300, 2700, 2300],
  build(stage, rng) {
    stage.layer('room');
    // Dibujado más grande tapa justo al de abajo, que ya es el chiquito.
    const baron = stage.layer(
      'baron',
      `will-change:transform;transform-origin:${FEET.x - 720}px ${FEET.y - 415}px`,
    );
    const glow = stage.light(
      { x: 897, y: 190, rx: 560, ry: 420 },
      'rgba(255,222,140,.26), rgba(255,190,90,.1) 55%, transparent',
    );
    const key = stage.layer('key', 'will-change:transform;transform-origin:50% 50%');
    // El salón se apaga alrededor del Barón: todos lo miran a él.
    const hush = stage.light(
      { x: 895, y: 650, rx: 560, ry: 520 },
      'rgba(12,4,20,0) 40%, rgba(12,4,20,.62)',
    );
    const [onLamp, onKey] = [new Glints(rng, CHANDELIER, 6), new Glints(rng, ON_KEY, 2)];
    const air = new Air(onLamp, onKey);
    stage.add(air.el);
    let sighed = false;
    let hits = 0;

    return {
      update(now, delta, step, since) {
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [first, second, third] = [from(0), from(1), from(2)];
        const calm = effectsReduced();
        const down = third - DROP.at;
        onKey.strength = progress(down, DROP.ms + BOUNCE.ms, 300);
        air.update(delta);
        const quiet = easeInOut(progress(second, 200, 1200));
        onLamp.strength = 1 - quiet;
        fade(glow, (calm ? 0.8 : 0.65 + 0.35 * pulse(now, 2600)) * (1 - quiet));
        fade(hush, quiet);

        const t = easeInOut(progress(second, SHRINK.at, SHRINK.ms));
        if (t > 0 && !sighed) {
          sighed = true;
          sfx().play('candle_out', { pitch: 0.8, volume: 0.8, vary: false });
        }
        show(baron, t < 1);
        baron.style.transform = `scale(${BIG + (1 - BIG) * t})`;

        // Cae girando, rebota una vez y queda.
        const fall = progress(down, 0, DROP.ms);
        const hop = progress(down, DROP.ms, BOUNCE.ms);
        show(key, fall > 0);
        const left = 1 - fall * fall;
        const up = Math.sin(Math.PI * hop) * BOUNCE.up;
        key.style.transform = `translate(${HANDS.x * (1 - fall)}px, ${HANDS.y * left - up}px) rotate(${HANDS.turn * (1 - fall) + Math.sin(Math.PI * hop) * 9}deg) scale(${0.6 + 0.4 * fall})`;
        const hit = hop >= 1 ? 2 : fall >= 1 ? 1 : 0;
        if (hit > hits) {
          hits = hit;
          sfx().play('chip_drop', { pitch: hit === 1 ? 1.5 : 1.8, volume: 1 / hit, vary: false });
          sfx().play('coin', { pitch: 0.7, volume: 0.5 / hit, vary: false });
        }

        let view = between(LEFT, RIGHT, easeInOut(progress(first, PAN.at, PAN.ms)));
        view = between(view, BARON, easeInOut(progress(second, 0, TO_BARON_MS)));
        view = between(view, KEY, easeInOut(progress(third, 0, TO_KEY_MS)));
        stage.look(view);
      },
      leave: () => 0,
    };
  },
};
