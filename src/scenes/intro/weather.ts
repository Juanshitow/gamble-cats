/** Lo que se mueve sobre las ilustraciones de la intro: lluvia, polvo bajo una lámpara, destellos, monedas y fichas. */
import type { Rng } from '../../core/rng';
import { PICTURE, type Rect } from './stage';

/** Se dibujan a la mitad y se agrandan: son manchas suaves y así cuestan cuatro veces menos. */
const SHRINK = 2;
const DROPS = 120;
const RINGS = 14;
const MOTES = 26;

const range = (rng: Rng, min: number, max: number): number => min + rng.next() * (max - min);

/** Algo que se dibuja en el aire. */
interface Floating {
  /** Si ahora no hay nada que ver, no se dibuja. */
  readonly visible?: boolean;
  draw(ctx: CanvasRenderingContext2D, delta: number): void;
}

/** El lienzo de una página: uno solo para todo lo que flota, porque cada lienzo extra cuesta en cada cuadro. */
export class Air {
  readonly el = document.createElement('canvas');
  private readonly ctx = this.el.getContext('2d');
  private readonly things: readonly Floating[];
  private clean = true;

  constructor(...things: Floating[]) {
    this.things = things;
    this.el.width = PICTURE.w / SHRINK;
    this.el.height = PICTURE.h / SHRINK;
    this.el.style.width = `${PICTURE.w}px`;
  }

  update(delta: number): void {
    const { ctx } = this;
    const seen = this.things.filter((t) => t.visible ?? true);
    if (!ctx || (this.clean && seen.length === 0)) return;
    // Un lienzo vacío también cuesta: el navegador lo mezcla igual.
    this.el.style.visibility = seen.length > 0 ? 'visible' : 'hidden';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.el.width, this.el.height);
    ctx.scale(1 / SHRINK, 1 / SHRINK);
    for (const t of seen) t.draw(ctx, delta);
    this.clean = seen.length === 0;
  }
}

/** Gotas inclinadas, más largas y claras cuanto más cerca, y anillos donde caen en el piso. */
export class Rain implements Floating {
  private readonly drops: { x: number; y: number; near: number }[];
  private readonly rings: { x: number; y: number; age: number }[];

  constructor(
    private readonly rng: Rng,
    private readonly puddles: readonly Rect[],
  ) {
    this.drops = Array.from({ length: DROPS }, () => ({
      x: range(rng, 0, PICTURE.w + 200),
      y: range(rng, 0, PICTURE.h),
      near: rng.next(),
    }));
    this.rings = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, age: 1 + rng.next() }));
  }

  draw(ctx: CanvasRenderingContext2D, delta: number): void {
    const { rng } = this;
    const s = delta / 1000;
    ctx.lineCap = 'round';
    for (const d of this.drops) {
      d.y += s * (1200 + d.near * 700);
      d.x -= s * (185 + d.near * 110);
      if (d.y > PICTURE.h) {
        d.y = -70;
        d.x = range(rng, 0, PICTURE.w + 200);
      }
      const length = 26 + d.near * 38;
      ctx.strokeStyle = `rgba(200, 222, 255, ${0.14 + d.near * 0.28})`;
      ctx.lineWidth = 1.6 + d.near * 1.4;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - length * 0.155, d.y + length);
      ctx.stroke();
    }
    for (const r of this.rings) {
      r.age += delta / 520;
      if (r.age > 1) {
        const p = rng.pick(this.puddles);
        r.age = -rng.next();
        r.x = range(rng, p.x, p.x + p.w);
        r.y = range(rng, p.y, p.y + p.h);
      }
      if (r.age <= 0) continue;
      ctx.strokeStyle = `rgba(215, 232, 255, ${0.6 * (1 - r.age)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 5 + r.age * 21, 2 + r.age * 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** Polvo que flota despacio y brilla cuando le da la luz. */
export class Motes implements Floating {
  private readonly motes: { x: number; y: number; size: number; phase: number }[];

  constructor(
    rng: Rng,
    private readonly beam: Rect,
  ) {
    this.motes = Array.from({ length: MOTES }, () => ({
      x: range(rng, beam.x, beam.x + beam.w),
      y: range(rng, beam.y, beam.y + beam.h),
      size: range(rng, 1.4, 3.4),
      phase: range(rng, 0, Math.PI * 2),
    }));
  }

  draw(ctx: CanvasRenderingContext2D, delta: number): void {
    const { beam } = this;
    for (const m of this.motes) {
      m.phase += delta / 1400;
      m.y -= (delta / 1000) * (5 + m.size * 3);
      m.x += Math.sin(m.phase) * 0.25;
      if (m.y < beam.y) m.y = beam.y + beam.h;
      // Aparece y se apaga en los bordes del haz.
      const inside = Math.min(1, (m.y - beam.y) / 60, (beam.y + beam.h - m.y) / 60);
      const glow = 0.5 + 0.5 * Math.sin(m.phase * 2.3);
      ctx.fillStyle = `rgba(255, 226, 160, ${0.55 * glow * Math.max(0, inside)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Las puntas y los valles de un destello, en orden: en los valles va casi hasta el centro. */
const STAR = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
] as const;

/** Destellos de cuatro puntas que se prenden y se apagan en los lugares que brillan (la araña, las monedas). */
export class Glints implements Floating {
  /** 0 = ninguno, 1 = todos: para que empiecen cuando hay algo que brille. */
  strength = 1;

  get visible(): boolean {
    return this.strength > 0;
  }

  private readonly glints: { x: number; y: number; size: number; age: number; ms: number }[];

  constructor(
    private readonly rng: Rng,
    private readonly places: readonly Rect[],
    count: number,
  ) {
    this.glints = Array.from({ length: count }, () => ({
      ...this.fresh(),
      age: rng.next(),
    }));
  }

  private fresh(): { x: number; y: number; size: number; age: number; ms: number } {
    const { rng } = this;
    const r = rng.pick(this.places);
    return {
      x: range(rng, r.x, r.x + r.w),
      y: range(rng, r.y, r.y + r.h),
      size: range(rng, 13, 30),
      age: 0,
      ms: range(rng, 700, 1500),
    };
  }

  draw(ctx: CanvasRenderingContext2D, delta: number): void {
    this.glints.forEach((g, i) => {
      g.age += delta / g.ms;
      if (g.age >= 1) this.glints[i] = this.fresh();
      const glow = Math.sin(Math.PI * Math.min(1, g.age)) * this.strength;
      const size = g.size * (0.4 + 0.6 * glow);
      const thin = size * 0.13;
      ctx.fillStyle = `rgba(255, 246, 208, ${0.9 * glow})`;
      ctx.beginPath();
      for (const [x, y] of STAR)
        ctx.lineTo(g.x + x * (y === 0 ? size : thin), g.y + y * (x === 0 ? size : thin));
      ctx.fill();
    });
  }
}

export type Thing = 'coin' | 'chip';
/** Relleno, sombra del canto y muescas. */
const CHIP_COLORS = [
  ['#c02c3c', '#7d1828'],
  ['#7a48ae', '#4a2a72'],
  ['#e0a22e', '#94621a'],
] as const;
const INK = '#2a1420';
const CREAM = '#f6ead2';
/** De canto a de frente, cuántas inclinaciones distintas. */
const TURNS = 10;
const GRAVITY = 2600;

interface Flying {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  turn: number;
  tilt: number;
  color: (typeof CHIP_COLORS)[number];
  wait: number;
  bounced: boolean;
}

/** Monedas o fichas que caen dando vueltas, rebotan una vez donde tocan y desaparecen en la pila. */
export class Falling implements Floating {
  /** Mientras está prendido, las que ya cayeron vuelven a salir de arriba. */
  on = false;
  private readonly things: Flying[];
  /** Cada color en cada inclinación, ya dibujado: en cada cuadro solo se estampan. */
  private readonly stamps = new Map<string, HTMLCanvasElement>();

  get visible(): boolean {
    return this.on || this.things.some((f) => f.wait <= 0);
  }

  constructor(
    private readonly rng: Rng,
    private readonly what: Thing,
    count: number,
    /** De dónde salen. */
    private readonly from: Rect,
    /** A qué altura cae algo en esa columna. */
    private readonly ground: (x: number) => number,
    private readonly radius: number,
  ) {
    this.things = Array.from({ length: count }, (_, i) => ({
      ...this.fresh(),
      wait: (i / count) * 1100,
    }));
  }

  private fresh(): Flying {
    const { rng, from } = this;
    return {
      x: range(rng, from.x, from.x + from.w),
      y: range(rng, from.y, from.y + from.h),
      vx: range(rng, -60, 60),
      vy: range(rng, 60, 420),
      spin: range(rng, 0, Math.PI * 2),
      turn: range(rng, 5, 11),
      tilt: range(rng, -0.6, 0.6),
      color: rng.pick(CHIP_COLORS),
      wait: range(rng, 0, 900),
      bounced: false,
    };
  }

  draw(ctx: CanvasRenderingContext2D, delta: number): void {
    const s = delta / 1000;
    this.things.forEach((f, i) => {
      if (f.wait > 0) {
        if (this.on) f.wait -= delta;
        return;
      }
      f.vy += GRAVITY * s;
      f.x += f.vx * s;
      f.y += f.vy * s;
      f.spin += f.turn * s;
      const floor = this.ground(f.x);
      if (f.y > floor && f.vy > 0) {
        if (f.bounced) {
          this.things[i] = this.fresh();
          return;
        }
        f.bounced = true;
        f.y = floor;
        f.vy = -range(this.rng, 280, 480);
        f.vx *= 2;
      }
      this.paint(ctx, f);
    });
  }

  private paint(ctx: CanvasRenderingContext2D, f: Flying): void {
    const turned = Math.round(Math.abs(Math.cos(f.spin)) * TURNS);
    const key = `${f.color[0]}${turned}`;
    let stamp = this.stamps.get(key);
    if (!stamp) {
      stamp = this.stamp(f.color, Math.max(0.12, turned / TURNS));
      this.stamps.set(key, stamp);
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.tilt);
    ctx.drawImage(stamp, -stamp.width / 2, -stamp.height / 2);
    ctx.restore();
  }

  private stamp([color, shade]: Flying['color'], squash: number): HTMLCanvasElement {
    const r = this.radius;
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = Math.ceil(r * 2.8);
    const ctx = stamp.getContext('2d');
    if (!ctx) return stamp;
    ctx.translate(stamp.width / 2, stamp.height / 2);
    const coin = this.what === 'coin';
    const [fill, dark] = coin ? (['#f4c33c', '#b97a1c'] as const) : [color, shade];
    const disc = (radius: number, y: number, paint: string, stroke = false): void => {
      ctx.beginPath();
      ctx.ellipse(0, y, radius, radius * squash, 0, 0, Math.PI * 2);
      ctx.fillStyle = paint;
      ctx.fill();
      if (!stroke) return;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      ctx.stroke();
    };
    // El canto se ve más cuanto más de costado está.
    disc(r, r * 0.26 * (1 - squash * 0.5), dark, true);
    disc(r, 0, fill, true);
    if (coin) {
      disc(r * 0.74, 0, '#ffe28a');
      return stamp;
    }
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = r * 0.24;
    ctx.setLineDash([r * 0.4, r * 0.55]);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.84, r * 0.84 * squash, 0, 0, Math.PI * 2);
    ctx.stroke();
    disc(r * 0.56, 0, CREAM);
    return stamp;
  }
}
