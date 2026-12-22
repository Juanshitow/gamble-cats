/**
 * Lo que le da vida a la mesa de Ruleta, aparte del juego: la Gata Ruleta de crupier (que respira,
 * parpadea, lanza la bola, la sigue con la mirada y reacciona al resultado), la caja de fichas de la
 * casa (sus pilas crecen con lo que pierdes y bajan con lo que paga), tus fichas en el tapete (suben
 * y bajan con tu dinero), el brillo fijo de la rueda, el polvito en la luz del foco y algún destello en
 * los dorados.
 *
 * Es solo presentación: no toca el estado del juego. Todo va dentro del contenedor de la mesa, en
 * coordenadas de la mesa.
 */
import type Decimal from 'break_eternity.js';
import type { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import {
  ROULETTE_CHIP_STATES,
  ROULETTE_DEALER,
  ROULETTE_DEALER_SIZE,
  ROULETTE_DISH,
  ROULETTE_GEOM,
  ROULETTE_PURSE,
  ROULETTE_SPOT,
  ROULETTE_STACK,
  ROULETTE_TRAY,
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
/** Cuánto aplaude cuando ganas (ms). */
const HAPPY_MS = 1700;
/** Polvito en la luz del foco: cuántos y cuánto dura cada uno (ms). */
const MOTES = { count: 9, minMs: 2600, maxMs: 4800, rise: { min: 8, max: 18 } } as const;
/** Un destello en algún dorado, cada tanto (ms) y con qué probabilidad. */
const SPARKLE = { everyMs: 1300, chance: 0.55 } as const;
/** Cuántas fichas tiene cada pila de la caja de la casa al abrir la mesa. */
const HOUSE_START = { min: 2, max: 5 } as const;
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
  /** La gata, la caja con sus pilas, tus fichas y el polvito, de atrás hacia adelante. */
  readonly layers: Phaser.GameObjects.GameObject[];

  private readonly dealer: Phaser.GameObjects.Sprite;
  private readonly house: Phaser.GameObjects.Container;
  private readonly purse: Phaser.GameObjects.Container;
  private readonly houseCounts: number[];
  private purseCounts: number[] = [];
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
    const tray = ROULETTE_TRAY;
    const back = s.add.image(tray.x, tray.y, ATLAS.key, frame('roulette_tray', 'back'));
    const front = s.add.image(tray.x, tray.y, ATLAS.key, frame('roulette_tray', 'front'));
    back.setOrigin(0, 0);
    front.setOrigin(0, 0);
    this.house = s.add.container(tray.x, tray.y);
    this.purse = s.add.container(0, 0);
    this.houseCounts = tray.slots.map(() => rng.int(HOUSE_START.min, HOUSE_START.max));
    this.houseCounts.forEach((_, i) => this.renderHouse(i));
    const motes = effectsReduced() ? [] : this.makeMotes();
    this.layers = [this.purse, this.dealer, back, this.house, front, ...motes];
    this.play('idle');
    this.scheduleFidget();
    deps.every(400, () => this.fidget());
    deps.every(SPARKLE.everyMs, () => this.maybeSparkle());
  }

  // ---- La gata ---------------------------------------------------------------------------------------

  /** Lanza la bola: estira la pata y después la sigue con la mirada. */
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

  /** El resultado: si ganaste, aplaude; si ganó la casa, sonríe y arrastra tus fichas. */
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

  /** Dónde cae una ficha en la caja de la casa (arriba de la pila de su valor), en la mesa. */
  houseTop(look: ChipLook): Pt {
    const i = slotOf(look);
    const n = this.houseCounts[i] ?? 0;
    const tray = ROULETTE_TRAY;
    return {
      x: tray.x + (tray.slots[i] ?? 0),
      y: tray.y + tray.base - ROULETTE_STACK.h / 2 - n * ROULETTE_STACK.step,
    };
  }

  /** La casa se queda con `count` fichas de ese valor (la pila crece, hasta que no entran más). */
  collect(look: ChipLook, count: number): void {
    const i = slotOf(look);
    this.houseCounts[i] = Math.min(ROULETTE_TRAY.max, (this.houseCounts[i] ?? 0) + count);
    this.renderHouse(i, true);
  }

  /** La casa paga: sale una ficha de su caja hacia `to` (en la mesa), y su pila baja. */
  pay(look: ChipLook, to: Pt, delay: number): void {
    const i = slotOf(look);
    const from = this.houseTop(look);
    this.houseCounts[i] = Math.max(1, (this.houseCounts[i] ?? 0) - 1);
    if (effectsReduced()) {
      this.renderHouse(i);
      return;
    }
    const chip = this.deps.tracks(
      this.deps.scene.add.image(from.x, from.y, ATLAS.key, frame('roulette_stack', look)),
    );
    this.house.parentContainer?.add(chip);
    this.deps.scene.tweens.add({
      targets: chip,
      x: to.x,
      y: to.y,
      alpha: 0,
      delay,
      duration: FLY_MS,
      ease: 'Quad.easeIn',
      onStart: () => this.renderHouse(i),
      onComplete: () => chip.destroy(),
    });
  }

  /**
   * Tus fichas al costado: tu dinero (lo que no está en el tapete) repartido en las fichas de la
   * barra, de la más grande a la más chica, hasta llenar cada pila.
   */
  setPurse(money: Decimal, values: readonly Decimal[], looks: readonly ChipLook[]): void {
    const counts = ROULETTE_PURSE.slots.map(() => 0);
    let left = money;
    for (let i = values.length - 1; i >= 0; i--) {
      const value = values[i];
      const look = looks[i];
      if (!value || !look || value.lte(0)) continue;
      const n = Math.min(ROULETTE_PURSE.max, Math.floor(left.div(value).toNumber()));
      counts[slotOf(look)] = n;
      left = left.sub(value.mul(n));
    }
    if (counts.every((n, i) => n === this.purseCounts[i])) return;
    this.purseCounts = counts;
    this.purse.removeAll(true);
    counts.forEach((n, i) => {
      const at = ROULETTE_PURSE.slots[i];
      const look = ROULETTE_CHIP_STATES[i];
      if (!at || !look) return;
      for (let k = 0; k < n; k++) this.purse.add(this.stackChip(look, at.x, at.y, k));
    });
  }

  private renderHouse(i: number, pop = false): void {
    const look = ROULETTE_CHIP_STATES[i];
    if (!look) return;
    const name = `slot${i}`;
    this.house.list.filter((o) => o.name === name).forEach((o) => o.destroy());
    const x = ROULETTE_TRAY.slots[i] ?? 0;
    const n = this.houseCounts[i] ?? 0;
    for (let k = 0; k < n; k++) {
      const chip = this.stackChip(look, x, ROULETTE_TRAY.base, k).setName(name);
      this.house.add(chip);
      if (pop && k === n - 1 && !effectsReduced()) {
        chip.y -= 3;
        this.deps.scene.tweens.add({
          targets: this.deps.tracks(chip),
          y: chip.y + 3,
          duration: 140,
          ease: 'Bounce.easeOut',
        });
      }
    }
  }

  /** La ficha `k` (desde abajo) de una pila que apoya en (x, y): x es su centro. */
  private stackChip(look: ChipLook, x: number, y: number, k: number): Phaser.GameObjects.Image {
    const { w, h, step } = ROULETTE_STACK;
    return this.deps.scene.add
      .image(x - Math.floor(w / 2), y - h - k * step, ATLAS.key, frame('roulette_stack', look))
      .setOrigin(0, 0);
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

  /** Un destello en algún dorado: el aro de la rueda, la caja, el platito. */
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
    const t = ROULETTE_TRAY;
    return [
      ...rim,
      { x: t.x + 6, y: t.y + t.wall },
      { x: t.x + t.w - 8, y: t.y + t.wall },
      { x: ROULETTE_DISH.x - 6, y: ROULETTE_DISH.y - 5 },
    ];
  }
}

function frame(id: string, state = 'default'): string {
  return frameName(id, state, 0);
}

/** Lo que mide la gata (por si la ventana necesita su centro). */
export const DEALER_CENTER: Pt = {
  x: ROULETTE_DEALER.x + ROULETTE_DEALER_SIZE.w / 2,
  y: ROULETTE_DEALER.y + ROULETTE_DEALER_SIZE.h / 2,
};
