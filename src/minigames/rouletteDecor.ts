/**
 * Lo que le da vida a la mesa de Ruleta, aparte del juego: la Gata Ruleta de crupier, echada en el paño (respira,
 * mece la cola, parpadea, lanza la bola de un zarpazo, la sigue con la mirada y reacciona al resultado), las pilas
 * de fichas de la casa entre sus patas (crecen con lo que pierdes y bajan con lo que paga), el brillo fijo de la
 * rueda, el polvito en la luz del foco y algún destello en los dorados.
 *
 * Es solo presentación: no toca el estado del juego. Todo va dentro del contenedor de la mesa, en
 * coordenadas de la mesa.
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import {
  ROULETTE_CHIP_STATES,
  ROULETTE_DEALER,
  ROULETTE_GEOM,
  ROULETTE_PILE,
  ROULETTE_PILES,
  ROULETTE_SPOT,
  ROULETTE_TAIL,
} from '../../art/backgrounds/rouletteLayout';
import { paletteInt } from '../../art/palette';
import type { Rng } from '../core/rng';
import { effectsReduced } from '../fx/effects';
import type { Pt } from '../fx/math';

/** El dibujo de una ficha: los cuatro valores y la dorada de la casa. */
export type ChipLook = (typeof ROULETTE_CHIP_STATES)[number] | 'gold';

type DealerAnim =
  | 'idle'
  | 'blink'
  | 'twitch'
  | 'look'
  | 'throw'
  | 'watch_up'
  | 'watch_mid'
  | 'watch_down'
  | 'happy'
  | 'smug';

/** Cada cuánto puede hacer un gesto la gata mientras espera (ms, al azar entre los dos). */
const FIDGET_MS = { min: 1800, max: 4600 } as const;
/** Cuánto saluda con la patita cuando ganas (ms). */
const HAPPY_MS = 1700;
/** Polvito en la luz del foco: cuántos y cuánto dura cada uno (ms). */
const MOTES = { count: 9, minMs: 2600, maxMs: 4800, rise: { min: 8, max: 18 } } as const;
/** Un destello en algún dorado, cada tanto (ms) y con qué probabilidad. */
const SPARKLE = { everyMs: 1300, chance: 0.55 } as const;
/** Cuántas fichas tiene cada pila de la casa al abrir la mesa. */
const HOUSE_START = { min: 2, max: 4 } as const;
/** Las fichas de una pila no quedan perfectas: cada una, corrida hasta 1 px. */
const PILE_JITTER = [0, 1, 0, -1] as const;
/** Qué tan rápido mece la cola según el ánimo. */
const TAIL_SPEED = { calm: 1, hunting: 1.6, happy: 2.2 } as const;
const FLY_MS = 380;

export interface DecorDeps {
  scene: Scene;
  rng: Rng;
  /** Dónde está la esquina de la mesa en la pantalla (para los destellos). */
  offset: Pt;
  sparkle: (x: number, y: number) => void;
  every: (ms: number, fn: () => void) => Phaser.Time.TimerEvent;
  after: (ms: number, fn: () => void) => void;
  /** Anota algo con tweens, para cortarlos al cerrar. */
  tracks: <T extends object>(obj: T) => T;
}

const slotOf = (look: ChipLook): number =>
  look === 'gold' ? ROULETTE_CHIP_STATES.length - 1 : ROULETTE_CHIP_STATES.indexOf(look);

export class RouletteDecor {
  /** Va sobre la rueda (el brillo no gira con ella). */
  readonly glint: Phaser.GameObjects.Image;
  /** El halo del foco, que destella cuando cae la bola (va debajo de la rueda). */
  readonly spot: Phaser.GameObjects.Image;
  /** La gata, su cola, las pilas de la casa y el polvito, de atrás hacia adelante. */
  readonly layers: Phaser.GameObjects.GameObject[];

  private readonly dealer: Phaser.GameObjects.Sprite;
  private readonly tail: Phaser.GameObjects.Sprite;
  /** Una por valor de ficha, de atrás hacia adelante. */
  private readonly piles: Phaser.GameObjects.Container[];
  private readonly houseCounts: number[];
  private anim: DealerAnim = 'idle';
  private nextFidget = 0;
  private reacting = false;
  private watching = false;

  constructor(private readonly deps: DecorDeps) {
    const s = deps.scene;
    const { rng } = deps;
    const half = ROULETTE_GEOM.spin + 1;
    this.glint = s.add
      .image(ROULETTE_GEOM.cx - half, ROULETTE_GEOM.cy - half, ATLAS.key, frame('roulette_glint'))
      .setOrigin(0, 0);
    const r = ROULETTE_SPOT.r + 1;
    this.spot = s.add
      .image(ROULETTE_GEOM.cx - r, ROULETTE_GEOM.cy - r, ATLAS.key, frame('roulette_spot'))
      .setOrigin(0, 0)
      .setVisible(false);
    this.dealer = s.add
      .sprite(ROULETTE_DEALER.x, ROULETTE_DEALER.y, ATLAS.key)
      .setOrigin(0, 0)
      .on('animationcomplete', (a: Phaser.Animations.Animation) => this.onDone(a.key));
    this.tail = s.add
      .sprite(ROULETTE_DEALER.x + ROULETTE_TAIL.x, ROULETTE_DEALER.y + ROULETTE_TAIL.y, ATLAS.key)
      .setOrigin(0, 0)
      .play(animKey('roulette_dealer_tail', 'idle'));
    this.piles = ROULETTE_PILES.map(({ x, y }) => s.add.container(x, y));
    this.houseCounts = this.piles.map(() => rng.int(HOUSE_START.min, HOUSE_START.max));
    this.houseCounts.forEach((_, i) => this.renderPile(i));
    const motes = effectsReduced() ? [] : this.makeMotes();
    this.layers = [this.dealer, this.tail, ...this.piles, ...motes];
    this.play('idle');
    this.scheduleFidget();
    deps.every(400, () => this.fidget());
    deps.every(SPARKLE.everyMs, () => this.maybeSparkle());
  }

  // ---- La gata ---------------------------------------------------------------------------------------

  /** Lanza la bola: un zarpazo a la rueda y después la sigue con la mirada. */
  throwBall(): void {
    this.reacting = false;
    this.watching = true;
    this.play('throw');
  }

  /** Mientras gira, mira hacia donde va la bola (`dy`: alto de la bola respecto del centro). */
  watch(dy: number): void {
    if (!this.watching || this.anim === 'throw') return;
    const look: DealerAnim = dy < -22 ? 'watch_up' : dy > 22 ? 'watch_down' : 'watch_mid';
    if (look !== this.anim) this.play(look);
  }

  /** El resultado: si ganaste, te saluda como el gato de la suerte; si ganó la casa, sonríe y arrastra tus fichas. */
  react(won: boolean): void {
    this.watching = false;
    this.reacting = true;
    if (won) {
      this.play('happy');
      this.deps.after(HAPPY_MS, () => {
        if (this.anim === 'happy') this.rest();
      });
    } else this.play('smug');
  }

  /** Vuelve a esperar (también si se cerró la tirada sin verla terminar). */
  rest(): void {
    this.watching = false;
    this.reacting = false;
    this.play('idle');
    this.scheduleFidget();
  }

  private play(anim: DealerAnim): void {
    this.anim = anim;
    this.dealer.play(animKey('roulette_dealer', anim));
    const hunting = anim === 'throw' || anim.startsWith('watch');
    this.tail.anims.timeScale =
      TAIL_SPEED[anim === 'happy' ? 'happy' : hunting ? 'hunting' : 'calm'];
  }

  private onDone(key: string): void {
    if (key === animKey('roulette_dealer', 'throw')) {
      if (this.watching) this.play('watch_mid');
      else this.rest();
      return;
    }
    if (key === animKey('roulette_dealer', 'smug')) {
      this.rest();
      return;
    }
    const fidgets: DealerAnim[] = ['blink', 'twitch', 'look'];
    if (fidgets.some((f) => key === animKey('roulette_dealer', f))) this.play('idle');
  }

  private scheduleFidget(): void {
    const { rng } = this.deps;
    this.nextFidget = this.deps.scene.time.now + rng.int(FIDGET_MS.min, FIDGET_MS.max);
  }

  /** Esperando, de vez en cuando parpadea, mueve una oreja o mira alrededor. */
  private fidget(): void {
    if (this.anim !== 'idle' || this.watching || this.reacting) return;
    if (this.deps.scene.time.now < this.nextFidget) return;
    const roll = this.deps.rng.next();
    this.play(roll < 0.5 ? 'blink' : roll < 0.75 ? 'twitch' : 'look');
    this.scheduleFidget();
  }

  // ---- Las pilas ------------------------------------------------------------------------------------

  /** Dónde cae una ficha en las pilas de la casa (arriba de la de su valor), en la mesa. */
  houseTop(look: ChipLook): Pt {
    const i = slotOf(look);
    const pile = ROULETTE_PILES[i] ?? ROULETTE_DEALER;
    const { h, step } = ROULETTE_PILE;
    return { x: pile.x, y: pile.y - h / 2 - (this.houseCounts[i] ?? 0) * step };
  }

  /** La casa se queda con `count` fichas de ese valor (la pila crece, hasta que no entran más). */
  collect(look: ChipLook, count: number): void {
    const i = slotOf(look);
    this.houseCounts[i] = Math.min(ROULETTE_PILE.max, (this.houseCounts[i] ?? 0) + count);
    this.renderPile(i, true);
  }

  /** La casa paga: sale una ficha de su pila hacia `to` (en la mesa), y la pila baja. */
  pay(look: ChipLook, to: Pt, delay: number): void {
    const i = slotOf(look);
    const from = this.houseTop(look);
    this.houseCounts[i] = Math.max(1, (this.houseCounts[i] ?? 0) - 1);
    if (effectsReduced()) {
      this.renderPile(i);
      return;
    }
    const chip = this.deps.tracks(
      this.deps.scene.add.image(from.x, from.y, ATLAS.key, frame('roulette_pile', look)),
    );
    this.dealer.parentContainer?.add(chip);
    this.deps.scene.tweens.add({
      targets: chip,
      x: to.x,
      y: to.y,
      alpha: 0,
      delay,
      duration: FLY_MS,
      ease: 'Quad.easeIn',
      onStart: () => this.renderPile(i),
      onComplete: () => chip.destroy(),
    });
  }

  private renderPile(i: number, pop = false): void {
    const look = ROULETTE_CHIP_STATES[i];
    const pile = this.piles[i];
    if (!look || !pile) return;
    pile.removeAll(true);
    const { w, h, step } = ROULETTE_PILE;
    const n = this.houseCounts[i] ?? 0;
    for (let k = 0; k < n; k++) {
      const x = (PILE_JITTER[(k + i) % PILE_JITTER.length] ?? 0) - Math.floor(w / 2);
      const chip = this.deps.scene.add
        .image(x, -h - k * step, ATLAS.key, frame('roulette_pile', look))
        .setOrigin(0, 0);
      pile.add(chip);
      if (!pop || k < n - 1 || effectsReduced()) continue;
      chip.y -= 4;
      this.deps.scene.tweens.add({
        targets: this.deps.tracks(chip),
        y: chip.y + 4,
        duration: 140,
        ease: 'Bounce.easeOut',
      });
    }
  }

  // ---- La luz ---------------------------------------------------------------------------------------

  /** Cayó la bola: el foco destella dos veces (con Reducir efectos, no). */
  flashSpot(): void {
    if (effectsReduced()) return;
    const { spot } = this;
    const steps: [number, boolean][] = [
      [0, true],
      [90, false],
      [150, true],
      [230, false],
    ];
    for (const [ms, on] of steps) this.deps.after(ms, () => spot.setVisible(on));
  }

  /** El polvito que flota en la luz del foco: sube despacio, brilla y se apaga, y vuelve a empezar. */
  private makeMotes(): Phaser.GameObjects.Rectangle[] {
    const s = this.deps.scene;
    return Array.from({ length: MOTES.count }, (_, i) => {
      const color = paletteInt(i % 3 === 0 ? 'gold_4' : 'cream');
      const mote = this.deps.tracks(s.add.rectangle(0, 0, 1, 1, color).setOrigin(0, 0));
      this.drift(mote, this.deps.rng.next() * MOTES.maxMs);
      return mote;
    });
  }

  private drift(mote: Phaser.GameObjects.Rectangle, delay = 0): void {
    const { rng } = this.deps;
    const { cx, cy } = ROULETTE_GEOM;
    // En cualquier lado del halo, más arriba que abajo (de ahí viene la luz).
    const a = rng.next() * Math.PI * 2;
    const r = Math.sqrt(rng.next()) * ROULETTE_SPOT.r * 0.95;
    const x = Math.round(cx + Math.cos(a) * r);
    const y = Math.round(cy + Math.sin(a) * r * 0.75 - 10);
    mote.setPosition(x, y).setAlpha(0);
    this.deps.scene.tweens.add({
      targets: mote,
      y: y - rng.int(MOTES.rise.min, MOTES.rise.max),
      delay,
      duration: rng.int(MOTES.minMs, MOTES.maxMs),
      onUpdate: (tween) => mote.setAlpha(Math.sin(tween.progress * Math.PI) > 0.35 ? 0.9 : 0.45),
      onComplete: () => this.drift(mote),
    });
  }

  /** Un destello en algún dorado: el aro de la rueda, la corona o el nudo del moño. */
  private maybeSparkle(): void {
    const { rng } = this.deps;
    if (rng.next() > SPARKLE.chance) return;
    const spots = this.goldSpots();
    const at = spots[rng.int(0, spots.length - 1)];
    if (at) this.deps.sparkle(this.deps.offset.x + at.x, this.deps.offset.y + at.y);
  }

  private goldSpots(): Pt[] {
    const { cx, cy, bowl } = ROULETTE_GEOM;
    const rim = [200, 215, 230, 245, 260, 300, 330].map((deg) => ({
      x: Math.round(cx + Math.cos((deg * Math.PI) / 180) * (bowl - 2)),
      y: Math.round(cy + Math.sin((deg * Math.PI) / 180) * (bowl - 2)),
    }));
    const { x, y } = ROULETTE_DEALER;
    return [...rim, { x: x + 98, y: y + 17 }, { x: x + 126, y: y + 17 }, { x: x + 112, y: y + 97 }];
  }
}

function frame(id: string, state = 'default'): string {
  return frameName(id, state, 0);
}
