/**
 * Rayos de luz que giran detrás del huevo o de la tarjeta (revelaciones Especial en adelante).
 *
 * Se dibujan con un `Graphics` (figuras vectoriales: triángulos) y no con un sprite: Phaser los
 * rasteriza a la resolución del juego (640×360) en cada frame, así que al girar los bordes siguen
 * siendo píxeles nítidos, sin el "serrucho borroso" de rotar una imagen.
 */
import type { Scene } from 'phaser';
import { paletteInt, type PaletteName } from '../../art/palette';
import { effectsReduced } from './effects';
import { RAINBOW_STEP_MS, rainbowInt } from './rainbow';

/**
 * Los rayos alternan largos (del color pedido) y cortos (de un tono más apagado), así no tapan
 * todo con un solo color plano.
 */
const SHORT_COLOR: Partial<Record<PaletteName, PaletteName>> = {
  gold_3: 'gold_2',
  // Sobre el fondo dorado del renacer: claros y un tono más oscuro, sin violeta.
  gold_4: 'gold_2',
  rare_legendary: 'gold_2',
  rare_mythic: 'velvet_3',
};
const DEFAULT_SHORT_COLOR: PaletteName = 'night_3';
/** Ancho de cada rayo, como fracción del espacio entre dos rayos. */
const LONG_WIDTH = 0.2;
const SHORT_WIDTH = 0.14;
/** Largo de los rayos cortos respecto de los largos. */
const SHORT_LENGTH = 0.62;

export interface RaysOptions {
  /** Cantidad de rayos (la mitad largos y la mitad cortos). */
  count?: number;
  /** Radio donde empiezan y donde terminan. */
  inner?: number;
  outer?: number;
  /** Color de los rayos (o arcoíris que cicla). */
  color: PaletteName | 'rainbow';
  /** Segundos por vuelta. */
  turnSeconds?: number;
  depth: number;
}

export class LightRays {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly count: number;
  private readonly inner: number;
  private readonly outer: number;
  private timer: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Scene,
    x: number,
    y: number,
    opts: RaysOptions,
  ) {
    this.count = opts.count ?? 12;
    this.inner = opts.inner ?? 24;
    this.outer = opts.outer ?? 210;
    this.gfx = scene.add.graphics({ x, y }).setDepth(opts.depth).setScale(0);
    if (opts.color === 'rainbow') {
      const short = paletteInt(DEFAULT_SHORT_COLOR);
      let step = 0;
      this.draw((i) => rainbowInt(i / 2), short);
      // Con "Reducir efectos" los colores quedan quietos: cambiar de color tantas veces por
      // segundo en zonas grandes es justo lo que puede molestar a alguien fotosensible.
      if (!effectsReduced())
        this.timer = scene.time.addEvent({
          delay: RAINBOW_STEP_MS,
          loop: true,
          callback: () => {
            step++;
            this.draw((i) => rainbowInt(i / 2 + step), short);
          },
        });
    } else {
      const color = paletteInt(opts.color);
      this.draw(() => color, paletteInt(SHORT_COLOR[opts.color] ?? DEFAULT_SHORT_COLOR));
    }
    // Aparecen creciendo desde el centro y giran sin parar.
    scene.tweens.add({ targets: this.gfx, scale: 1, duration: 380, ease: 'Back.easeOut' });
    scene.tweens.add({
      targets: this.gfx,
      angle: 360,
      duration: (opts.turnSeconds ?? 9) * 1000,
      repeat: -1,
    });
  }

  /** Rayos en forma de cuña; los huecos entre ellos dejan ver el fondo. Primero los cortos. */
  private draw(longColor: (i: number) => number, shortColor: number): void {
    const g = this.gfx;
    g.clear();
    const step = (Math.PI * 2) / this.count;
    for (const long of [false, true]) {
      for (let i = long ? 0 : 1; i < this.count; i += 2) {
        const a = i * step;
        const half = step * (long ? LONG_WIDTH : SHORT_WIDTH);
        const outer = long ? this.outer : Math.round(this.outer * SHORT_LENGTH);
        g.fillStyle(long ? longColor(i) : shortColor, 1);
        g.fillTriangle(
          Math.cos(a) * this.inner,
          Math.sin(a) * this.inner,
          Math.cos(a - half) * outer,
          Math.sin(a - half) * outer,
          Math.cos(a + half) * outer,
          Math.sin(a + half) * outer,
        );
      }
    }
  }

  /** Late un instante (con cada latido del suspenso). */
  pulse(): void {
    this.scene.tweens.add({
      targets: this.gfx,
      scale: 1.12,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  /** Se encogen y desaparecen. */
  close(): void {
    this.timer?.remove();
    this.timer = null;
    this.scene.tweens.killTweensOf(this.gfx);
    this.scene.tweens.add({
      targets: this.gfx,
      scale: 0,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => this.gfx.destroy(),
    });
  }
}
