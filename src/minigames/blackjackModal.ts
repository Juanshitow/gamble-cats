/**
 * Blackjack (docs/GDD.md §8). La mesa en media luna ocupa casi toda la pantalla y a la izquierda
 * queda la barra de la apuesta (la misma de la Ruleta): eliges una ficha y cada click en el círculo
 * pone una; el click derecho la saca. REPARTIR cobra lo que hay en el círculo.
 *
 * Las cartas las decide el core en cada jugada (repartir, pedir, doblar, plantarse) y quedan
 * guardadas: acá solo se muestran. El Crupier las saca del zapato y las desliza por el paño; las tuyas
 * se dan vuelta al llegar, la tapada de la casa recién al final. Mientras decides se ven, siempre, la
 * probabilidad de pasarte si pides y la de que se pase la casa.
 * Cuando juega la casa, cada carta que puede pasarla viene despacio y con latidos (suspenso honesto:
 * solo cuando esa carta importa). Un click en la mesa apura sin cambiar nada.
 */
import Decimal from 'break_eternity.js';
import { ATLAS, BACKGROUNDS, frameName } from '../../art/assetKeys';
import {
  BET_CIRCLE,
  BLACKJACK_DEALER,
  BLACKJACK_DEALER_SIZE,
  BLACKJACK_BULBS,
  BLACKJACK_DISCARD,
  BLACKJACK_PRIZE,
  BLACKJACK_PURSE,
  BLACKJACK_SHOE,
  BLACKJACK_TABLE,
  CARD,
  CARD_BIG,
  type CardSize,
  DEALER_CARDS,
  DOUBLE_STACK,
  FELT_LINES,
  HAND_BUTTONS,
  PLAYER_CARDS,
} from '../../art/backgrounds/blackjackLayout';
import { ROULETTE_PILE } from '../../art/backgrounds/rouletteLayout';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import { formatClock, formatPercent } from '../core/format';
import {
  blackjackOdds,
  blackjackOutcome,
  blackjackRtp,
  bustChance,
  cardRank,
  dealerPeeks,
  handTotal,
  houseBustChance,
  isBust,
  isNatural,
  type BlackjackMove,
  type Card,
} from '../core/minigames/blackjack';
import { tableChips, tablePayout } from '../core/minigames/table';
import type { BlackjackHand } from '../core/state';
import { BLACKJACK_PAYS, BLACKJACK_RULES, type TableId } from '../data/minigames';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import {
  CARD_FLIGHT_MS,
  CARD_FLIP_MS,
  cardFlightAt,
  cardSlot,
  flipFrameAt,
} from '../fx/cardFlight';
import { effectsReduced, shake } from '../fx/effects';
import type { Pt } from '../fx/math';
import { getLang, t } from '../i18n';
import { makeButton } from '../ui/button';
import { curvedText, panel, pixelText } from '../ui/pixel';
import { BlackjackDecor } from './blackjackDecor';
import { BulbRing } from './bulbs';
import { ChipBar, chipLabel, chipLook, type BarKey, type ChipTool } from './chipBar';
import type { ChipLook } from './rouletteDecor';
import { BIG_MULT, CENTER_X, TableModal, type PayRow } from './tableModal';

/** La mesa, pegada al borde derecho; a su izquierda, la barra de la apuesta (como en la Ruleta). */
const TABLE = { x: SCREEN.width - 6 - BLACKJACK_TABLE.w, y: 42 } as const;
const BAR = { x: 6, y: TABLE.y, w: TABLE.x - 12, h: BLACKJACK_TABLE.h, pad: 6 } as const;
/** La línea de abajo de la mesa: ayudas, probabilidades de la mano y qué salió. */
const SUMMARY = { x: TABLE.x + BLACKJACK_TABLE.w / 2, y: TABLE.y + BLACKJACK_TABLE.h + 12, h: 20 };
const SUMMARY_PAD = 9;
/** El cartito con el total de cada mano, a la izquierda de sus cartas. */
const TOTAL = { w: 30, h: 16, gap: 4 } as const;
/** Las fichas del círculo: cuántas se ven de cada pila y cuánto sube cada una. */
const STACK = { shown: 4, step: ROULETTE_PILE.step, base: 6 } as const;
/** El medio del Crupier, en la pantalla. */
const SPOT_X = TABLE.x + BLACKJACK_DEALER.x + BLACKJACK_DEALER_SIZE.w / 2;
/** En qué parte del vuelo (0 a 1) tus cartas pasan a su tamaño grande. */
const GROW_AT = 0.4;
/** Los tiempos de la mano (ms a velocidad normal; un click en la mesa los apura). */
const PACE = {
  between: 340,
  slide: 160,
  peek: 1100,
  reveal: 380,
  draw: 560,
  suspense: 1300,
  result: 420,
  hold: 700,
} as const;
const HURRY_SPEED = 3;
const BEAT_MS = 430;

type Phase = 'idle' | 'dealing' | 'deciding' | 'house' | 'done';
type Side = 'player' | 'dealer';

interface Chip {
  value: Decimal;
  look: ChipLook;
}

/** Una carta en la mesa: cuál es, su dibujo y si ya se ve. */
interface CardView {
  card: Card;
  img: Phaser.GameObjects.Image;
  up: boolean;
}

/** Algo que se mueve con el reloj de la mesa (así un click lo apura todo junto). */
interface Motion {
  img: Phaser.GameObjects.Image;
  from: Pt;
  to: Pt;
  start: number;
  dur: number;
  lift: number;
  /** El tamaño de la carta. Las tuyas salen chicas del zapato y crecen a mitad de camino, al acercarse. */
  size: CardSize;
  grow?: boolean;
  /** Se da vuelta al llegar: el estado de la cara (`c0`…`c51`). */
  face?: string;
  flipped?: boolean;
}

interface HandButton {
  move: BlackjackMove;
  box: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.BitmapText;
  x: number;
}

const sum = (chips: readonly Chip[]): Decimal =>
  chips.reduce((total, c) => total.add(c.value), new Decimal(0));
const copyHand = (h: BlackjackHand): BlackjackHand => ({
  ...h,
  player: [...h.player],
  dealer: [...h.dealer],
});
const faceOf = (card: Card): string => `c${card}`;

export class BlackjackModal extends TableModal {
  protected readonly table: TableId = 'blackjack';
  protected override readonly chanceDecimals: number = 1;
  protected override readonly rtpDecimals: number = 1;
  protected override readonly ownPanels: boolean = true;
  private phase: Phase = 'idle';
  /** Lo que hay en el círculo (y, si doblaste, lo que pusiste al lado). */
  private chips: Chip[] = [];
  private doubled: Chip[] = [];
  /** Las fichas pagadas de la última mano, para Repetir. */
  private lastPaid: Chip[] = [];
  private values: Decimal[] = [];
  private tool: ChipTool = 0;
  /** La mano que se está mostrando (una copia: el core la cambia en su lugar). */
  private hand: BlackjackHand | null = null;
  private cards: Record<Side, CardView[]> = { player: [], dealer: [] };
  private motions: Motion[] = [];
  private steps: { at: number; fn: () => void }[] = [];
  /** Ya saltó "¡TE PASASTE!" en esta mano (al pedir o doblar). */
  private bustShown = false;
  private clock = 0;
  private cursor = 0;
  private speed = 1;
  private root: Phaser.GameObjects.Container | null = null;
  private decor: BlackjackDecor | null = null;
  private bulbs: BulbRing | null = null;
  private bar: ChipBar | null = null;
  private summary: Phaser.GameObjects.Container | null = null;
  private totals: Partial<
    Record<Side, { box: Phaser.GameObjects.Container; text: Phaser.GameObjects.BitmapText }>
  > = {};
  private stacks: Phaser.GameObjects.Image[] = [];
  private buttons: HandButton[] = [];

  protected title(): string {
    return t('blackjack.title');
  }

  protected goal(): string {
    return t('blackjack.goal');
  }

  protected payRows(): readonly PayRow[] {
    const o = blackjackOdds();
    return [
      {
        label: t('blackjack.natural'),
        note: t('blackjack.naturalNote'),
        mult: BLACKJACK_PAYS.natural,
        chance: o.natural,
      },
      {
        label: t('blackjack.win'),
        note: t('blackjack.winNote'),
        mult: BLACKJACK_PAYS.win,
        chance: o.win + o.winDouble,
      },
      {
        label: t('blackjack.push'),
        note: t('blackjack.pushNote'),
        mult: BLACKJACK_PAYS.push,
        chance: o.push + o.pushDouble,
      },
    ];
  }

  protected loseChance(): number {
    const o = blackjackOdds();
    return o.lose + o.loseDouble;
  }

  protected override loseLabel(): string {
    return t('blackjack.lost');
  }

  /** La base multiplica por la propina; al doblar, lo que pones de más no la lleva. */
  protected override rtp(): number {
    const tip = this.session.core.vipModifiers().tableTip;
    return blackjackRtp(tip) / (1 + tip);
  }

  private paid(): Decimal {
    return sum(this.chips.filter((c) => c.look !== 'gold'));
  }

  /** Hasta cuánto se puede poner: tu dinero, hasta el tope. */
  private limit(): Decimal {
    const { core } = this.session;
    return Decimal.min(core.state.money, core.betCap()).floor();
  }

  private gift(): Chip | undefined {
    return this.chips.find((c) => c.look === 'gold');
  }

  private lookOf(i: number): ChipLook {
    return chipLook(i, this.values.length);
  }

  // ---- Armado ------------------------------------------------------------------------------------

  protected build(): void {
    const s = this.scene;
    const root = this.own(s.add.container(TABLE.x, TABLE.y).setDepth(this.depth + 1));
    this.root = root;
    const felt = s.add
      .image(0, 0, BACKGROUNDS.blackjackTable.key)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.onTable());
    this.decor = new BlackjackDecor(
      {
        scene: s,
        rng: this.rng,
        offset: TABLE,
        sparkle: (x, y) => this.particles.burst('sparkle', x, y, 1, { tint: paletteInt('gold_4') }),
        every: (ms, fn) => this.every(ms, fn),
        after: (ms, fn) => this.after(ms, fn),
        tracks: (obj) => this.tracks(obj),
      },
      {
        hop: (side) => {
          this.particles.burst('confetti', SPOT_X + side * 70, TABLE.y + 50, 9, {
            tint: [paletteInt('velvet_3'), paletteInt('gold_3'), paletteInt('white')],
          });
        },
        growl: () => sfx().play('dealer_angry', { vary: false }),
        thump: (slam) => {
          sfx().play('table_thump', { volume: slam ? 1 : 0.55, pitch: slam ? 1 : 1.25 });
          shake(this.scene, slam ? 2 : 1, slam ? 110 : 60);
        },
      },
    );
    this.bulbs = new BulbRing(s, BLACKJACK_BULBS);
    // Los textos del tapete siguen la curva de la mesa (más altos a los costados).
    const curve = (dx: number): number => -Math.round((dx * dx) / FELT_LINES.curve);
    const pays = curvedText(
      s,
      FELT_LINES.pays.x,
      FELT_LINES.pays.y,
      t('blackjack.feltPays'),
      'gold_3',
      1,
      curve,
    );
    const rule = curvedText(
      s,
      FELT_LINES.rule.x,
      FELT_LINES.rule.y,
      t('blackjack.feltRule'),
      'gold_2',
      1,
      curve,
    );
    const { x: cx, y: cy, rx, ry } = BET_CIRCLE;
    const circle = s.add
      .zone(cx - rx - 6, cy - ry - 6, rx * 2 + 12, ry * 2 + 12)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    circle.on('pointerdown', (p: Phaser.Input.Pointer) =>
      p.rightButtonDown() ? this.takeChip() : this.putChip(),
    );
    circle.on('pointerover', () => {
      if (this.phase === 'idle' && this.chips.length === 0) this.showSummary(t('blackjack.hint'));
    });
    registerSnapPoint('table_ui_circle', TABLE.x + cx, TABLE.y + cy);
    root.add([felt, pays, rule, ...this.decor.layers, circle]);
    root.add(this.bulbs.images);
    for (const side of ['dealer', 'player'] as const) this.totals[side] = this.makeTotal();
    this.summary = this.own(s.add.container(SUMMARY.x, SUMMARY.y).setDepth(this.depth + 1));
    this.buildBar();
    this.buildHandButtons();
    this.buildOdds();

    s.events.on('update', this.onUpdate);
    this.updateRack(true);
    root.setY(-BLACKJACK_TABLE.h - 60);
    s.tweens.add({ targets: root, y: TABLE.y, duration: 320, ease: 'Back.easeOut' });
    // Una mano sin cobrar (recargaste a mitad): vuelve a la mesa tal como estaba.
    const pending = this.session.core.state.blackjack;
    if (pending) this.resume(pending);
    else this.setPhase('idle');
  }

  private buildBar(): void {
    this.bar = new ChipBar({
      scene: this.scene,
      depth: this.depth,
      own: (obj) => this.own(obj),
      box: BAR,
      onTable: t('blackjack.onTable'),
      gift: t('roulette.gift'),
      main: { text: t('blackjack.deal'), key: 'deal', onClick: () => this.deal() },
      buttons: {
        undo: { text: t('roulette.undo'), hint: 'blackjack.undoHint', onClick: () => this.undo() },
        clear: {
          text: t('roulette.clear'),
          hint: 'blackjack.clearHint',
          onClick: () => this.clear(),
        },
        rebet: {
          text: t('roulette.rebet'),
          hint: 'blackjack.rebetHint',
          onClick: () => this.rebet(),
        },
        double: {
          text: '×2',
          hint: 'blackjack.chipsDoubleHint',
          onClick: () => this.doubleChips(),
        },
      },
      onPick: (tool) => this.pickTool(tool),
      hint: (text) => this.showSummary(text),
    });
  }

  /** PEDIR, PLANTARSE y DOBLAR, sobre el tapete (solo se ven cuando te toca). */
  private buildHandButtons(): void {
    const s = this.scene;
    const { y, w, h, xs } = HAND_BUTTONS;
    const moves: [BlackjackMove, () => void][] = [
      ['hit', () => this.hit()],
      ['stand', () => this.stand()],
      ['double', () => this.doubleDown()],
    ];
    this.buttons = moves.map(([move, fn], i) => {
      const x = TABLE.x + (xs[i] ?? 0);
      const label = pixelText(s, 0, 0, '', 'cream').setOrigin(0.5, 0.5);
      const box = s.add
        .container(x, TABLE.y + y, [panel(s, -w / 2, -h / 2, w, h), label])
        .setDepth(this.depth + 3)
        .setSize(w, h)
        .setVisible(false);
      makeButton(box, fn);
      box.on('pointerover', () => this.showSummary(t(`blackjack.${move}Hint`)));
      box.on('pointerout', () => this.showSummary());
      this.own(box);
      return { move, box, label, x };
    });
  }

  private makeTotal(): {
    box: Phaser.GameObjects.Container;
    text: Phaser.GameObjects.BitmapText;
  } {
    const s = this.scene;
    const text = pixelText(s, 0, 0, '', 'cream').setOrigin(0.5, 0.5);
    const box = s.add
      .container(0, 0, [panel(s, -TOTAL.w / 2, -TOTAL.h / 2, TOTAL.w, TOTAL.h), text])
      .setVisible(false);
    this.root?.add(box);
    this.tracks(box);
    return { box, text };
  }

  protected teardown(): void {
    this.scene.events.off('update', this.onUpdate);
    this.root = null;
    this.decor = null;
    this.bulbs = null;
    this.bar = null;
    this.summary = null;
    this.totals = {};
    this.stacks = [];
    this.buttons = [];
    this.cards = { player: [], dealer: [] };
    this.motions = [];
    this.steps = [];
    this.hand = null;
    this.chips = [];
    this.doubled = [];
    this.phase = 'idle';
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.playing = phase === 'dealing' || phase === 'deciding' || phase === 'house';
    const deciding = phase === 'deciding';
    for (const b of this.buttons) {
      b.box.setVisible(deciding);
      if (deciding) registerSnapPoint(`table_ui_${b.move}`, b.x, b.box.y);
      else removeSnapPoint(`table_ui_${b.move}`);
    }
    if (phase === 'dealing' || phase === 'house') {
      registerSnapPoint('table_ui_hurry', TABLE.x + DEALER_CARDS.x, TABLE.y + DEALER_CARDS.y + 15);
    } else {
      removeSnapPoint('table_ui_hurry');
    }
    if (phase === 'deciding') this.speed = 1;
    this.bulbs?.set(phase === 'dealing' || phase === 'house' ? 'spin' : 'idle', 160);
    if (phase !== 'done') this.showSummary();
    this.refresh();
  }

  // ---- La línea de abajo -------------------------------------------------------------------------

  private showSummary(text?: string): void {
    const box = this.summary;
    if (!box) return;
    box.removeAll(true);
    const line = text ?? this.defaultSummary();
    if (!line) return;
    const label = pixelText(this.scene, 0, 0, line, 'cream').setOrigin(0.5, 0.5);
    const w = Math.ceil(label.width) + SUMMARY_PAD * 2;
    box.add([panel(this.scene, -Math.round(w / 2), -SUMMARY.h / 2, w, SUMMARY.h), label]);
  }

  private defaultSummary(): string {
    if (this.phase === 'dealing' || this.phase === 'house') return t('blackjack.hurry');
    if (this.phase === 'deciding') return this.decideLine();
    if (this.phase === 'done') return '';
    if (this.chips.length === 0) return t('blackjack.hint');
    const stake = this.gift() ? this.session.core.freeStake() : sum(this.chips);
    const tip = this.session.core.vipModifiers().tableTip;
    return t('blackjack.summary', {
      total: this.session.money(stake),
      win: this.session.money(tablePayout(stake, BLACKJACK_PAYS.win, tip)),
      natural: this.session.money(tablePayout(stake, BLACKJACK_PAYS.natural, tip)),
    });
  }

  /** Mientras decides: la de pasarte si pides y la de que se pase la casa con lo que muestra. */
  private decideLine(): string {
    const hand = this.hand;
    const up = hand?.dealer[0];
    if (!hand || up === undefined) return '';
    const lang = getLang();
    return t('blackjack.decide', {
      hit: t('blackjack.bustIfHit', { chance: formatPercent(bustChance(hand.player), lang, 0) }),
      house: t('blackjack.houseBusts', {
        card: this.rankName(up),
        chance: formatPercent(houseBustChance(up), lang, 0),
      }),
    });
  }

  private rankName(card: Card): string {
    const rank = cardRank(card);
    if (rank === 1) return t('blackjack.ace');
    return ['J', 'Q', 'K'][rank - 11] ?? String(rank);
  }

  /** "17", "7/17" si el As todavía puede valer 1, o "21". Solo cuenta las cartas que se ven. */
  private totalLabel(cards: readonly Card[]): string {
    const { total, soft } = handTotal(cards);
    if (soft && total < BLACKJACK_RULES.target) {
      return t('blackjack.soft', { low: total - 10, high: total });
    }
    return String(total);
  }

  // ---- Las fichas --------------------------------------------------------------------------------

  private updateRack(force = false): void {
    if (!force && (this.chips.length > 0 || this.playing)) return;
    const values = tableChips(this.limit());
    const same =
      values.length === this.values.length && values.every((v, i) => v.eq(this.values[i] ?? 0));
    if (same && !force) return;
    this.values = values;
    if (typeof this.tool === 'number') this.tool = Math.min(this.tool, values.length - 1);
    this.bar?.setChips(values.map((v) => chipLabel(this.session, v)));
  }

  private pickTool(tool: ChipTool): void {
    if (this.deps.covered()) return;
    if (tool === 'gift' && this.session.core.tableStatus('blackjack').freePlays <= 0) return;
    this.tool = tool;
    sfx().play('click_pop', { pitch: 1.3, volume: 0.5, vary: false });
    if (tool === 'gift') this.showSummary(t('blackjack.giftHint'));
    this.refresh();
  }

  /** Pone la ficha elegida en el círculo (si alcanza). Con una mano en juego, el click apura. */
  private putChip(): void {
    if (this.deps.covered()) return;
    if (this.playing) {
      this.onTable();
      return;
    }
    this.leaveResult();
    this.toggleOdds(false);
    if (this.tool === 'gift') {
      if (this.session.core.tableStatus('blackjack').freePlays <= 0 || this.gift()) return;
      // La ficha dorada va sola en el círculo.
      this.chips = [{ value: this.session.core.freeStake(), look: 'gold' }];
    } else {
      const value = this.values[this.tool];
      if (!value) return;
      const kept = this.chips.filter((c) => c.look !== 'gold');
      const limit = this.limit();
      if (sum(kept).add(value).gt(limit)) {
        this.refuse(null, t('roulette.overLimit', { money: this.session.money(limit) }));
        return;
      }
      this.chips = [...kept, { value, look: this.lookOf(this.tool) }];
    }
    this.renderCircle(true);
    const pitch = 0.9 + Math.min(this.chips.length, 8) * 0.04;
    sfx().play('chip_drop', { pitch, volume: 0.7, vary: true });
    this.afterChange();
  }

  private takeChip(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    if (!this.chips.pop()) return;
    this.renderCircle();
    sfx().play('chip_drop', { pitch: 0.9, volume: 0.45, vary: true });
    this.afterChange();
  }

  private undo(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    if (!this.chips.pop()) {
      this.refuse('undo');
      return;
    }
    this.renderCircle();
    sfx().play('chip_drop', { pitch: 0.9, volume: 0.45, vary: true });
    this.afterChange();
  }

  private clear(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    if (this.chips.length === 0) {
      this.refuse('clear');
      return;
    }
    this.chips = [];
    this.renderCircle();
    sfx().play('table_lose', { pitch: 1.4, volume: 0.4, vary: false });
    this.afterChange();
  }

  /** Vuelve a poner las fichas pagadas de la última mano. */
  private rebet(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    const limit = this.limit();
    if (this.lastPaid.length === 0) {
      this.refuse('rebet');
      return;
    }
    if (sum(this.lastPaid).gt(limit)) {
      this.refuse('rebet', t('roulette.overLimit', { money: this.session.money(limit) }));
      return;
    }
    this.chips = this.lastPaid.map((c) => ({ ...c }));
    this.renderCircle(true);
    sfx().play('chip_drop', { pitch: 1.1, volume: 0.7, vary: false });
    this.afterChange();
  }

  /** Duplica lo que hay en el círculo (si entra en lo que puedes apostar). */
  private doubleChips(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    const paid = this.chips.filter((c) => c.look !== 'gold');
    const limit = this.limit();
    if (paid.length === 0 || sum(paid).mul(2).gt(limit)) {
      const text = paid.length
        ? t('roulette.overLimit', { money: this.session.money(limit) })
        : undefined;
      this.refuse('double', text);
      return;
    }
    this.chips = [...paid, ...paid.map((c) => ({ ...c }))];
    this.renderCircle(true);
    sfx().play('chip_drop', { pitch: 1.3, volume: 0.7, vary: false });
    this.afterChange();
  }

  private afterChange(): void {
    this.updateRack();
    this.showSummary();
    this.refresh();
  }

  /** No se pudo: suena, tiembla el botón (si hay) y, si hace falta, se dice por qué. */
  private refuse(button: BarKey | 'main' | null, why?: string): void {
    sfx().play('cant_afford', { vary: false });
    if (why) this.showSummary(why);
    this.bar?.shake(button);
  }

  /** Las pilas del círculo: la apuesta y, si doblaste, la de al lado (con `pop`, saltan). */
  private renderCircle(pop = false): void {
    const root = this.root;
    if (!root) return;
    for (const img of this.stacks) img.destroy();
    this.stacks = [];
    const pile = (chips: readonly Chip[], at: Pt): void => {
      const images = chips.slice(-STACK.shown).map((chip, i) =>
        this.scene.add
          .image(
            at.x,
            at.y + STACK.base - i * STACK.step,
            ATLAS.key,
            frameName('roulette_pile', chip.look, 0),
          )
          // Apoya en el centro de abajo, en píxeles enteros.
          .setDisplayOrigin(Math.floor(ROULETTE_PILE.w / 2), ROULETTE_PILE.h),
      );
      root.add(images);
      this.stacks.push(...images);
      const top = images.at(-1);
      if (!pop || !top || effectsReduced()) return;
      top.setScale(1.5);
      this.scene.tweens.add({
        targets: this.tracks(top),
        scale: 1,
        duration: 150,
        ease: 'Back.easeOut',
      });
    };
    pile(this.chips, BET_CIRCLE);
    pile(this.doubled, DOUBLE_STACK);
  }

  /** Montos, esperas y qué se puede apretar (el dinero y los ingresos cambian con la ventana abierta). */
  protected override refresh(): void {
    super.refresh();
    const { core } = this.session;
    if (!this.bar) return;
    this.updateRack();
    const status = core.tableStatus('blackjack');
    const waiting = status.waitMs > 0;
    const limit = this.limit();
    const paid = this.paid();
    const idle = !this.playing;
    const giftOn = status.freePlays > 0 || this.gift() !== undefined;
    if (!giftOn && this.tool === 'gift') this.tool = this.values.length - 1;
    const has = this.chips.length > 0;
    // Recién cobrada, con el círculo vacío, REPARTIR repite la mano anterior.
    const repeat = this.phase === 'done' && !has ? sum(this.lastPaid) : paid;
    this.bar.paint({
      tool: this.tool,
      fits: this.values.map((v) => paid.add(v).lte(limit)),
      gift: {
        visible: giftOn,
        sub: this.gift() ? t('blackjack.giftPlaced') : this.session.money(core.freeStake()),
      },
      total: this.session.money(this.gift() ? core.freeStake() : sum(this.chips)),
      limit: t('roulette.limit', { money: this.session.money(limit) }),
      wait: {
        waiting,
        done: 1 - status.waitMs / Math.max(1, status.totalMs),
        text: waiting
          ? t('casino.ready', { time: formatClock(status.waitMs) })
          : paid.gt(0)
            ? t('casino.wait', { time: formatClock(core.betWait(paid)) })
            : '',
      },
      enabled: {
        undo: idle && has,
        clear: idle && has,
        rebet: idle && this.lastPaid.length > 0,
        double: idle && paid.gt(0) && paid.mul(2).lte(limit),
      },
      main: idle && (repeat.gt(0) ? !waiting && repeat.lte(limit) : this.gift() !== undefined),
    });
    // Tus fichas al costado: lo que no está en el círculo (en la mano, ya está cobrado).
    const purse = this.playing ? core.state.money : core.state.money.sub(paid);
    this.decor?.setPurse(
      purse,
      this.values,
      this.values.map((_, i) => this.lookOf(i)),
    );
    this.decor?.setWaiting(waiting && !this.playing);
    if (this.phase === 'deciding') this.paintHandButtons();
  }

  /** Los botones de la mano: DOBLAR, apagado si no se puede. */
  private paintHandButtons(): void {
    const canDouble = this.session.core.canDoubleBlackjack();
    for (const b of this.buttons) {
      const on = b.move !== 'double' || canDouble;
      b.label.setText(t(`blackjack.${b.move}`)).setTint(paletteInt(on ? 'cream' : 'grey_1'));
    }
  }

  // ---- El reloj de la mesa -----------------------------------------------------------------------

  /** Encola algo `ms` después de lo último encolado (en el reloj de la mesa, que se puede apurar). */
  private step(ms: number, fn: () => void): void {
    if (this.steps.length === 0 && this.motions.length === 0) {
      this.clock = 0;
      this.cursor = 0;
    }
    this.cursor = Math.max(this.cursor, this.clock) + ms;
    this.steps.push({ at: this.cursor, fn });
  }

  /**
   * Como `step`, pero contando desde ahora y sin correr la cola: para lo que pasa mientras se ve otra
   * cosa (el total de una carta que llega). Dentro de un paso, `step` lo mandaría al final de todo.
   */
  private soon(ms: number, fn: () => void): void {
    if (this.steps.length === 0 && this.motions.length === 0) {
      this.clock = 0;
      this.cursor = 0;
    }
    const at = this.clock + ms;
    const i = this.steps.findIndex((st) => st.at > at);
    this.steps.splice(i < 0 ? this.steps.length : i, 0, { at, fn });
    this.cursor = Math.max(this.cursor, at);
  }

  private readonly onUpdate = (_time: number, delta: number): void => {
    this.bulbs?.update();
    if (this.steps.length === 0 && this.motions.length === 0) return;
    this.clock += delta * this.speed;
    this.moveCards();
    while (this.steps.length > 0 && (this.steps[0]?.at ?? Infinity) <= this.clock) {
      this.steps.shift()?.fn();
    }
  };

  private moveCards(): void {
    this.motions = this.motions.filter((m) => {
      const t = (this.clock - m.start) / m.dur;
      if (t < 0) return true;
      const p = cardFlightAt(m.from, m.to, t, m.lift);
      if (m.grow) {
        const far = t < GROW_AT;
        m.img.setFrame(frameName(far ? CARD.id : m.size.id, 'back', 0));
        // Crece desde el centro.
        if (far) {
          p.x += Math.floor((m.size.w - CARD.w) / 2);
          p.y += Math.floor((m.size.h - CARD.h) / 2);
        }
      }
      m.img.setPosition(p.x, p.y);
      if (t < 1) return true;
      m.grow = false;
      if (!m.face) return false;
      if (!m.flipped) {
        m.flipped = true;
        sfx().play('card_flip', { volume: 0.7, vary: true });
      }
      const ft = (this.clock - m.start - m.dur) / CARD_FLIP_MS;
      const frame = flipFrameAt(ft);
      m.img.setFrame(frameName(m.size.id, frame ?? m.face, 0));
      return frame !== null;
    });
  }

  /** Un click en la mesa: con una mano en curso la apura; si no, explica qué hacer. */
  private onTable(): void {
    if (this.deps.covered()) return;
    if (this.phase === 'dealing' || this.phase === 'house') {
      this.speed = HURRY_SPEED;
      return;
    }
    if (this.phase !== 'idle') return;
    this.toggleOdds(false);
    sfx().play('click_pop', { pitch: 1.2, volume: 0.5, vary: false });
    this.showSummary(t('blackjack.hint'));
  }

  // ---- Las cartas --------------------------------------------------------------------------------

  private center(side: Side): Pt {
    return side === 'dealer' ? DEALER_CARDS : PLAYER_CARDS;
  }

  /** Las tuyas son más grandes: las tienes enfrente. */
  private sizeOf(side: Side): CardSize {
    return side === 'dealer' ? CARD : CARD_BIG;
  }

  /**
   * Una carta más para `side`: sale del zapato, vuela a su lugar (las otras se corren para que la
   * mano quede centrada) y, si va a la vista, se da vuelta al llegar. `instant`: ya está ahí.
   */
  private addCard(side: Side, card: Card, up: boolean, instant = false): void {
    const root = this.root;
    if (!root) return;
    const views = this.cards[side];
    const n = views.length + 1;
    const center = this.center(side);
    const size = this.sizeOf(side);
    views.forEach((v, i) => {
      const to = cardSlot(center, n, i, size);
      if (instant) v.img.setPosition(to.x, to.y);
      else this.move(v.img, to, PACE.slide, 0, size);
    });
    const to = cardSlot(center, n, n - 1, size);
    const mouth = BLACKJACK_SHOE.mouth;
    const from = {
      x: mouth.x - Math.floor(size.sprite.w / 2),
      y: mouth.y - Math.floor(size.h / 2),
    };
    const img = this.scene.add
      .image(instant ? to.x : from.x, instant ? to.y : from.y, ATLAS.key)
      .setOrigin(0, 0)
      .setFrame(frameName(instant ? size.id : CARD.id, instant && up ? faceOf(card) : 'back', 0));
    root.add(img);
    views.push({ card, img, up });
    if (instant) {
      this.paintTotal(side);
      return;
    }
    this.decor?.deal();
    sfx().play('card_deal', { vary: true });
    this.motions.push({
      img,
      from,
      to,
      start: this.clock,
      dur: CARD_FLIGHT_MS,
      lift: 10,
      size,
      grow: size !== CARD,
      ...(up ? { face: faceOf(card) } : {}),
    });
    // El total se actualiza cuando la carta ya se ve.
    this.soon(CARD_FLIGHT_MS + (up ? CARD_FLIP_MS : 0), () => this.paintTotal(side));
  }

  private move(
    img: Phaser.GameObjects.Image,
    to: Pt,
    dur: number,
    lift: number,
    size: CardSize,
  ): void {
    // Si todavía se estaba dando vuelta, que termine de una (si no, quedaría de canto).
    for (const m of this.motions)
      if (m.img === img && m.face) img.setFrame(frameName(m.size.id, m.face, 0));
    this.motions = this.motions.filter((m) => m.img !== img);
    this.motions.push({
      img,
      from: { x: img.x, y: img.y },
      to,
      start: this.clock,
      dur,
      lift,
      size,
    });
  }

  /** Da vuelta la carta tapada de la casa. */
  private revealHole(): void {
    const hole = this.cards.dealer[1];
    if (!hole || hole.up) return;
    hole.up = true;
    this.decor?.flip();
    const at = { x: hole.img.x, y: hole.img.y };
    this.motions.push({
      img: hole.img,
      from: at,
      to: at,
      start: this.clock,
      dur: 1,
      lift: 0,
      size: CARD,
    });
    const motion = this.motions[this.motions.length - 1];
    if (motion) motion.face = faceOf(hole.card);
    this.soon(CARD_FLIP_MS + 20, () => this.paintTotal('dealer'));
  }

  /** El cartito con el total de lo que se ve, a la izquierda de la mano. Con 21, brilla. */
  private paintTotal(side: Side): void {
    const total = this.totals[side];
    if (!total) return;
    const visible = this.cards[side].filter((v) => v.up).map((v) => v.card);
    total.box.setVisible(visible.length > 0);
    if (visible.length === 0) return;
    const size = this.sizeOf(side);
    const first = cardSlot(this.center(side), this.cards[side].length, 0, size);
    total.box.setPosition(first.x - TOTAL.gap - TOTAL.w / 2, first.y + Math.floor(size.h / 2));
    const { total: value } = handTotal(visible);
    const color: PaletteName =
      value > BLACKJACK_RULES.target
        ? 'velvet_3'
        : value === BLACKJACK_RULES.target
          ? 'gold_4'
          : 'cream';
    total.text.setText(this.totalLabel(visible)).setTint(paletteInt(color));
    if (value !== BLACKJACK_RULES.target || effectsReduced()) return;
    this.scene.tweens.killTweensOf(total.box);
    total.box.setScale(1);
    this.scene.tweens.add({ targets: total.box, scale: 1.25, duration: 120, yoyo: true });
  }

  /** Las cartas de la mano anterior se van a la bandeja de las usadas. */
  private discard(): void {
    for (const side of ['player', 'dealer'] as const) {
      for (const v of this.cards[side]) {
        const img = v.img;
        if (effectsReduced()) {
          img.destroy();
          continue;
        }
        this.scene.tweens.killTweensOf(img);
        // Se alejan: las tuyas vuelven al tamaño de las de la casa.
        const size = this.sizeOf(side);
        img.setFrame(frameName(CARD.id, v.up ? faceOf(v.card) : 'back', 0));
        img.x += Math.floor((size.w - CARD.w) / 2);
        img.y += Math.floor((size.h - CARD.h) / 2);
        this.scene.tweens.add({
          targets: this.tracks(img),
          x: BLACKJACK_DISCARD.top.x - Math.floor(CARD.sprite.w / 2),
          y: BLACKJACK_DISCARD.top.y - 12,
          alpha: 0,
          duration: 260,
          ease: 'Quad.easeIn',
          onComplete: () => img.destroy(),
        });
      }
      this.cards[side] = [];
      this.totals[side]?.box.setVisible(false);
    }
    this.motions = [];
  }

  // ---- Jugar -------------------------------------------------------------------------------------

  /** La base no tiene botones de apuesta en esta mesa: repartir es el botón de la barra. */
  protected play(): boolean {
    return this.deal();
  }

  /** REPARTIR: cobra lo que hay en el círculo y reparte. Con una mano en curso, apura. */
  private deal(): boolean {
    if (this.deps.covered()) return false;
    if (this.playing) {
      this.onTable();
      return false;
    }
    this.toggleOdds(false);
    // Recién cobrada una mano, REPARTIR vuelve a jugar lo mismo (como Repetir y repartir).
    if (this.phase === 'done') {
      this.leaveResult();
      if (this.chips.length === 0) {
        this.chips = this.lastPaid.map((c) => ({ ...c }));
        this.renderCircle(true);
      }
    }
    const { core } = this.session;
    const status = core.tableStatus('blackjack');
    const gift = this.gift();
    const paid = this.chips.filter((c) => c.look !== 'gold');
    if (this.chips.length === 0) {
      this.refuse('main', t('blackjack.empty'));
      return false;
    }
    if (!gift && status.waitMs > 0) {
      this.refuse('main', t('roulette.waitFirst', { time: formatClock(status.waitMs) }));
      return false;
    }
    const hand = core.dealBlackjack(gift ? 'free' : sum(paid));
    if (!hand) {
      const text = t('roulette.overLimit', { money: this.session.money(this.limit()) });
      this.refuse('main', text);
      return false;
    }
    if (!gift) {
      this.deps.onBet({ x: TABLE.x + BET_CIRCLE.x, y: TABLE.y + BET_CIRCLE.y });
      this.lastPaid = paid.map((c) => ({ ...c }));
    }
    this.startHand(hand);
    return true;
  }

  /** Reparte: tú, la casa a la vista, tú, la casa tapada. Después, si hace falta, espía. */
  private startHand(dealt: BlackjackHand): void {
    this.bustShown = false;
    const hand = copyHand(dealt);
    this.hand = hand;
    this.speed = 1;
    this.setPhase('dealing');
    const [p1, p2] = hand.player;
    const [up, hole] = hand.dealer;
    if (p1 === undefined || p2 === undefined || up === undefined || hole === undefined) return;
    this.addCard('player', p1, true);
    this.step(PACE.between, () => this.addCard('dealer', up, true));
    this.step(PACE.between, () => this.addCard('player', p2, true));
    this.step(PACE.between, () => this.addCard('dealer', hole, false));
    this.step(PACE.between + CARD_FLIP_MS, () => this.afterDeal());
  }

  /** Con un As o un 10 a la vista, la casa espía; si alguien tiene Blackjack, la mano termina. */
  private afterDeal(): void {
    const hand = this.hand;
    const up = hand?.dealer[0];
    if (!hand || up === undefined) return;
    if (dealerPeeks(up)) {
      this.decor?.peek();
      this.showSummary(t('blackjack.peek'));
      this.step(PACE.peek, () => {
        if (!isNatural(hand.dealer)) this.showSummary(t('blackjack.peekNone'));
        this.afterPeek();
      });
      return;
    }
    this.afterPeek();
  }

  private afterPeek(): void {
    const hand = this.hand;
    if (!hand) return;
    if (hand.done) {
      this.houseTurn();
      return;
    }
    this.decor?.yourTurn();
    this.setPhase('deciding');
  }

  /** Mano a medias tras recargar: las cartas, tal como estaban. */
  private resume(pending: BlackjackHand): void {
    this.bustShown = false;
    const hand = copyHand(pending);
    this.hand = hand;
    const look = pending.free ? 'gold' : this.lookFor(pending.stake);
    this.chips = [{ value: pending.free ? this.session.core.freeStake() : pending.stake, look }];
    this.doubled = pending.doubled ? this.chips.map((c) => ({ ...c })) : [];
    if (!pending.free) this.lastPaid = this.chips.map((c) => ({ ...c }));
    this.renderCircle();
    for (const card of hand.player) this.addCard('player', card, true, true);
    hand.dealer.slice(0, 2).forEach((card, i) => this.addCard('dealer', card, i === 0, true));
    if (hand.done) {
      this.setPhase('house');
      this.houseTurn();
    } else {
      this.decor?.yourTurn();
      this.setPhase('deciding');
    }
  }

  /** El dibujo de la ficha más grande que entra en ese monto. */
  private lookFor(stake: Decimal): ChipLook {
    let i = 0;
    this.values.forEach((v, k) => {
      if (v.lte(stake)) i = k;
    });
    return this.lookOf(i);
  }

  private hit(): void {
    if (this.deps.covered() || this.phase !== 'deciding') return;
    const dealt = this.session.core.hitBlackjack();
    if (!dealt) return;
    const hand = copyHand(dealt);
    this.hand = hand;
    const card = hand.player[hand.player.length - 1];
    if (card === undefined) return;
    this.setPhase('dealing');
    this.addCard('player', card, true);
    this.step(CARD_FLIGHT_MS + CARD_FLIP_MS + 120, () => {
      if (!hand.done) {
        this.decor?.yourTurn();
        this.setPhase('deciding');
        return;
      }
      if (isBust(hand.player)) this.shoutBust();
      this.houseTurn();
    });
  }

  private stand(): void {
    if (this.deps.covered() || this.phase !== 'deciding') return;
    const dealt = this.session.core.standBlackjack();
    if (!dealt) return;
    this.hand = copyHand(dealt);
    sfx().play('click_pop', { pitch: 0.9, vary: false });
    this.houseTurn();
  }

  /** DOBLAR: pones otra vez tu apuesta (la casa, si era gratis), una carta y te plantas. */
  private doubleDown(): void {
    if (this.deps.covered() || this.phase !== 'deciding') return;
    const { core } = this.session;
    const hand = this.hand;
    if (!hand) return;
    if (!core.canDoubleBlackjack()) {
      const why =
        hand.player.length > 2
          ? t('blackjack.doubleLate')
          : t('blackjack.doubleNoMoney', { money: this.session.money(hand.stake) });
      sfx().play('cant_afford', { vary: false });
      this.showSummary(why);
      this.shakeButton('double');
      return;
    }
    const dealt = core.doubleBlackjack();
    if (!dealt) return;
    const next = copyHand(dealt);
    this.hand = next;
    if (!next.free) this.deps.onBet({ x: TABLE.x + DOUBLE_STACK.x, y: TABLE.y + DOUBLE_STACK.y });
    this.doubled = this.chips.map((c) => ({ ...c }));
    this.renderCircle(true);
    sfx().play('chip_drop', { pitch: 1.2, volume: 0.7, vary: false });
    const card = next.player[next.player.length - 1];
    if (card === undefined) return;
    this.setPhase('dealing');
    this.addCard('player', card, true);
    this.step(CARD_FLIGHT_MS + CARD_FLIP_MS + 160, () => {
      if (isBust(next.player)) this.shoutBust();
      this.houseTurn();
    });
  }

  private shakeButton(move: BlackjackMove): void {
    const b = this.buttons.find((x) => x.move === move);
    if (!b || effectsReduced()) return;
    this.scene.tweens.killTweensOf(b.box);
    b.box.setX(b.x);
    this.scene.tweens.add({ targets: b.box, x: b.x + 2, duration: 40, yoyo: true, repeat: 2 });
  }

  /**
   * Juega la casa: da vuelta su carta tapada y pide hasta 17 (las cartas ya las decidió el core). La
   * carta que puede pasarla (con 12 a 16) viene despacio y con latidos; las demás, a su ritmo.
   */
  private houseTurn(): void {
    const hand = this.hand;
    if (!hand) return;
    this.setPhase('house');
    this.step(PACE.reveal, () => this.revealHole());
    const playerOut = isBust(hand.player);
    for (let i = this.cards.dealer.length; i < hand.dealer.length; i++) {
      const card = hand.dealer[i];
      if (card === undefined) continue;
      const before = handTotal(hand.dealer.slice(0, i)).total;
      const tense = !playerOut && before >= 12 && before < BLACKJACK_RULES.dealerStands;
      if (tense) {
        const beats = Math.floor(PACE.suspense / BEAT_MS);
        this.step(PACE.reveal, () => this.decor?.yourTurn());
        for (let b = 0; b < beats; b++) {
          this.step(b === 0 ? 0 : BEAT_MS, () =>
            sfx().play('heartbeat', { volume: 0.6, vary: false }),
          );
        }
        this.step(BEAT_MS, () => this.addCard('dealer', card, true));
      } else {
        this.step(PACE.draw, () => this.addCard('dealer', card, true));
      }
    }
    this.step(CARD_FLIGHT_MS + CARD_FLIP_MS + PACE.result, () => {
      if (isBust(hand.dealer)) {
        this.popup(t('blackjack.outcome.houseBust'), DEALER_CARDS, 'gold_4');
      }
      this.payOut();
    });
  }

  private payOut(): void {
    const hand = this.hand;
    const result = this.session.core.claimBlackjack();
    this.setPhase('done');
    if (!result || !hand) {
      this.decor?.rest();
      return;
    }
    const outcome = blackjackOutcome(hand.player, hand.dealer);
    this.decor?.react(outcome);
    this.showSummary(
      t('blackjack.out', {
        you: this.handName(hand.player, 'you'),
        house: this.handName(hand.dealer, 'house'),
      }),
    );
    const prize = { x: TABLE.x + BLACKJACK_PRIZE.x, y: TABLE.y + BLACKJACK_PRIZE.y };
    const staked = Decimal.max(1, result.stake);
    const mult = result.payout.div(staked).toNumber();
    if (result.payout.lte(0)) {
      // La casa se lleva tus fichas a su caja.
      this.sweepCircle('house');
      sfx().play(outcome === 'houseNatural' ? 'dealer_party' : 'table_lose', { vary: false });
      if (outcome !== 'bust') this.popup(t(`blackjack.outcome.${outcome}`), PLAYER_CARDS, 'cream');
      else if (!this.bustShown) this.popup(t('blackjack.outcome.bust'), PLAYER_CARDS, 'velvet_3');
      this.refresh();
      return;
    }
    if (outcome === 'push') {
      this.sweepCircle('purse');
    } else {
      // La casa paga de su caja al círculo, y todo se va al cartel del premio.
      for (const chip of [...this.chips, ...this.doubled].slice(-3)) {
        this.decor?.pay(chip.look, BET_CIRCLE, 0);
      }
      this.after(PACE.hold, () => this.sweepCircle('prize'));
      this.bulbs?.set('win');
    }
    this.showBanner(
      t(`blackjack.outcome.${outcome}`),
      `+${this.session.money(result.payout)}`,
      mult,
      prize,
    );
    const party = {
      x: TABLE.x + PLAYER_CARDS.x,
      y: TABLE.y + PLAYER_CARDS.y + CARD_BIG.h / 2,
      top: TABLE.y + 20,
    };
    if (outcome === 'natural') {
      this.celebrate(Math.max(mult, BIG_MULT), party);
      this.coinRain();
    } else {
      this.celebrate(mult, party);
    }
    this.deps.onPaid(result, prize, mult);
    this.refresh();
  }

  /** "Tú 20", "Te pasaste", "la casa Blackjack"… (lo que terminó teniendo cada uno). */
  private handName(cards: readonly Card[], who: 'you' | 'house'): string {
    if (isBust(cards)) return t(who === 'you' ? 'blackjack.youBust' : 'blackjack.houseBust');
    const n = isNatural(cards) ? t('blackjack.natural') : String(handTotal(cards).total);
    return t(who === 'you' ? 'blackjack.youHad' : 'blackjack.houseHad', { n });
  }

  /** Cerrar a mitad de la mano: te plantas y se cobra igual. */
  protected settle(): void {
    const result = this.session.core.claimBlackjack();
    this.chips = [];
    this.doubled = [];
    this.steps = [];
    this.motions = [];
    if (!result || result.payout.lte(0)) return;
    const mult = result.payout.div(Decimal.max(1, result.stake)).toNumber();
    this.deps.onPaid(result, { x: CENTER_X, y: 160 }, mult);
  }

  /** Antes de apostar otra vez: se van el cartel, las cartas y lo que quedó en el círculo. */
  private leaveResult(): void {
    if (this.phase !== 'done') return;
    this.clearBanner();
    this.discard();
    this.hand = null;
    this.doubled = [];
    this.setPhase('idle');
  }

  // ---- Juice -----------------------------------------------------------------------------------------

  /**
   * Las fichas del círculo se deslizan a la caja de la casa (perdiste), a tus pilas (empate) o al
   * cartel del premio (ganaste), y se apagan. Con Reducir efectos, desaparecen.
   */
  private sweepCircle(to: 'house' | 'purse' | 'prize'): void {
    const all = [...this.chips, ...this.doubled];
    const images = this.stacks;
    this.stacks = [];
    this.chips = [];
    this.doubled = [];
    const decor = this.decor;
    const counts = new Map<ChipLook, number>();
    for (const c of all) counts.set(c.look, (counts.get(c.look) ?? 0) + 1);
    const landed = (): void => {
      if (to !== 'house') return;
      for (const [look, count] of counts) decor?.collect(look, count);
    };
    const top = all[all.length - 1]?.look ?? 'c0';
    const purse = BLACKJACK_PURSE.slots[0] ?? { x: 0, y: 0 };
    const target =
      to === 'house'
        ? (decor?.houseTop(top) ?? BET_CIRCLE)
        : to === 'purse'
          ? purse
          : BLACKJACK_PRIZE;
    if (effectsReduced() || images.length === 0) {
      for (const img of images) img.destroy();
      landed();
      return;
    }
    images.forEach((img, i) => {
      this.scene.tweens.add({
        targets: this.tracks(img),
        x: target.x,
        y: target.y,
        alpha: 0,
        delay: i * 25,
        duration: 380,
        ease: 'Quad.easeIn',
        onComplete: () => {
          img.destroy();
          if (i === 0) landed();
        },
      });
    });
    this.after(420, () => sfx().play('chip_drop', { pitch: 0.7, volume: 0.5, vary: false }));
  }

  private shoutBust(): void {
    this.bustShown = true;
    this.popup(t('blackjack.outcome.bust'), PLAYER_CARDS, 'velvet_3');
  }

  /**
   * Un cartel grande que salta sobre una mano ("¡TE PASASTE!") y se va. Lleva fondo oscuro y un filete
   * de su color: va encima de las cartas y tiene que leerse igual.
   */
  private popup(text: string, at: Pt, color: PaletteName): void {
    const root = this.root;
    if (!root) return;
    const s = this.scene;
    const text2 = pixelText(s, 0, 0, text, color, 2).setOrigin(0.5, 0.5);
    const even = (n: number): number => 2 * Math.ceil(n / 2);
    const back = s.add
      .rectangle(0, 0, even(text2.width + 16), even(text2.height + 8), paletteInt('ink'), 0.92)
      .setStrokeStyle(2, paletteInt(color));
    const { h } = at === PLAYER_CARDS ? CARD_BIG : CARD;
    const label = s.add.container(at.x, at.y + h / 2, [back, text2]);
    root.add(this.tracks(label));
    if (effectsReduced()) {
      this.after(1300, () => label.destroy());
      return;
    }
    label.setScale(0.4);
    this.scene.tweens.chain({
      targets: label,
      tweens: [
        { scale: 1, duration: 180, ease: 'Back.easeOut' },
        { y: label.y - 14, alpha: 0, delay: 900, duration: 500, ease: 'Quad.easeIn' },
      ],
      onComplete: () => label.destroy(),
    });
  }

  /** Blackjack natural: unas monedas que caen de arriba (con Reducir efectos, no). */
  private coinRain(): void {
    if (effectsReduced()) return;
    for (let i = 0; i < 7; i++) {
      this.after(i * 110, () =>
        this.particles.burst('coin', this.rng.int(TABLE.x + 60, SCREEN.width - 60), -8, 4),
      );
    }
  }
}
