/** Lo que flota sobre las ilustraciones de la intro: la lluvia y el polvo que brilla bajo una lámpara. */
import type { Rng } from '../../core/rng';
import { PICTURE, type Rect } from './stage';

/** Se dibujan a la mitad y se agrandan: son manchas suaves y así cuestan cuatro veces menos. */
const SHRINK = 2;
const DROPS = 120;
const RINGS = 14;
const MOTES = 26;

const range = (rng: Rng, min: number, max: number): number => min + rng.next() * (max - min);

abstract class Overlay {
  readonly el = document.createElement('canvas');
  private readonly ctx = this.el.getContext('2d');

  constructor() {
    this.el.width = PICTURE.w / SHRINK;
    this.el.height = PICTURE.h / SHRINK;
    this.el.style.width = `${PICTURE.w}px`;
  }

  update(delta: number): void {
    const { ctx } = this;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.el.width, this.el.height);
    ctx.scale(1 / SHRINK, 1 / SHRINK);
    this.draw(ctx, delta);
  }

  protected abstract draw(ctx: CanvasRenderingContext2D, delta: number): void;
}

/** Gotas inclinadas, más largas y claras cuanto más cerca, y anillos donde caen en el piso. */
export class Rain extends Overlay {
  private readonly drops: { x: number; y: number; near: number }[];
  private readonly rings: { x: number; y: number; age: number }[];

  constructor(
    private readonly rng: Rng,
    private readonly puddles: readonly Rect[],
  ) {
    super();
    this.drops = Array.from({ length: DROPS }, () => ({
      x: range(rng, 0, PICTURE.w + 200),
      y: range(rng, 0, PICTURE.h),
      near: rng.next(),
    }));
    this.rings = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, age: 1 + rng.next() }));
  }

  protected draw(ctx: CanvasRenderingContext2D, delta: number): void {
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
export class Motes extends Overlay {
  private readonly motes: { x: number; y: number; size: number; phase: number }[];

  constructor(
    rng: Rng,
    private readonly beam: Rect,
  ) {
    super();
    this.motes = Array.from({ length: MOTES }, () => ({
      x: range(rng, beam.x, beam.x + beam.w),
      y: range(rng, beam.y, beam.y + beam.h),
      size: range(rng, 1.4, 3.4),
      phase: range(rng, 0, Math.PI * 2),
    }));
  }

  protected draw(ctx: CanvasRenderingContext2D, delta: number): void {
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
