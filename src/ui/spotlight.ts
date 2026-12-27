/**
 * El foco del tutorial: un velo que oscurece todo menos una zona, con un borde a media luz (como un
 * reflector de teatro). Se dibuja fila por fila en píxeles enteros. Al cambiar de zona, la luz viaja.
 */
import type { Scene } from 'phaser';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import type { Spot } from '../scenes/guideLink';
import { effectsReduced } from '../fx/effects';
import { DIM_ALPHA } from './pixel';

/** Ancho del borde a media luz (px) y cuánto oscurece. */
const RING = { px: 5, alpha: DIM_ALPHA / 2 } as const;
/** Qué tan cuadrada es la zona: 2 = elipse; más alto, un rectángulo de puntas redondeadas. */
const ROUNDNESS = { round: 2, box: 9 } as const;
const MOVE_MS = 260;
const FADE_MS = 180;
const PULSE = { grow: 10, ms: 130 } as const;

interface Light {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  n: number;
}

function lightOf(spot: Spot): Light {
  return {
    cx: spot.x + spot.w / 2,
    cy: spot.y + spot.h / 2,
    rx: spot.w / 2,
    ry: spot.h / 2,
    n: ROUNDNESS[spot.shape],
  };
}

/** Medio ancho de la zona en la fila `y` (0 = esa fila queda a oscuras). */
function halfWidth(l: Light, y: number, extra: number): number {
  const v = Math.abs(y + 0.5 - l.cy) / (l.ry + extra);
  return v >= 1 ? 0 : (l.rx + extra) * (1 - v ** l.n) ** (1 / l.n);
}

export class Spotlight {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private light: Light | null = null;
  private target: Spot | null = null;

  constructor(
    private readonly scene: Scene,
    depth: number,
  ) {
    this.gfx = scene.add.graphics().setDepth(depth).setVisible(false);
  }

  /** ¿El punto cae en lo iluminado? */
  contains(x: number, y: number): boolean {
    if (!this.target) return false;
    const l = lightOf(this.target);
    return Math.abs(x + 0.5 - l.cx) <= halfWidth(l, y, 0);
  }

  /** Oscurece todo (`null`) o todo menos `spot`. */
  show(spot: Spot | null): void {
    const { tweens } = this.scene;
    const wasVisible = this.gfx.visible && this.gfx.alpha === 1;
    tweens.killTweensOf(this.gfx);
    if (!wasVisible) {
      this.gfx.setVisible(true);
      if (effectsReduced()) this.gfx.setAlpha(1);
      else {
        this.gfx.setAlpha(0);
        tweens.add({ targets: this.gfx, alpha: 1, duration: FADE_MS });
      }
    }
    this.target = spot;
    const from = this.light;
    if (from) tweens.killTweensOf(from);
    if (!spot) {
      this.light = null;
      this.draw();
      return;
    }
    const to = lightOf(spot);
    if (!from || !wasVisible || effectsReduced()) {
      this.light = to;
      this.draw();
      return;
    }
    tweens.add({
      targets: from,
      ...to,
      duration: MOVE_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => this.draw(),
    });
  }

  /** Lo iluminado se movió un poco (la lista de la Tienda, un cajón que se abre): la luz lo sigue. */
  follow(spot: Spot): void {
    const t = this.target;
    if (t && t.x === spot.x && t.y === spot.y && t.w === spot.w && t.h === spot.h) return;
    this.target = spot;
    if (this.light) this.scene.tweens.killTweensOf(this.light);
    this.light = lightOf(spot);
    this.draw();
  }

  /** "Es acá": la luz se agranda un instante. */
  pulse(): void {
    if (!this.target || !this.light || effectsReduced()) return;
    this.scene.tweens.killTweensOf(this.light);
    const rest = lightOf(this.target);
    Object.assign(this.light, rest);
    this.scene.tweens.add({
      targets: this.light,
      rx: rest.rx + PULSE.grow,
      ry: rest.ry + PULSE.grow,
      duration: PULSE.ms,
      yoyo: true,
      ease: 'Quad.easeOut',
      onUpdate: () => this.draw(),
    });
  }

  hide(): void {
    const { tweens } = this.scene;
    this.target = null;
    tweens.killTweensOf(this.gfx);
    if (effectsReduced()) {
      this.gfx.setVisible(false);
      return;
    }
    tweens.add({
      targets: this.gfx,
      alpha: 0,
      duration: FADE_MS,
      onComplete: () => this.gfx.setVisible(false),
    });
  }

  private draw(): void {
    const g = this.gfx.clear();
    const { width: W, height: H } = SCREEN;
    const ink = paletteInt('ink');
    const l = this.light;
    if (!l) {
      g.fillStyle(ink, DIM_ALPHA).fillRect(0, 0, W, H);
      return;
    }
    const top = Math.max(0, Math.floor(l.cy - l.ry - RING.px));
    const bottom = Math.min(H, Math.ceil(l.cy + l.ry + RING.px));
    const dark: [number, number, number, number][] = [
      [0, 0, W, top],
      [0, bottom, W, H - bottom],
    ];
    const ring: [number, number, number, number][] = [];
    for (let y = top; y < bottom; y++) {
      const outer = halfWidth(l, y, RING.px);
      const inner = halfWidth(l, y, 0);
      const cut = (v: number): number => Math.min(W, Math.max(0, Math.round(v)));
      const [a, b, c, d] = [
        cut(l.cx - outer),
        cut(l.cx - inner),
        cut(l.cx + inner),
        cut(l.cx + outer),
      ] as const;
      dark.push([0, y, a, 1], [d, y, W - d, 1]);
      ring.push([a, y, b - a, 1], [c, y, d - c, 1]);
    }
    for (const [rects, alpha] of [
      [dark, DIM_ALPHA],
      [ring, RING.alpha],
    ] as const) {
      g.fillStyle(ink, alpha);
      for (const [x, y, w, h] of rects) if (w > 0 && h > 0) g.fillRect(x, y, w, h);
    }
  }
}
