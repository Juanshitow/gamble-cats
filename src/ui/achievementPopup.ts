/**
 * Avisos de logros y de hitos (GDD §9.3 y §12): un cartel con trofeo que baja desde arriba al
 * centro, se queda un rato y vuelve a subir. Si llegan varios, salen de a uno. Si se juntan
 * muchos (un guardado viejo que de golpe cumple 8 logros), sale un solo cartel con el resumen.
 * Los avisos con `first` (ya puedes renacer, el regalo de la Sala VIP) pasan adelante y nunca se
 * juntan con los logros.
 */
import type { Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import type { Particles } from '../fx/particles';
import { panel, pixelText } from './pixel';

const W = 236;
const H = 36;
const REST_Y = 4;
const STAY_MS = 2600;
/** Con más de esto en la cola, se resume en un solo cartel. */
const MAX_QUEUED = 3;

export interface Notice {
  /** Sprite de 16×16 del atlas (frame `default`). */
  icon: string;
  title: string;
  name: string;
  detail: string;
  color?: PaletteName;
  /** Se muestra antes que los logros que estén esperando. */
  first?: boolean;
}

interface Queued {
  notice: Notice;
  /** Cuántos avisos representa (más de 1 = cartel de resumen). */
  count: number;
}

export class AchievementPopups {
  private queue: Queued[] = [];
  private urgent: Notice[] = [];
  private showing = false;
  private held = false;

  constructor(
    private readonly scene: Scene,
    private readonly depth: number,
    private readonly particles: Particles,
    /** Arma el cartel de resumen cuando se juntan muchos. */
    private readonly summary: (count: number) => Notice,
  ) {}

  /** Hay un cartel en pantalla. */
  get isShowing(): boolean {
    return this.showing;
  }

  /** Mientras habla el Crupier los carteles esperan; al soltarlos, salen los que quedaron. */
  hold(held: boolean): void {
    if (held === this.held) return;
    this.held = held;
    if (!held && !this.showing) this.next();
  }

  push(notice: Notice): void {
    if (notice.first) {
      this.urgent.push(notice);
      if (!this.showing) this.next();
      return;
    }
    const merging = this.queue.length >= MAX_QUEUED || (this.queue[0]?.count ?? 0) > 1;
    if (merging) {
      // Demasiados esperando: todos (y los que lleguen) se juntan en un solo cartel de resumen.
      const count = this.queue.reduce((n, q) => n + q.count, 0) + 1;
      this.queue = [{ notice: this.summary(count), count }];
    } else {
      this.queue.push({ notice, count: 1 });
    }
    if (!this.showing) this.next();
  }

  private next(): void {
    if (this.held) {
      this.showing = false;
      return;
    }
    const notice = this.urgent.shift() ?? this.queue.shift()?.notice;
    if (!notice) {
      this.showing = false;
      return;
    }
    this.showing = true;
    const s = this.scene;
    const x = Math.round((SCREEN.width - W) / 2);
    const icon = s.add
      .image(8, Math.round((H - 16) / 2), ATLAS.key, frameName(notice.icon, 'default', 0))
      .setOrigin(0, 0);
    const title = pixelText(s, 30, 3, notice.title, notice.color ?? 'gold_3');
    const name = pixelText(s, 30 + Math.ceil(title.width) + 6, 3, notice.name, 'cream');
    const detail = pixelText(s, 30, 18, notice.detail, 'grey_2');
    const box = s.add
      .container(x, -H - 4, [panel(s, 0, 0, W, H), icon, title, name, detail])
      .setDepth(this.depth);

    s.tweens.chain({
      targets: box,
      tweens: [
        {
          y: REST_Y,
          duration: 300,
          ease: 'Back.easeOut',
          onComplete: () => {
            sfx().play('achievement', { vary: false });
            this.particles.burst('sparkle', x + 16, REST_Y + H / 2, 8, {
              tint: [paletteInt('gold_4'), paletteInt('white')],
            });
            s.tweens.add({ targets: icon, y: icon.y - 3, duration: 120, yoyo: true });
          },
        },
        { y: -H - 4, delay: STAY_MS, duration: 240, ease: 'Cubic.easeIn' },
      ],
      onComplete: () => {
        box.destroy();
        this.next();
      },
    });
  }
}
