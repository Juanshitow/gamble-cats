/**
 * Lo que le da vida a la mesa de Blackjack, aparte del juego: el Crupier (respira, parpadea, baraja
 * mientras la mesa espera, reparte, espía su carta tapada y reacciona al resultado con su cara de
 * póquer), la caja de fichas de la casa (sus pilas crecen con lo que pierdes y bajan con lo que paga),
 * tus fichas en el tapete (suben y bajan con tu dinero), el polvito en la luz del foco y algún
 * destello en los dorados.
 *
 * Es solo presentación: no toca el estado del juego. Todo va dentro del contenedor de la mesa, en
 * coordenadas de la mesa.
 */
import type Decimal from 'break_eternity.js';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import {
  BET_CIRCLE,
  BLACKJACK_DEALER,
  BLACKJACK_PURSE,
  BLACKJACK_SHOE,
  BLACKJACK_SPOT,
  BLACKJACK_TRAY,
  DEALER_PARTY,
  DEALER_TANTRUM,
  TANTRUM_HITS,
} from '../../art/backgrounds/blackjackLayout';
import {
  ROULETTE_CHIP_STATES,
  ROULETTE_PILE,
  ROULETTE_STACK,
} from '../../art/backgrounds/rouletteLayout';
import { paletteInt } from '../../art/palette';
import type { BlackjackOutcome } from '../core/minigames/blackjack';
import { effectsReduced } from '../fx/effects';
import type { Pt } from '../fx/math';
import type { ChipLook, DecorDeps } from './rouletteDecor';

type DealerAnim =
  | 'idle'
  | 'blink'
  | 'twitch'
  | 'look'
  | 'shuffle'
  | 'deal'
  | 'flip'
  | 'peek'
  | 'tip'
  | 'pay'
  | 'smirk'
  | 'cheer'
  | 'angry'
  | 'sulk'
  | 'watch_down';

/** Cada cuánto puede hacer un gesto mientras espera (ms, al azar entre los dos). */
const FIDGET_MS = { min: 1800, max: 4600 } as const;
/** Cuánto saltan las fichas con cada golpe en la mesa (px y ms de subida). */
const RATTLE = { slam: 4, drum: 2, ms: 55 } as const;
/** Polvito en la luz del foco: cuántos y cuánto dura cada uno (ms). */
const MOTES = { count: 11, minMs: 2600, maxMs: 4800, rise: { min: 8, max: 18 } } as const;
/** Un destello en algún dorado, cada tanto (ms) y con qué probabilidad. */
const SPARKLE = { everyMs: 1300, chance: 0.55 } as const;
/** Cuántas fichas tiene cada pila de la caja de la casa al abrir la mesa. */
const HOUSE_START = { min: 2, max: 5 } as const;
const FLY_MS = 380;
/** Lo que pasa afuera del Crupier cuando se le va la cara de póquer (sonidos, papelitos, temblores). */
export interface DealerMoods {
  /** Cada saltito del festejo: `side` alterna a su izquierda y a su derecha. */
  hop: (side: -1 | 1) => void;
  /** Rompe a gritar. */
  growl: () => void;
  /** Le pega a la mesa. */
  thump: (slam: boolean) => void;
}

/** Los gestos que terminan solos y vuelven a esperar. */
const ONE_SHOTS: readonly DealerAnim[] = [
  'blink',
  'twitch',
  'look',
  'deal',
  'flip',
  'peek',
  'tip',
  'pay',
  'cheer',
  'angry',
  'sulk',
  'smirk',
];

const slotOf = (look: ChipLook): number =>
  look === 'gold' ? ROULETTE_CHIP_STATES.length - 1 : ROULETTE_CHIP_STATES.indexOf(look);

export class BlackjackDecor {
  /** Tus fichas, la caja con sus pilas, el Crupier y el polvito, de atrás hacia adelante. */
  readonly layers: Phaser.GameObjects.GameObject[];

  private readonly dealer: Phaser.GameObjects.Sprite;
  private readonly house: Phaser.GameObjects.Container;
  private readonly purse: Phaser.GameObjects.Container;
  private readonly houseCounts: number[];
  private purseCounts: number[] = [];
  private anim: DealerAnim = 'idle';
  private nextFidget = 0;
  /** La mesa espera (cuenta regresiva): baraja. */
  private waiting = false;
  /** Hay una mano en curso o recién terminada: no se distrae. */
  private busy = false;

  constructor(
    private readonly deps: DecorDeps,
    private readonly moods: DealerMoods,
  ) {
    const s = deps.scene;
    this.dealer = s.add
      .sprite(BLACKJACK_DEALER.x, BLACKJACK_DEALER.y, ATLAS.key)
      .setOrigin(0, 0)
      .on('animationcomplete', (a: Phaser.Animations.Animation) => this.onDone(a.key));
    const tray = BLACKJACK_TRAY;
    const back = s.add.image(tray.x, tray.y, ATLAS.key, frame('roulette_tray', 'back'));
    const front = s.add.image(tray.x, tray.y, ATLAS.key, frame('roulette_tray', 'front'));
    back.setOrigin(0, 0);
    front.setOrigin(0, 0);
    this.house = s.add.container(tray.x, tray.y);
    this.purse = s.add.container(0, 0);
    this.houseCounts = tray.slots.map(() => deps.rng.int(HOUSE_START.min, HOUSE_START.max));
    this.houseCounts.forEach((_, i) => this.renderHouse(i));
    const motes = effectsReduced() ? [] : this.makeMotes();
    // El Crupier va delante de su caja: apoya las patas encima y estira los brazos por el paño.
    this.layers = [this.purse, back, this.house, front, this.dealer, ...motes];
    this.play('idle');
    this.scheduleFidget();
    deps.every(400, () => this.fidget());
    deps.every(SPARKLE.everyMs, () => this.maybeSparkle());
  }

  // ---- El Crupier ------------------------------------------------------------------------------------

  /** Saca una carta del zapato y la empuja por el paño. */
  deal(): void {
    this.busy = true;
    this.play('deal');
  }

  /** Da vuelta su carta tapada. */
  flip(): void {
    this.busy = true;
    this.play('flip');
  }

  /** Con un As o un 10 a la vista, espía su carta tapada. */
  peek(): void {
    this.busy = true;
    this.play('peek');
  }

  /** Te toca a ti: mira tus cartas y espera. */
  yourTurn(): void {
    this.busy = true;
    this.play('watch_down');
  }

  /**
   * El resultado, con su cara de póquer: si ganaste, se toca la visera y paga; si ganó la casa,
   * una sonrisita y se lleva tus fichas. Solo un Blackjack se la rompe: el suyo lo festeja y el tuyo lo enfurece.
   */
  react(outcome: BlackjackOutcome): void {
    this.busy = true;
    if (outcome === 'natural') {
      this.play('angry');
      this.duringMood('angry', DEALER_TANTRUM.freeze, () => this.moods.growl());
      for (const { at, slam } of TANTRUM_HITS) {
        this.duringMood('angry', at, () => {
          this.rattle(slam ? RATTLE.slam : RATTLE.drum);
          this.moods.thump(slam);
        });
      }
    } else if (outcome === 'houseNatural') {
      this.play('cheer');
      const { gasp, hop, land, hops } = DEALER_PARTY;
      for (let i = 0; i < hops; i++) {
        this.duringMood('cheer', gasp + i * (hop + land), () => this.moods.hop(i % 2 ? 1 : -1));
      }
    } else if (outcome === 'win' || outcome === 'houseBust') {
      this.play('tip');
    } else if (outcome === 'push') {
      this.play('look');
    } else {
      this.play('smirk');
    }
  }

  /** Hace algo a los `ms` de empezar una reacción, si para entonces no se cortó. */
  private duringMood(anim: DealerAnim, ms: number, fn: () => void): void {
    this.deps.after(ms, () => {
      if (this.anim === anim) fn();
    });
  }

  /** Las fichas de la mesa pegan un saltito. */
  private rattle(px: number): void {
    if (effectsReduced()) return;
    const { tweens } = this.deps.scene;
    for (const [pile, y] of [
      [this.purse, 0],
      [this.house, BLACKJACK_TRAY.y],
    ] as const) {
      tweens.killTweensOf(pile);
      pile.y = y;
      tweens.add({
        targets: this.deps.tracks(pile),
        y: y - px,
        duration: RATTLE.ms,
        ease: 'Quad.easeOut',
        yoyo: true,
        onUpdate: () => (pile.y = Math.round(pile.y)),
      });
    }
  }

  /** Paga de su caja (después de tocarse la visera). */
  payOut(): void {
    this.play('pay');
  }

  /** Vuelve a esperar (también si se cerró la mano sin verla terminar). */
  rest(): void {
    this.busy = false;
    this.play(this.waiting ? 'shuffle' : 'idle');
    this.scheduleFidget();
  }

  /** Mientras la mesa espera, baraja; cuando está lista, vuelve a esperarte. */
  setWaiting(waiting: boolean): void {
    if (waiting === this.waiting) return;
    this.waiting = waiting;
    if (this.busy) return;
    if (waiting && this.anim === 'idle') this.play('shuffle');
    else if (!waiting && this.anim === 'shuffle') this.play('idle');
  }

  private play(anim: DealerAnim): void {
    this.anim = anim;
    this.dealer.play(animKey('blackjack_dealer', anim));
  }

  private onDone(key: string): void {
    const done = ONE_SHOTS.find((a) => key === animKey('blackjack_dealer', a));
    if (!done) return;
    if (this.busy) {
      // A mitad de la mano, entre gesto y gesto mira las cartas.
      if (done === 'tip') this.play('pay');
      else if (done === 'cheer') this.play('smirk');
      else if (done === 'angry') this.play('sulk');
      else if (['pay', 'look', 'smirk', 'sulk'].includes(done)) this.rest();
      else this.play('watch_down');
      return;
    }
    this.play(this.waiting ? 'shuffle' : 'idle');
  }

  private scheduleFidget(): void {
    const { rng } = this.deps;
    this.nextFidget = this.deps.scene.time.now + rng.int(FIDGET_MS.min, FIDGET_MS.max);
  }

  /** Esperando, de vez en cuando parpadea, mueve una oreja o mira alrededor. */
  private fidget(): void {
    if (this.anim !== 'idle' || this.busy) return;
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
    const tray = BLACKJACK_TRAY;
    return {
      x: tray.x + (tray.slots[i] ?? 0),
      y: tray.y + tray.base - ROULETTE_STACK.h / 2 - n * ROULETTE_STACK.step,
    };
  }

  /** La casa se queda con `count` fichas de ese valor (la pila crece, hasta que no entran más). */
  collect(look: ChipLook, count: number): void {
    const i = slotOf(look);
    this.houseCounts[i] = Math.min(BLACKJACK_TRAY.max, (this.houseCounts[i] ?? 0) + count);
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
   * Tus fichas al costado: tu dinero (lo que no está en el círculo) repartido en las fichas de la
   * barra, de la más grande a la más chica, hasta llenar cada pila.
   */
  setPurse(money: Decimal, values: readonly Decimal[], looks: readonly ChipLook[]): void {
    const counts = BLACKJACK_PURSE.slots.map(() => 0);
    let left = money;
    for (let i = values.length - 1; i >= 0; i--) {
      const value = values[i];
      const look = looks[i];
      if (!value || !look || value.lte(0)) continue;
      const n = Math.min(BLACKJACK_PURSE.max, Math.floor(left.div(value).toNumber()));
      counts[slotOf(look)] = n;
      left = left.sub(value.mul(n));
    }
    if (counts.every((n, i) => n === this.purseCounts[i])) return;
    this.purseCounts = counts;
    this.purse.removeAll(true);
    counts.forEach((n, i) => {
      const at = BLACKJACK_PURSE.slots[i];
      const look = ROULETTE_CHIP_STATES[i];
      if (!at || !look) return;
      const { w, h, step } = ROULETTE_PILE;
      for (let k = 0; k < n; k++) {
        const chip = this.deps.scene.add
          .image(
            at.x - Math.floor(w / 2),
            at.y - h - k * step,
            ATLAS.key,
            frame('roulette_pile', look),
          )
          .setOrigin(0, 0);
        this.purse.add(chip);
      }
    });
  }

  private renderHouse(i: number, pop = false): void {
    const look = ROULETTE_CHIP_STATES[i];
    if (!look) return;
    const name = `slot${i}`;
    this.house.list.filter((o) => o.name === name).forEach((o) => o.destroy());
    const x = BLACKJACK_TRAY.slots[i] ?? 0;
    const n = this.houseCounts[i] ?? 0;
    for (let k = 0; k < n; k++) {
      const chip = this.stackChip(look, x, BLACKJACK_TRAY.base, k).setName(name);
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
    const { x: cx, y: cy, rx, ry } = BLACKJACK_SPOT;
    // En cualquier lado del halo, más arriba que abajo (de ahí viene la luz).
    const a = rng.next() * Math.PI * 2;
    const r = Math.sqrt(rng.next()) * 0.85;
    const x = Math.round(cx + Math.cos(a) * r * rx);
    const y = Math.round(cy + Math.sin(a) * r * ry * 0.8 - 14);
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

  /** Un destello en algún dorado: la caja, los remaches del zapato, el aro del círculo. */
  private maybeSparkle(): void {
    if (effectsReduced()) return;
    const { rng } = this.deps;
    if (rng.next() > SPARKLE.chance) return;
    const t = BLACKJACK_TRAY;
    const sh = BLACKJACK_SHOE;
    const c = BET_CIRCLE;
    const spots: Pt[] = [
      { x: t.x + 6, y: t.y + t.wall },
      { x: t.x + t.w - 8, y: t.y + t.wall },
      { x: sh.x + 3, y: sh.y + 4 },
      { x: sh.x + sh.w - 4, y: sh.y + sh.h - 4 },
      { x: c.x - c.rx + 4, y: c.y - 6 },
      { x: c.x + c.rx - 3, y: c.y + 4 },
    ];
    const at = spots[rng.int(0, spots.length - 1)];
    if (at) this.deps.sparkle(this.deps.offset.x + at.x, this.deps.offset.y + at.y);
  }
}

function frame(id: string, state = 'default'): string {
  return frameName(id, state, 0);
}
