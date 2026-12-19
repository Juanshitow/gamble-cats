/**
 * Cómo se mueve un rodillo de la Tragamonedas (cuentas puras, sin Phaser: tests/fx/reel.test.ts).
 *
 * `pos` es cuántos símbolos pasaron: entero = uno justo en la línea; sube siempre, y los símbolos
 * bajan. El que está en la línea es la parada `-pos` de la tira (que da la vuelta).
 *
 * Frena siempre en la parada que ya sorteó el core: como a toda velocidad los símbolos son un
 * borrón, salta al tramo final de la tira sin que se note y desde ahí recorre símbolos de verdad.
 */

/** Símbolos por segundo a toda velocidad, y cuánto tarda en llegar a ella. */
export const REEL_SPEED = 26;
const ACCEL = REEL_SPEED / 0.16;
/** El tironcito hacia atrás al arrancar (en símbolos). */
const WINDUP = 0.3;

type Ease = (k: number) => number;
/** Frena pasándose un poquito y vuelve: el golpe del rodillo al trabarse. */
const snap: Ease = (k) => 1 + 2 * (k - 1) ** 3 + (k - 1) ** 2;
/** Con `snap` pasa por la línea justo a la mitad: ahí suena el "clac". */
const SNAP_HIT = 0.5;
/** Frena de a poco: el suspenso. */
const creep: Ease = (k) => 1 - (1 - k) ** 3;

export class ReelMotion {
  pos: number;
  /** Símbolos por segundo en el último `update` (para saber si va borroso). */
  speed = 0;
  private mode: 'still' | 'spin' | 'stop' = 'still';
  private velocity = 0;
  private from = 0;
  private to = 0;
  private t = 0;
  private ms = 1;
  private ease: Ease = snap;
  private hitAt = 1;
  private landed = false;

  constructor(
    private readonly size: number,
    stop: number,
  ) {
    this.pos = this.opposite(stop);
  }

  get moving(): boolean {
    return this.mode !== 'still';
  }

  get stopping(): boolean {
    return this.mode === 'stop';
  }

  /** De parada a `pos` (entre 0 y el largo de la tira) y al revés: es la misma cuenta. */
  private opposite(n: number): number {
    const m = n % this.size;
    return m > 0 ? this.size - m : Math.abs(m);
  }

  /** La parada que está en la línea, y cuánto bajó ya hacia la siguiente (0–1). */
  get view(): { stop: number; drop: number } {
    const whole = Math.floor(this.pos);
    return { stop: this.opposite(whole), drop: this.pos - whole };
  }

  place(stop: number): void {
    this.mode = 'still';
    this.speed = 0;
    this.pos = this.opposite(stop);
  }

  start(): void {
    this.mode = 'spin';
    this.velocity = 0;
    // Una vuelta de más, para que el tironcito hacia atrás no pase de cero.
    this.pos += this.size - WINDUP;
  }

  /** Empieza a frenar: recorre los últimos `lead` símbolos en `ms` y queda en `stop`. */
  stopAt(stop: number, lead: number, ms: number, slow = false): void {
    let to = this.opposite(stop);
    while (to < this.pos + lead) to += this.size;
    this.mode = 'stop';
    this.landed = false;
    this.from = to - lead;
    this.to = to;
    this.t = 0;
    this.ms = ms;
    this.ease = slow ? creep : snap;
    this.hitAt = slow ? 1 : SNAP_HIT;
  }

  /** Si ya estaba frenando y le falta más que `ms`, termina en `ms` desde donde está. */
  hurry(ms: number): void {
    if (this.mode !== 'stop' || this.landed || this.ms - this.t <= ms) return;
    this.from = this.pos;
    this.t = 0;
    this.ms = ms;
    this.ease = creep;
    this.hitAt = 1;
  }

  /** Avanza `dt` ms. Devuelve `true` justo cuando el símbolo final llega a la línea. */
  update(dt: number): boolean {
    if (this.mode === 'still') return false;
    if (this.mode === 'spin') {
      this.velocity = Math.min(REEL_SPEED, this.velocity + (ACCEL * dt) / 1000);
      this.pos += (this.velocity * dt) / 1000;
      this.speed = this.velocity;
      return false;
    }
    const before = this.pos;
    this.t += dt;
    const k = Math.min(1, this.t / this.ms);
    this.pos = this.from + (this.to - this.from) * this.ease(k);
    this.speed = (Math.abs(this.pos - before) * 1000) / Math.max(1, dt);
    const hit = !this.landed && k >= this.hitAt;
    if (hit) this.landed = true;
    if (k >= 1) {
      this.mode = 'still';
      this.speed = 0;
      this.pos = this.to % this.size;
    }
    return hit;
  }
}
