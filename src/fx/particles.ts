/**
 * Partículas del juego. Un *emisor* de Phaser suelta muchos sprites chiquitos con velocidad,
 * gravedad y vida corta, y los reutiliza solo (tiene su propio pool). Aquí hay un emisor por tipo
 * de partícula, todos apagados: solo sueltan una ráfaga (`burst`) cuando pasa algo.
 *
 * Reglas: nunca más de ~200 partículas vivas a la vez (regla de rendimiento #9) y, con "Reducir
 * efectos", solo el 30% de cada ráfaga.
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import type { Rng } from '../core/rng';
import { effectsReduced } from './effects';
import { particleCount } from './math';

/** Tope de partículas vivas por escena. */
export const MAX_PARTICLES = 200;

export type ParticleKind =
  'heart' | 'star' | 'sparkle' | 'shell' | 'puff' | 'dust' | 'confetti' | 'ring' | 'coin' | 'tip';

export interface BurstOptions {
  /** Color (o colores, uno al azar por partícula) para los que se tiñen. */
  tint?: number | readonly number[];
  /** Ignora "Reducir efectos" (para lo que es información, no adorno). */
  essential?: boolean;
}

type Config = Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;

/** Se encoge rápido solo al final de su vida (así no hay transparencias). */
const SHRINK_AT_END = { start: 1, end: 0, ease: 'Expo.easeIn' };

function configs(): Record<ParticleKind, Config> {
  return {
    // Click a Mamá: saltan hacia arriba y caen.
    heart: {
      anim: animKey('fx_heart', 'default'),
      lifespan: { min: 500, max: 750 },
      speed: { min: 50, max: 110 },
      angle: { min: 225, max: 315 },
      gravityY: 260,
      scale: SHRINK_AT_END,
    },
    star: {
      anim: animKey('fx_star', 'default'),
      lifespan: { min: 450, max: 700 },
      speed: { min: 70, max: 140 },
      angle: { min: 215, max: 325 },
      gravityY: 300,
      scale: SHRINK_AT_END,
    },
    // Destellos en todas direcciones, sin gravedad.
    sparkle: {
      anim: animKey('fx_sparkle', 'default'),
      lifespan: { min: 300, max: 520 },
      speed: { min: 20, max: 85 },
      scale: SHRINK_AT_END,
    },
    // Trocitos de cascarón: saltan, giran y caen rápido.
    shell: {
      frame: [0, 1, 2].map((i) => frameName('fx_shell', 'default', i)),
      lifespan: { min: 450, max: 700 },
      speed: { min: 70, max: 150 },
      angle: { min: 200, max: 340 },
      gravityY: 520,
      rotate: { start: 0, end: 540 },
      scale: SHRINK_AT_END,
    },
    puff: {
      anim: animKey('fx_puff', 'big'),
      lifespan: 330,
      speed: { min: 8, max: 26 },
    },
    // Polvo al aterrizar: hacia los costados, subiendo apenas.
    dust: {
      anim: animKey('fx_puff', 'small'),
      lifespan: 250,
      speed: { min: 18, max: 40 },
      angle: [175, 185, 355, 5],
      gravityY: -30,
    },
    confetti: {
      anim: animKey('fx_confetti', 'default'),
      lifespan: { min: 900, max: 1400 },
      speed: { min: 90, max: 230 },
      angle: { min: 230, max: 310 },
      gravityY: 320,
      scale: SHRINK_AT_END,
    },
    // Lluvia de monedas (Legendario en adelante): caen girando desde arriba de la pantalla.
    coin: {
      anim: animKey('coin', 'spin'),
      lifespan: { min: 1300, max: 1800 },
      speed: { min: 30, max: 90 },
      angle: { min: 70, max: 110 },
      gravityY: 260,
    },
    // Propina de un click a Mamá: una moneda que salta y cae.
    tip: {
      anim: animKey('coin', 'spin'),
      lifespan: { min: 450, max: 650 },
      speed: { min: 80, max: 140 },
      angle: { min: 235, max: 305 },
      gravityY: 420,
      scale: SHRINK_AT_END,
    },
    // Anillo que se expande: una sola "partícula" quieta que se anima.
    ring: {
      anim: animKey('fx_ring', 'default'),
      lifespan: 250,
      speed: 0,
    },
  };
}

export class Particles {
  private emitters = new Map<ParticleKind, Phaser.GameObjects.Particles.ParticleEmitter>();
  private tint: number | readonly number[] = 0xffffff;

  constructor(
    scene: Scene,
    private readonly rng: Rng,
    depth: number,
  ) {
    // El color se decide al nacer cada partícula (y no cambia después).
    const tint = (): number =>
      typeof this.tint === 'number' ? this.tint : this.rng.pick(this.tint as number[]);
    for (const [kind, config] of Object.entries(configs()) as [ParticleKind, Config][]) {
      const emitter = scene.add
        .particles(0, 0, ATLAS.key, { ...config, tint, emitting: false })
        .setDepth(depth);
      this.emitters.set(kind, emitter);
    }
  }

  /** Suelta `count` partículas de un tipo en (x, y). */
  burst(kind: ParticleKind, x: number, y: number, count: number, opts: BurstOptions = {}): void {
    let n = opts.essential ? count : particleCount(count, effectsReduced(), this.rng);
    n = Math.min(n, MAX_PARTICLES - this.alive());
    const emitter = this.emitters.get(kind);
    if (!emitter || n <= 0) return;
    this.tint = opts.tint ?? 0xffffff;
    emitter.explode(n, Math.round(x), Math.round(y));
  }

  /**
   * Velocidad del tiempo de todas las partículas (1 = normal). Con 0.3, cámara lenta: las que ya
   * están en el aire siguen su camino, pero despacio.
   */
  setTimeScale(scale: number): void {
    for (const e of this.emitters.values()) e.timeScale = scale;
  }

  alive(): number {
    let total = 0;
    for (const e of this.emitters.values()) total += e.getAliveParticleCount();
    return total;
  }
}
