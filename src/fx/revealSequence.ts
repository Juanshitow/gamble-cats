/**
 * La secuencia de revelación escalada por rareza (GDD §9.2): todo lo que pasa entre el último
 * toque al huevo y la tarjeta del gato. Los tiempos y efectos de cada rareza están en
 * src/data/reveal.ts; aquí solo se interpretan.
 *
 * - Común, Poco común, Especial: el huevo se rompe en el piso (lo anima CasinoScene) y enseguida
 *   sale la tarjeta; el Especial además trae rayos de luz detrás.
 * - Épico en adelante: el fondo se oscurece, una copia del huevo sube al centro de la pantalla,
 *   crece al doble, tiembla y brilla (con latidos en Mítico y Cósmico) y se rompe ahí con su
 *   fanfarria; después sale la tarjeta encima.
 *
 * Corre en UIScene (encima de todo). Mientras dura, una capa invisible tapa los clicks: la
 * secuencia no se puede saltar (la "revelación rápida" es una opción del Hito 9).
 */
import { TintModes, type Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, EGG_AURA_MARGIN, animKey, frameName } from '../../art/assetKeys';
import { EGG_SIZE, SCREEN, type Point } from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import type { Rng } from '../core/rng';
import { getRarity, type RarityId } from '../data/rarities';
import { revealTier, type RevealTier } from '../data/reveal';
import { t } from '../i18n';
import { pixelText } from '../ui/pixel';
import { ditherKeys } from './dither';
import { effectsReduced, flash, shakeAll } from './effects';
import type { Particles } from './particles';
import { RAINBOW_STEP_MS, rainbowInt, rainbowInts } from './rainbow';
import { LightRays } from './rays';

/** Centro de la pantalla (donde aparece la tarjeta y se rompe el huevo de las rarezas altas). */
export const REVEAL_CENTER: Point = { x: SCREEN.width / 2, y: SCREEN.height / 2 };
/** El huevo en el centro: dónde queda su base y a qué escala (entera: los píxeles no se rompen). */
const CENTER_EGG_BOTTOM = REVEAL_CENTER.y + 26;
const CENTER_EGG_SCALE = 2;
/** Lo que tarda el huevo en subir al centro, y desde cuándo empieza el suspenso. */
const FLY_MS = 380;
const BUILD_FROM_MS = 420;
/** Temblor del huevo: cada cuánto se mueve y cuánto (px) al principio y al final del suspenso. */
const TREMBLE_EVERY_MS = 45;
const TREMBLE_PX = { from: 1, to: 4 } as const;
/** Brillo blanco del huevo durante el suspenso. */
const GLOW_EVERY_MS = 300;
const GLOW_MS = 50;
/** Pasos del fondo tramado (galaxia y negro) al aparecer y al irse. */
const BACKDROP_STEP_MS = 140;
/** Cámara lenta al romperse: velocidad, cuánto dura y cuánto tarda en volver a la normal. */
const SLOW_MO = { scale: 0.3, holdMs: 500, easeMs: 350 } as const;
/** Lluvia de monedas y partículas por toda la pantalla. */
const COIN_RAIN = { everyMs: 70, forMs: 1300 } as const;
const SCREEN_PARTICLES = { everyMs: 90, forMs: 1600 } as const;

export interface RevealDepths {
  backdrop: number;
  rays: number;
  egg: number;
  banner: number;
}

/** Colores de los efectos de una rareza (el Cósmico usa todo el arcoíris). */
function tintsFor(rarity: RarityId): { main: number; mix: number[] } {
  const r = getRarity(rarity);
  if (r.rainbow) return { main: paletteInt('white'), mix: rainbowInts() };
  const main = paletteInt(r.color);
  return { main, mix: [main, paletteInt('white')] };
}

function raysColor(tier: RevealTier, rarity: RarityId): PaletteName | 'rainbow' {
  if (tier.rays === 'rainbow') return 'rainbow';
  if (tier.rays === 'gold') return 'gold_3';
  return getRarity(rarity).color;
}

export class RevealSequence {
  private rarity: RarityId = 'common';
  /** Capa invisible que se traga los clicks y lo que se ve detrás (tramado, negro o galaxia). */
  private blocker: Phaser.GameObjects.Zone | null = null;
  private backdrop: Phaser.GameObjects.TileSprite | Phaser.GameObjects.Rectangle | null = null;
  private galaxy: Phaser.GameObjects.Image | null = null;
  /** La copia del huevo: el huevo, sus grietas y su aura (si tiene). */
  private egg: Phaser.GameObjects.Sprite[] = [];
  private eggMain: Phaser.GameObjects.Sprite | null = null;
  private rays: LightRays | null = null;
  private banner: Phaser.GameObjects.BitmapText | null = null;
  /** Lo programado para más adelante (tarjeta, latidos, lluvia...). */
  private timers: Phaser.Time.TimerEvent[] = [];
  /** Lo que se repite durante el suspenso (temblor, brillo): se corta al romperse. */
  private loops: Phaser.Time.TimerEvent[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly particles: Particles,
    private readonly rng: Rng,
    private readonly depth: RevealDepths,
  ) {}

  /** Si la revelación en curso tiene fondo propio (la tarjeta entonces no oscurece de nuevo). */
  get hasBackdrop(): boolean {
    return this.blocker !== null;
  }

  /**
   * Arranca la secuencia del huevo que estaba en `from` (o en el centro si no se sabe).
   * `onCard` se llama cuando toca mostrar la tarjeta.
   */
  play(rarity: RarityId, from: Point | null, onCard: () => void): void {
    this.finish();
    const tier = revealTier(rarity);
    this.rarity = rarity;

    if (tier.center) {
      this.showBackdrop(tier);
      this.flyEgg(rarity, from ?? { x: REVEAL_CENTER.x, y: SCREEN.height - 40 });
      this.buildUp(tier);
      this.after(tier.burstAtMs, () => this.burst(tier));
    }
    this.after(tier.cardAtMs, () => {
      // El Especial trae sus rayos con la tarjeta; los de rarezas altas ya están.
      if (tier.rays !== 'none' && !this.rays) this.openRays(tier);
      onCard();
    });
  }

  /** La tarjeta se cerró: se va el fondo, los rayos y el banner. */
  finish(): void {
    for (const timer of [...this.timers, ...this.loops]) timer.remove();
    this.timers = [];
    this.loops = [];
    this.rays?.close();
    this.rays = null;
    if (this.banner) {
      const banner = this.banner;
      this.scene.tweens.killTweensOf(banner);
      this.scene.tweens.add({
        targets: banner,
        scale: 0,
        duration: 180,
        ease: 'Quad.easeIn',
        onComplete: () => banner.destroy(),
      });
      this.banner = null;
    }
    for (const obj of this.egg) obj.destroy();
    this.egg = [];
    this.eggMain = null;
    this.hideBackdrop();
    this.particles.setTimeScale(1);
  }

  // ---- Fondo ----------------------------------------------------------------------------------

  private showBackdrop(tier: RevealTier): void {
    const { width, height } = SCREEN;
    const depth = this.depth.backdrop;
    this.blocker = this.scene.add
      .zone(0, 0, width, height)
      .setOrigin(0, 0)
      .setDepth(depth)
      .setInteractive();

    const dim = (): Phaser.GameObjects.TileSprite =>
      this.scene.add
        .tileSprite(0, 0, width, height, ATLAS.key, frameName('ui_dim', 'default', 0))
        .setOrigin(0, 0)
        .setDepth(depth);

    if (tier.backdrop === 'dim') {
      this.backdrop = dim();
    } else if (tier.backdrop === 'black') {
      // Primero tramado, enseguida negro total.
      this.backdrop = dim();
      this.after(BACKDROP_STEP_MS, () => {
        this.backdrop?.destroy();
        this.backdrop = this.scene.add
          .rectangle(0, 0, width, height, paletteInt('ink'))
          .setOrigin(0, 0)
          .setDepth(depth);
      });
    } else if (tier.backdrop === 'galaxy') {
      // La galaxia aparece en tres pasos de tramado (1/4, 1/2, entera).
      const keys = ditherKeys(BACKGROUNDS.galaxy.key);
      this.galaxy = this.scene.add
        .image(0, 0, keys[0] as string)
        .setOrigin(0, 0)
        .setDepth(depth);
      keys.slice(1).forEach((key, i) => {
        this.after((i + 1) * BACKDROP_STEP_MS, () => this.galaxy?.setTexture(key));
      });
    }
  }

  /** El fondo se va (la galaxia en pasos, al revés de como vino) y por último la capa de clicks. */
  private hideBackdrop(): void {
    this.blocker?.destroy();
    this.blocker = null;
    this.backdrop?.destroy();
    this.backdrop = null;
    const galaxy = this.galaxy;
    this.galaxy = null;
    if (!galaxy) return;
    const steps = ditherKeys(BACKGROUNDS.galaxy.key).slice(0, -1).reverse();
    const stepMs = BACKDROP_STEP_MS * 0.6;
    steps.forEach((key, i) => {
      this.scene.time.delayedCall(i * stepMs, () => galaxy.setTexture(key));
    });
    this.scene.time.delayedCall(steps.length * stepMs, () => galaxy.destroy());
  }

  // ---- El huevo -------------------------------------------------------------------------------

  /** Copia del huevo (con sus grietas y su aura) que vuela del piso al centro y crece. */
  private flyEgg(rarity: RarityId, from: Point): void {
    const r = getRarity(rarity);
    const s = this.scene;
    const parts: Phaser.GameObjects.Sprite[] = [];
    if (r.aura) {
      const m = EGG_AURA_MARGIN;
      const aura = s.add
        .sprite(from.x, from.y, ATLAS.key)
        .setOrigin(0.5, (EGG_SIZE.h + m) / (EGG_SIZE.h + 2 * m))
        .setDepth(this.depth.egg - 0.5)
        .setTint(paletteInt(r.color))
        .play(animKey('egg_aura', 'pulse'));
      if (r.rainbow) this.cycle(aura);
      parts.push(aura);
    }
    const egg = s.add
      .sprite(from.x, from.y, ATLAS.key)
      .setOrigin(0.5, 1)
      .setDepth(this.depth.egg)
      .play(animKey(`egg_${rarity}`, 'idle'));
    const crack = s.add
      .sprite(from.x, from.y, ATLAS.key, frameName('egg_crack', 'default', 1))
      .setOrigin(0.5, 1)
      .setDepth(this.depth.egg + 0.5);
    parts.push(egg, crack);
    this.egg = parts;
    this.eggMain = egg;

    s.tweens.add({
      targets: parts,
      x: REVEAL_CENTER.x,
      y: CENTER_EGG_BOTTOM,
      scale: CENTER_EGG_SCALE,
      duration: FLY_MS,
      ease: 'Cubic.easeOut',
    });
  }

  /** El suspenso: el huevo tiembla cada vez más, brilla, late; en rarezas altas, rayos detrás. */
  private buildUp(tier: RevealTier): void {
    const start = BUILD_FROM_MS;
    const length = tier.burstAtMs - start;
    if (tier.rays === 'gold' || tier.rays === 'rainbow' || tier.heartbeats > 0) {
      this.after(start, () => this.openRays(tier));
    }

    this.after(start, () => {
      const began = this.scene.time.now;
      this.loops.push(
        this.scene.time.addEvent({
          delay: TREMBLE_EVERY_MS,
          loop: true,
          callback: () => {
            const k = Math.min(1, (this.scene.time.now - began) / length);
            const a = Math.round(TREMBLE_PX.from + (TREMBLE_PX.to - TREMBLE_PX.from) * k);
            const x = REVEAL_CENTER.x + this.rng.int(-a, a);
            for (const part of this.egg) part.setX(x);
          },
        }),
        this.scene.time.addEvent({
          delay: GLOW_EVERY_MS,
          loop: true,
          callback: () => this.glow(),
        }),
      );
    });

    // Latidos repartidos en el suspenso, cada vez más seguidos.
    for (let i = 0; i < tier.heartbeats; i++) {
      const at = start + length * (1 - (1 - (i + 0.5) / tier.heartbeats) ** 1.4) - 120;
      this.after(at, () => this.heartbeat());
    }
  }

  /**
   * Un destello blanco del huevo (sin transparencias: el sprite se pinta entero de blanco).
   * Es un parpadeo, así que con "Reducir efectos" no se hace.
   */
  private glow(): void {
    const egg = this.eggMain;
    if (!egg?.active || egg.isTinted || effectsReduced()) return;
    egg.setTint(paletteInt('white')).setTintMode(TintModes.FILL);
    this.scene.time.delayedCall(GLOW_MS, () => {
      if (egg.active) egg.clearTint().setTintMode(TintModes.MULTIPLY);
    });
  }

  private heartbeat(): void {
    sfx().play('heartbeat', { vary: false });
    const targets = this.egg;
    this.scene.tweens.add({
      targets,
      scale: CENTER_EGG_SCALE * 1.15,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
    this.rays?.pulse();
  }

  // ---- ¡Se rompe! -----------------------------------------------------------------------------

  private burst(tier: RevealTier): void {
    for (const loop of this.loops) loop.remove();
    this.loops = [];
    const { x, y } = REVEAL_CENTER;
    const cy = CENTER_EGG_BOTTOM - EGG_SIZE.h;
    const { main, mix } = tintsFor(this.rarity);

    // El huevo se aplasta, se estira y desaparece.
    const parts = this.egg;
    this.egg = [];
    this.eggMain = null;
    this.scene.tweens.killTweensOf(parts);
    this.scene.tweens.chain({
      targets: parts,
      tweens: [
        { scaleX: 2.7, scaleY: 1.4, duration: 70, ease: 'Quad.easeOut' },
        { scaleX: 0.8, scaleY: 3.2, duration: 110, ease: 'Quad.easeIn' },
      ],
      onComplete: () => {
        for (const p of parts) p.destroy();
      },
    });

    sfx().play('egg_crack_3', { vary: false });
    sfx().play(tier.sound, { vary: false });
    if (tier.shakePx > 0) shakeAll(this.scene, tier.shakePx, tier.shakePx >= 6 ? 450 : 250);
    if (tier.flash) flash(this.scene, 260, 'white');
    if (tier.slowMo) this.slowMotion();

    const p = this.particles;
    p.burst('puff', x, cy, 5);
    p.burst('shell', x, cy, 14, { tint: main });
    p.burst('ring', x, cy, 1, { tint: main });
    p.burst('sparkle', x, cy, tier.sparkles, { tint: mix });
    if (tier.confetti > 0) {
      const confetti = getRarity(this.rarity).rainbow
        ? mix
        : [main, paletteInt('white'), paletteInt('gold_3')];
      p.burst('confetti', x, cy, tier.confetti, { tint: confetti });
    }

    if (!this.rays && tier.rays !== 'none') this.openRays(tier);
    if (tier.banner) this.showBanner();
    if (tier.coinRain) this.rain(COIN_RAIN, () => p.burst('coin', this.randomX(), -6, 1));
    if (tier.screenParticles) {
      this.rain(SCREEN_PARTICLES, () =>
        p.burst('sparkle', this.randomX(), this.rng.int(10, y * 2 - 10), 2, { tint: mix }),
      );
    }
  }

  private slowMotion(): void {
    this.particles.setTimeScale(SLOW_MO.scale);
    this.after(SLOW_MO.holdMs, () => {
      const proxy = { v: SLOW_MO.scale };
      this.scene.tweens.add({
        targets: proxy,
        v: 1,
        duration: SLOW_MO.easeMs,
        ease: 'Quad.easeIn',
        onUpdate: () => this.particles.setTimeScale(proxy.v),
      });
    });
  }

  private openRays(tier: RevealTier): void {
    this.rays = new LightRays(this.scene, REVEAL_CENTER.x, REVEAL_CENTER.y, {
      color: raysColor(tier, this.rarity),
      depth: this.depth.rays,
      count: tier.center ? 16 : 12,
    });
  }

  /** "¡LEGENDARIO!" gigante arriba: entra de golpe y queda flotando. */
  private showBanner(): void {
    const r = getRarity(this.rarity);
    const banner = pixelText(
      this.scene,
      REVEAL_CENTER.x,
      28,
      t(`rarityShout.${this.rarity}`),
      r.color,
      3,
    )
      .setOrigin(0.5, 0.5)
      .setDepth(this.depth.banner)
      .setScale(2.4);
    if (r.rainbow) this.cycle(banner);
    this.banner = banner;
    this.scene.tweens.add({
      targets: banner,
      scale: 1,
      duration: 320,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.scene.tweens.add({
          targets: banner,
          y: banner.y + 2,
          duration: 600,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      },
    });
  }

  // ---- Ayudantes ------------------------------------------------------------------------------

  /** Repite `fn` cada `everyMs` durante `forMs`. */
  private rain(opts: { everyMs: number; forMs: number }, fn: () => void): void {
    this.timers.push(
      this.scene.time.addEvent({
        delay: opts.everyMs,
        repeat: Math.round(opts.forMs / opts.everyMs),
        callback: fn,
      }),
    );
  }

  private randomX(): number {
    return this.rng.int(8, SCREEN.width - 8);
  }

  /** Colores del arcoíris ciclando sobre un objeto (mientras viva la secuencia). */
  private cycle(obj: Phaser.GameObjects.Components.Tint & Phaser.GameObjects.GameObject): void {
    let step = 0;
    const timer = this.scene.time.addEvent({
      delay: RAINBOW_STEP_MS,
      loop: true,
      callback: () => {
        if (!obj.active) {
          timer.remove();
          return;
        }
        obj.setTint(rainbowInt(++step));
      },
    });
  }

  private after(ms: number, fn: () => void): void {
    this.timers.push(this.scene.time.delayedCall(Math.max(0, ms), fn));
  }
}
