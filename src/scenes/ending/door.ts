/**
 * Final, página 4: la puerta. La llave entra en la cerradura y gira; la puerta se abre y la mañana inunda el casino; Mamá y los gatitos
 * salen en fila, uno detrás del otro, y al pasar sales tú.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  between,
  easeInOut,
  easeOut,
  fade,
  progress,
  pulse,
  show,
  type StoryPageDef,
  type View,
} from '../intro/page';
import { Air, Motes } from '../intro/weather';

// ---- Paso 1: la llave llega, entra y gira
const COME = { at: 400, ms: 950 } as const;
const ENTER = { at: 1550, ms: 420 } as const;
const TURN = { at: 2250, ms: 480 } as const;
// ---- Paso 2: se abre (ms desde que empieza el paso, igual que los de abajo)
const OPEN = { at: 500, ms: 900 } as const;
// ---- Paso 3: la cámara se aleja y salen
const TO_WIDE_MS = 1500;
const WALK = { at: 300, ms: 5600 } as const;
const LEAVE_MS = 1300;

const LOCK: View = { x: 452, y: 522, zoom: 2.7 };
const DOOR: View = { x: 500, y: 540, zoom: 1.7 };
const WIDE: View = { x: 896, y: 540, zoom: 1.08 };
const OUT: View = { x: 452, y: 530, zoom: 4 };

/** La cerradura y la llave están dibujadas al triple. */
const PLATE = 1 / 3;
const KEY = 0.68 / 3;
/** El agujero en la puerta, y dónde está en el dibujo de la chapa. */
const KEYHOLE = { x: 452, y: 535 } as const;
const HOLE_AT = { x: 36 * 3, y: 42 * 3 } as const;
/** El centro de la cabeza de la llave, y la punta del tallo. */
const HEAD_AT = { x: 34 * 3, y: 32 * 3 } as const;
const TIP_AT = { x: 14 * 3, y: 93 * 3 } as const;
/** Del centro de la cabeza a la punta, con la llave derecha; y cuánto se ve de eso cuando ya apunta a la puerta. */
const KEY_LENGTH = 78;
const POINTING = 0.5;
/** Lo que se ve del tallo: termina en el agujero, así lo que ya entró no se ve. */
const OUTSIDE = { x: 352, y: 250, w: 300, h: 299 } as const;
/** El umbral: hacia ahí caminan, y ahí se pierden en la luz. */
const SILL = { x: 452, y: 664 } as const;
/** En fila, del primero al último: dónde pisa cada uno en el dibujo. */
const WALKERS = [
  { id: 'orange', feet: { x: 705, y: 724 }, step: 300 },
  { id: 'black', feet: { x: 898, y: 724 }, step: 320 },
  { id: 'grey', feet: { x: 1090, y: 724 }, step: 290 },
  { id: 'mom', feet: { x: 1312, y: 728 }, step: 430 },
  { id: 'cream', feet: { x: 1522, y: 724 }, step: 280 },
] as const;
/** Cuánto camina la fila entera: hasta que el último cruza la puerta. */
const DISTANCE = 1190;
/** Desde acá empiezan a subir hacia el umbral. */
const TURN_X = 700;
const BEAM = { x: 330, y: 380, w: 420, h: 440 } as const;

export const door: StoryPageDef<'door'> = {
  settle: [2700, 1900, 6100],
  build(stage, rng) {
    stage.layer('casino');
    const glow = stage.light(
      { x: 455, y: 560, rx: 620, ry: 520 },
      'rgba(255,232,170,.5), rgba(255,205,120,.2) 50%, transparent',
    );
    const walkers = WALKERS.map((w) => {
      const place = { x: w.feet.x - 120, y: w.feet.y - 215, w: 240, h: 240 };
      const body = stage.box('will-change:transform,opacity;transform-origin:120px 215px', place);
      const shade = document.createElement('div');
      const wide = w.id === 'mom' ? 100 : 78;
      shade.style.cssText = `left:${120 - wide}px;top:201px;width:${wide * 2}px;height:26px;background:radial-gradient(closest-side, rgba(4,24,14,.55), transparent)`;
      body.append(shade);
      const css = 'will-change:transform;transform-origin:50% 100%';
      const img = stage.layer(w.id, css, body, place);
      return { ...w, body, img };
    });
    const shut = stage.layer('shut', 'will-change:opacity,transform');
    const motes = new Air(new Motes(rng, BEAM));
    stage.add(motes.el);
    const piece = 'will-change:transform,opacity;transform-origin:0 0';
    const lock = stage.layer('lock', piece);
    const outside = stage.box('overflow:hidden', OUTSIDE);
    const stem = stage.layer('key_stem', piece, outside);
    const head = stage.layer('key_head', piece);
    const flood = stage.light(
      { x: 455, y: 530, rx: 900, ry: 760 },
      'rgba(255,250,230,1) 18%, rgba(255,238,190,.92) 45%, rgba(255,226,160,.6)',
    );

    let clock = 0;
    let leftAt: number | null = null;
    let clicks = 0;
    let opened = false;

    return {
      update(now, delta, step, since) {
        clock = now;
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);
        const [first, second, third] = [from(0), from(1), from(2)];
        const calm = effectsReduced();
        motes.update(delta);

        // La llave: baja hasta la cerradura, apunta hacia adentro (el tallo se acorta) y se mete hasta la cabeza.
        const come = easeOut(progress(first, COME.at, COME.ms));
        const enter = easeInOut(progress(first, ENTER.at, ENTER.ms));
        const turn = easeInOut(progress(first, TURN.at, TURN.ms));
        const swing = easeInOut(progress(second, OPEN.at, OPEN.ms));
        const near = 1.45 - 0.25 * come - 0.2 * enter;
        const length = KEY_LENGTH * (1 - (1 - POINTING) * come) * near;
        const tip = {
          x: KEYHOLE.x + (1 - come) * 110,
          y: KEYHOLE.y - (1 - come) * 130 + enter * length,
        };
        const face = { x: tip.x, y: tip.y - length };
        const k = KEY * near;
        const tall = (length / KEY_LENGTH) * KEY * 1.25;
        for (const el of [stem, head]) show(el, come > 0 && swing < 0.5);
        stem.style.transform = `translate(${tip.x - OUTSIDE.x - TIP_AT.x * k}px, ${tip.y - OUTSIDE.y - TIP_AT.y * tall}px) scale(${k}, ${tall})`;
        head.style.transform = `translate(${face.x}px, ${face.y}px) scale(${k}) rotate(${90 * turn}deg) translate(${-HEAD_AT.x}px, ${-HEAD_AT.y}px)`;
        const click = turn >= 1 ? 2 : enter >= 1 ? 1 : 0;
        if (click > clicks) {
          clicks = click;
          sfx().play('lock_close', { pitch: click === 1 ? 1.5 : 1.1, vary: false });
        }
        if (swing > 0 && !opened) {
          opened = true;
          sfx().play('curtain', { pitch: 0.7, vary: false });
          sfx().play('level_up', { pitch: 0.75, volume: 0.6, vary: false });
        }

        // La luz lo tapa todo un momento, y al bajar la puerta ya está abierta.
        const rattle = first > TURN.at && first < TURN.at + 700 ? Math.sin(now / 16) * 1.5 : 0;
        fade(shut, swing < 0.5 ? 1 : 0);
        shut.style.transform = `translateX(${calm ? 0 : rattle}px)`;
        show(lock, swing < 0.5);
        lock.style.transform = `translate(${KEYHOLE.x - HOLE_AT.x * PLATE + (calm ? 0 : rattle)}px, ${KEYHOLE.y - HOLE_AT.y * PLATE}px) scale(${PLATE})`;
        const gone = leftAt === null ? 0 : progress(now, leftAt, LEAVE_MS);
        const burst = swing < 0.5 ? easeOut(swing * 2) : 1 - easeInOut(progress(swing, 0.5, 0.5));
        fade(flood, Math.max(burst, easeInOut(progress(gone, 0.3, 0.7))));
        fade(glow, swing < 0.5 ? 0 : calm ? 0.8 : 0.7 + 0.3 * pulse(now, 3200));
        fade(motes.el, swing < 0.5 ? 0 : 1);

        // Todos caminan a la vez; el que llega al umbral se achica y se pierde en la luz.
        const walked = progress(third, WALK.at, WALK.ms) * DISTANCE;
        for (const w of walkers) {
          const at = w.feet.x + 60 - walked;
          const near = progress(TURN_X - at, 0, TURN_X - SILL.x);
          const out = progress(near, 0.8, 0.2);
          show(w.body, third >= 0 && out < 1);
          w.body.style.opacity = String(1 - out);
          const lift = (SILL.y - w.feet.y) * easeInOut(near);
          w.body.style.transform = `translate(${at - w.feet.x}px, ${lift}px) scale(${1 - near * 0.18})`;
          const stride = (now / w.step) * Math.PI;
          const moving = walked > 0 && walked < DISTANCE ? 1 : 0;
          w.img.style.transform = `translateY(${-Math.abs(Math.sin(stride)) * 6 * moving}px) rotate(${Math.sin(stride) * 1.6 * moving}deg)`;
        }

        let view = between(LOCK, DOOR, easeInOut(progress(second, OPEN.at, 1500)));
        view = between(view, WIDE, easeInOut(progress(third, 0, TO_WIDE_MS)));
        if (calm) view = step === 0 ? LOCK : step === 1 ? DOOR : WIDE;
        else if (gone > 0) view = between(view, OUT, easeInOut(gone));
        stage.look(view);
      },
      leave() {
        leftAt = clock;
        return LEAVE_MS;
      },
    };
  },
};
