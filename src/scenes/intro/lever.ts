/**
 * Página 3: la palanca. Tu patita la baja y los rodillos giran hasta que haces click: cada click frena uno, y cae un siete.
 * Con el tercero la máquina abre los ojos y salen las monedas.
 */
import { sfx } from '../../audio';
import type { Rng } from '../../core/rng';
import { effectsReduced } from '../../fx/effects';
import {
  between,
  easeInOut,
  easeOut,
  fade,
  progress,
  show,
  type IntroPageDef,
  type View,
} from './page';
import { Air, Falling, Glints } from './weather';

// ---- La palanca (ms desde que se abre la página)
const REACH = { at: 500, ms: 800 } as const;
const PULL = { at: 1450, ms: 260 } as const;
const LET_GO = { at: 2050, ms: 650 } as const;
/** La bola arriba y abajo, y la bisagra de la que cuelga la vara. */
const BALL_UP = { x: 1444, y: 517 } as const;
const BALL_DOWN = { x: 1477, y: 905 } as const;
const HINGE = { x: 1396, y: 795 } as const;

// ---- Los rodillos
const CELL = 176;
const SYMBOLS = 6;
const WINDOWS = [
  { x: 592, y: 430, w: 190, h: 291 },
  { x: 797, y: 430, w: 190, h: 291 },
  { x: 1010, y: 430, w: 190, h: 291 },
] as const;
/** Casilleros por ms. */
const SPEED = 0.017;
const STOP = { at: 60, ms: 540, more: 3 } as const;
const SPIN_SOUND_EVERY = 210;

// ---- El premio (ms desde que se frena el último)
const PRIZE_AT = STOP.at + STOP.ms + 150;
const PILE_MS = 900;
/** El borde de la bandeja: de ahí crece la pila. */
const TRAY = { x: 897, y: 893 } as const;

const FACE: View = { x: 896, y: 436, zoom: 1 };
const WHOLE: View = { x: 896, y: 580, zoom: 1 };
const REELS: View = { x: 896, y: 576, zoom: 1.5 };

class Reel {
  private pos: number;
  private stop: { from: number; to: number } | null = null;

  constructor(
    private readonly sharp: HTMLElement,
    private readonly fast: HTMLElement,
    private readonly height: number,
    rng: Rng,
  ) {
    this.pos = rng.int(1, SYMBOLS - 1);
  }

  /** `stopping`: ms desde que lo frenaron, o negativo si sigue girando. */
  update(delta: number, spinning: boolean, stopping: number): void {
    let blurred = spinning;
    if (stopping >= STOP.at) {
      // Da las vueltas que le faltan hasta un siete (el casillero 0), se pasa un poquito y vuelve.
      this.stop ??= {
        from: this.pos,
        to: Math.ceil((this.pos + STOP.more) / SYMBOLS) * SYMBOLS,
      };
      const t = progress(stopping, STOP.at, STOP.ms);
      const { from, to } = this.stop;
      this.pos = from + (to - from) * overshoot(t);
      blurred = t < 0.35;
    } else if (spinning) this.pos += SPEED * delta;
    const cell = SYMBOLS - (this.pos % SYMBOLS);
    const y = this.height / 2 - (1 + (cell % SYMBOLS) + 0.5) * CELL;
    show(this.sharp, !blurred);
    show(this.fast, blurred);
    this.sharp.style.transform = this.fast.style.transform = `translateY(${y}px)`;
  }
}

function overshoot(t: number): number {
  const [a, b] = [1.35, 2.35];
  return 1 + b * (t - 1) ** 3 + a * (t - 1) ** 2;
}

/** Cuánto bajó la palanca (0 a 1): baja de un tirón, y al soltarla vuelve con un rebote. */
function pulledAt(now: number): number {
  if (now < LET_GO.at) return progress(now, PULL.at, PULL.ms) ** 2;
  const t = progress(now, LET_GO.at, LET_GO.ms);
  return Math.cos(t * Math.PI * 2.5) * (1 - t) ** 2;
}

export const lever: IntroPageDef<'lever'> = {
  settle: [2700, 900, 900, 2600],
  build(stage, rng) {
    stage.layer('machine');
    const lit = stage.layer('lit', 'transition:opacity 160ms');
    const bulbs = [stage.layer('off1'), stage.layer('off2')];
    const reels = WINDOWS.map((r) => {
      const fade =
        'linear-gradient(transparent, rgba(0,0,0,.75) 14%, #000 30%, #000 70%, rgba(0,0,0,.75) 86%, transparent)';
      const slot = stage.box(`overflow:hidden;-webkit-mask-image:${fade};mask-image:${fade}`, r);
      const strip = (id: 'reel' | 'reel_fast'): HTMLElement =>
        stage.layer(id, 'will-change:transform', slot);
      return new Reel(strip('reel'), strip('reel_fast'), r.h, rng);
    });
    const coins = stage.layer('coins', 'will-change:transform');
    const glow = stage.light(
      { x: 897, y: 800, rx: 620, ry: 360 },
      'rgba(255,214,110,.42), rgba(255,180,60,.14) 55%, transparent',
    );
    const rain = new Falling(
      rng,
      'coin',
      34,
      { x: 470, y: -160, w: 860, h: 120 },
      (x) => 800 + Math.abs(x - TRAY.x) * 0.3,
      27,
    );
    const glints = new Glints(rng, [{ x: 640, y: 710, w: 520, h: 150 }], 8);
    const air = new Air(rain, glints);
    stage.add(air.el);
    const rod = stage.layer('rod', 'will-change:transform');
    const ball = stage.layer('ball', 'will-change:transform');
    const arm = stage.layer('arm', 'will-change:transform');
    /** Los puntos fijos de cada pieza, medidos desde su esquina. */
    const pivot = (el: HTMLElement, at: { x: number; y: number }): void => {
      el.style.transformOrigin = `${at.x - parseFloat(el.style.left)}px ${at.y - parseFloat(el.style.top)}px`;
    };
    pivot(rod, HINGE);
    pivot(ball, BALL_UP);
    pivot(arm, BALL_UP);
    pivot(coins, TRAY);

    let pulled = false;
    let nextSpin = 0;
    let stopped = 0;
    let won = false;

    return {
      update(now, delta, step, since) {
        /** Los ms desde que empezó un paso: -1 si no llegó, y ya terminado si pasó. */
        const from = (n: number): number => (step > n ? Infinity : step === n ? since : -1);

        // La palanca: la vara sigue a la bola, y se ve corta cuando apunta hacia ti.
        const down = pulledAt(now);
        const at = {
          x: BALL_UP.x + (BALL_DOWN.x - BALL_UP.x) * down + Math.sin(Math.PI * down) * 26,
          y: BALL_UP.y + (BALL_DOWN.y - BALL_UP.y) * down,
        };
        const [dx, dy] = [at.x - HINGE.x, at.y - HINGE.y];
        const [ux, uy] = [BALL_UP.x - HINGE.x, BALL_UP.y - HINGE.y];
        const rest = Math.atan2(uy, ux);
        rod.style.transform = `rotate(${Math.atan2(dy, dx)}rad) scaleX(${Math.hypot(dx, dy) / Math.hypot(ux, uy)}) rotate(${-rest}rad)`;
        const near = 1 + Math.sin(Math.PI * Math.min(1, Math.max(0, down))) * 0.12;
        ball.style.transform = `translate(${at.x - BALL_UP.x}px, ${at.y - BALL_UP.y}px) scale(${near})`;
        // Tu patita llega desde la derecha, la baja y se va por donde vino.
        const away = 1 - easeOut(progress(now, REACH.at, REACH.ms));
        const gone = progress(now, LET_GO.at - 120, 520) ** 2;
        const held = now < LET_GO.at ? down : 1;
        arm.style.transform = `translate(${(BALL_DOWN.x - BALL_UP.x) * held + (away + gone) * 520}px, ${(BALL_DOWN.y - BALL_UP.y) * held + away * 330 + gone * 160}px) rotate(${-26 * held}deg)`;
        if (!pulled && now >= PULL.at) {
          pulled = true;
          sfx().play('slots_lever', { vary: false });
        }

        const spinning = now >= PULL.at + PULL.ms;
        reels.forEach((reel, i) => {
          const stopping = from(i + 1);
          reel.update(delta, spinning, stopping);
          if (stopped === i && stopping >= STOP.at + STOP.ms * 0.55) {
            stopped++;
            sfx().play('reel_stop', { pitch: 1 + i * 0.12, vary: false });
          }
        });
        if (spinning && stopped < reels.length && now >= nextSpin) {
          nextSpin = now + SPIN_SOUND_EVERY;
          sfx().play('slots_spin', { volume: 0.55 });
        }

        const prize = from(3) - PRIZE_AT;
        if (!won && prize >= 0) {
          won = true;
          sfx().play('slots_jackpot', { vary: false });
          sfx().play('coins_many', { volume: 0.8 });
        }
        lit.style.opacity = prize >= 0 ? '1' : '0';
        fade(glow, progress(prize, 0, 200));
        const calm = effectsReduced();
        const turn = calm ? -1 : Math.floor(now / (prize >= 0 ? 150 : 420)) % 2;
        bulbs.forEach((el, i) => show(el, i === turn));
        const pile = easeOut(progress(prize, 0, PILE_MS));
        show(coins, pile > 0);
        coins.style.transform = `scale(${0.6 + 0.4 * pile}, ${pile})`;
        rain.on = prize >= 0 && prize < 2600;
        glints.strength = progress(prize, 500, 600);
        air.update(delta);

        const toReels = easeInOut(progress(from(1), 0, 900));
        const toPrize = easeInOut(progress(from(3), STOP.at + STOP.ms, 700));
        let view = between(FACE, WHOLE, easeInOut(progress(now, 350, 1200)));
        view = between(between(view, REELS, toReels), WHOLE, toPrize);
        if (calm) view = step === 0 || prize >= 0 ? WHOLE : REELS;
        stage.look(view);
      },
      leave: () => 0,
    };
  },
};
