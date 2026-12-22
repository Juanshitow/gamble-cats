/**
 * Ruleta europea (docs/GDD.md §8). La mesa ocupa casi toda la pantalla y a la izquierda queda la
 * barra de la apuesta: eliges una ficha (cuatro valores redondos según lo que puedes apostar, y la
 * dorada de la casa si el Crupier te regaló una jugada) y cada click en el tapete pone una; el click
 * derecho la saca. GIRAR cobra todo lo que hay en la mesa. Las probabilidades, en un desplegable.
 *
 * El número lo decidió el core al apostar. La Gata Ruleta lanza la bola, que corre al revés por la
 * pista, cae, rebota en los separadores y queda en su casilla; la rueda frena con esa casilla arriba.
 * En los rebotes la cámara se acerca al doble (con Reducir efectos, no se mueve). Un click en la mesa
 * apura el giro sin cambiar el resultado. Al cobrar, la casa se lleva las pilas que perdieron.
 */
import Decimal from 'break_eternity.js';
import type { Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, FONT_SMALL, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import {
  OUTSIDE_BETS,
  ROULETTE_BALL,
  ROULETTE_CHIP_STATES,
  ROULETTE_BOARD,
  ROULETTE_BULBS,
  ROULETTE_FRAME_SIZE,
  ROULETTE_GEOM,
  ROULETTE_PRIZE,
  ROULETTE_TABLE,
  columnCell,
  dozenCell,
  numberCell,
  outsideCell,
  type Rect,
} from '../../art/backgrounds/rouletteLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import { formatClock, formatPercent } from '../core/format';
import {
  ROULETTE_MAX,
  ROULETTE_POCKETS,
  rouletteBest,
  rouletteChance,
  rouletteChips,
  rouletteColor,
  rouletteCoverage,
  rouletteMult,
  roulettePayMult,
  roulettePocket,
  rouletteWins,
  sameRouletteBet,
  type RouletteColor,
} from '../core/minigames/roulette';
import { tablePayout } from '../core/minigames/table';
import type { RouletteSpin, RouletteWager } from '../core/state';
import type { RouletteBet, TableId } from '../data/minigames';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { RouletteDecor, type ChipLook } from './rouletteDecor';
import { effectsReduced, shake } from '../fx/effects';
import type { Pt } from '../fx/math';
import {
  planRouletteSpin,
  rouletteHops,
  rouletteSpinAt,
  type BallPhase,
  type SpinPlan,
} from '../fx/rouletteSpin';
import { getLang, t, type I18nKey } from '../i18n';
import { makeButton } from '../ui/button';
import { panel, pixelText } from '../ui/pixel';
import { BulbRing } from './bulbs';
import { BIG_MULT, CENTER_X, PAY_PANEL_W, TableModal, type PayRow } from './tableModal';

/** La mesa, pegada al borde derecho; a su izquierda, la barra de la apuesta. */
const TABLE = { x: SCREEN.width - 6 - ROULETTE_TABLE.w, y: 42 } as const;
/** El centro de la rueda en la pantalla (sin la cámara acercada). */
const WHEEL: Pt = { x: TABLE.x + ROULETTE_GEOM.cx, y: TABLE.y + ROULETTE_GEOM.cy };
const BAR = { x: 6, y: TABLE.y, w: TABLE.x - 12, h: ROULETTE_TABLE.h, pad: 6 } as const;
/** Dentro de la barra (y desde su borde de arriba): las fichas, lo apostado y los botones. */
const RACK = { top: 21, rowH: 20, giftH: 26 } as const;
const INFO = { label: 134, total: 144, limit: 167, wait: 179, bar: 192 } as const;
const BTN = { y: 200, h: 18, gap: 4 } as const;
const SPIN_BTN = { y: 248, h: 30 } as const;
/** Cuánto se ven las pilas que ganaron antes de irse al cartel del premio. */
const WIN_HOLD_MS = 700;
/** La línea de abajo: lo que hay en la mesa, lo que se toca o lo que salió. */
const SUMMARY = { x: TABLE.x + ROULETTE_TABLE.w / 2, y: TABLE.y + ROULETTE_TABLE.h + 12, h: 20 };
const SUMMARY_PAD = 9;
/** El botón de las probabilidades, a la izquierda del ✕. */
const ODDS = { right: SCREEN.width - 33, y: 6, w: 104, h: 20 } as const;
/** La cámara se acerca al doble (entero: los píxeles quedan limpios) mientras la bola rebota. */
const ZOOM = { scale: 2, inMs: 420, outMs: 380 } as const;
const HURRY_SPEED = 4;
const ROLL_SOUND_MS = 230;
const BEAT_MS = 430;
/** Desde el borde derecho de una casilla ancha hasta el centro de la pila. */
const CHIP_INSET = 10;
/** Cuántas fichas se ven en una pila y cuánto sube cada una. */
const STACK = { shown: 3, step: 2 } as const;
const SHAKE = { px: 2, ms: 40, times: 3 } as const;

const COLOR_TEXT: Readonly<Record<RouletteColor, PaletteName>> = {
  red: 'velvet_3',
  black: 'cream',
  green: 'rare_uncommon',
};

type Phase = 'idle' | 'spinning' | 'done';

/** Una ficha puesta en el tapete. La de la casa (\`look\` 'gold') no se paga. */
interface Chip {
  bet: RouletteBet;
  value: Decimal;
  look: ChipLook;
}

/** Las 50 apuestas del tapete: los 37 números, las 3 docenas, las 3 columnas y las 4 de afuera. */
const FELT_BETS: readonly RouletteBet[] = [
  ...Array.from({ length: ROULETTE_POCKETS }, (_, number): RouletteBet => ({
    kind: 'number',
    number,
  })),
  ...([1, 2, 3] as const).map((dozen): RouletteBet => ({ kind: 'dozen', dozen })),
  ...([1, 2, 3] as const).map((column): RouletteBet => ({ kind: 'column', column })),
  ...OUTSIDE_BETS.map((kind): RouletteBet => ({ kind })),
];

function cellOf(bet: RouletteBet): Rect {
  if (bet.kind === 'number') return numberCell(bet.number);
  if (bet.kind === 'dozen') return dozenCell(bet.dozen);
  if (bet.kind === 'column') return columnCell(bet.column);
  return outsideCell(bet.kind);
}

/** Dónde va la pila: en un número (y en las columnas) lo tapa, como en la mesa de verdad; en las
 * casillas anchas va a la derecha, para que se siga leyendo. */
function stackAt(bet: RouletteBet): Pt {
  const r = cellOf(bet);
  const centered = bet.kind === 'number' || bet.kind === 'column';
  return {
    x: centered ? r.x + Math.round(r.w / 2) : r.x + r.w - CHIP_INSET,
    y: r.y + Math.round(r.h / 2) + 1,
  };
}

/** Un nombre corto para los puntos de las capturas: `red`, `dozen2`, `col3`, `n17`. */
function betKey(bet: RouletteBet): string {
  if (bet.kind === 'number') return `n${bet.number}`;
  if (bet.kind === 'dozen') return `dozen${bet.dozen}`;
  if (bet.kind === 'column') return `col${bet.column}`;
  return bet.kind;
}

const wagerOf = (c: Chip): RouletteWager => ({ bet: c.bet, stake: c.value });
const sum = (chips: readonly Chip[]): Decimal =>
  chips.reduce((total, c) => total.add(c.value), new Decimal(0));

/** Un marco de 1 px hecho con cuatro rayitas (los trazos de Graphics no caen justo en los píxeles). */
class Frame {
  readonly parts: Phaser.GameObjects.Rectangle[];
  constructor(scene: Scene, color: PaletteName) {
    this.parts = Array.from({ length: 4 }, () =>
      scene.add.rectangle(0, 0, 1, 1, paletteInt(color)).setOrigin(0, 0).setVisible(false),
    );
  }
  show(r: Rect | null): void {
    const [top, bottom, left, right] = this.parts;
    if (!r || !top || !bottom || !left || !right) {
      for (const p of this.parts) p.setVisible(false);
      return;
    }
    top.setPosition(r.x, r.y).setSize(r.w + 1, 1);
    bottom.setPosition(r.x, r.y + r.h).setSize(r.w + 1, 1);
    left.setPosition(r.x, r.y).setSize(1, r.h + 1);
    right.setPosition(r.x + r.w, r.y).setSize(1, r.h + 1);
    for (const p of this.parts) p.setVisible(true);
  }
  setVisible(on: boolean): void {
    for (const p of this.parts) p.setVisible(on);
  }
}

/** Una fila de la barra con su ficha (o la de la casa). */
interface RackRow {
  box: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Rectangle;
  chip: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.BitmapText;
  /** Solo la de la casa: lo que vale (o que ya está en el tapete). */
  sub?: Phaser.GameObjects.BitmapText;
}

interface BarButton {
  box: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.BitmapText;
  x: number;
}

export class RouletteModal extends TableModal {
  protected readonly table: TableId = 'roulette';
  protected override readonly chanceDecimals: number = 1;
  protected override readonly rtpDecimals: number = 1;
  protected override readonly ownPanels: boolean = true;
  private phase: Phase = 'idle';
  /**
   * Las fichas del tapete, en el orden en que se pusieron. Se recuerdan al cerrar y abrir la
   * ventana: no se cobran hasta girar.
   */
  private chips: Chip[] = [];
  /** Las fichas pagadas de la última tirada (para Repetir). */
  private lastPaid: Chip[] = [];
  /** Lo que valen las fichas de la barra, de la más chica a la más grande. */
  private values: Decimal[] = [];
  /** La ficha elegida: el lugar en `values` o la de la casa. */
  private tool: number | 'gift' = 0;
  /** Dónde quedó la rueda: al volver a abrir la ventana sigue ahí. */
  private restFrame = 0;
  /** El último número que salió (lo muestra el marcador con la rueda quieta). */
  private last: number | null = null;
  private spin: RouletteSpin | null = null;
  private plan: SpinPlan | null = null;
  private elapsed = 0;
  private speed = 1;
  private ballPhase: BallPhase = 'track';
  private hops = 0;
  private landed = false;
  private zoomed = false;
  private nextRoll = 0;
  private nextBeat = 0;
  private hovered: RouletteBet | null = null;
  private root: Phaser.GameObjects.Container | null = null;
  private wheel: Phaser.GameObjects.Image | null = null;
  private ball: Phaser.GameObjects.Image | null = null;
  /** La gata, la caja de fichas, tus fichas, el brillo y la luz (rouletteDecor.ts). */
  private decor: RouletteDecor | null = null;
  private hover: Frame | null = null;
  private wins: Frame[] = [];
  private winBlink: Phaser.Time.TimerEvent | null = null;
  private stacks = new Map<string, Phaser.GameObjects.Image[]>();
  private boardNumber: Phaser.GameObjects.BitmapText | null = null;
  private boardWord: Phaser.GameObjects.BitmapText | null = null;
  private summary: Phaser.GameObjects.Container | null = null;
  private bulbs: BulbRing | null = null;
  private rack: RackRow[] = [];
  private giftRow: RackRow | null = null;
  private totalText: Phaser.GameObjects.BitmapText | null = null;
  private limitText: Phaser.GameObjects.BitmapText | null = null;
  private waitLine: Phaser.GameObjects.BitmapText | null = null;
  private waitTrack: Phaser.GameObjects.Rectangle | null = null;
  private waitProgress: Phaser.GameObjects.Rectangle | null = null;
  private buttons: Record<'undo' | 'clear' | 'rebet' | 'double', BarButton> | null = null;
  private spinButton: BarButton | null = null;
  private odds: Phaser.GameObjects.Container | null = null;
  private oddsArrow: Phaser.GameObjects.Rectangle[] = [];

  protected title(): string {
    return t('roulette.title');
  }

  protected goal(): string {
    return t('roulette.goal');
  }

  protected payRows(): readonly PayRow[] {
    const row = (label: string, note: string, bet: RouletteBet): PayRow => ({
      label,
      note,
      mult: rouletteMult(bet),
      chance: rouletteChance(bet),
    });
    return [
      row(t('roulette.colors'), t('roulette.pays1'), { kind: 'red' }),
      row(t('roulette.parity'), t('roulette.pays1'), { kind: 'even' }),
      row(t('roulette.dozen'), t('roulette.pays2'), { kind: 'dozen', dozen: 1 }),
      row(t('roulette.column'), t('roulette.pays2'), { kind: 'column', column: 1 }),
      row(t('roulette.number'), t('roulette.pays35'), { kind: 'number', number: 0 }),
    ];
  }

  /** Con lo que hay en el tapete, la de que no cobre ninguna pila. */
  protected loseChance(): number {
    return 1 - rouletteCoverage(this.chips.map(wagerOf));
  }

  protected override loseLabel(): string {
    return t('roulette.lost');
  }

  protected override extraOdds(): readonly { label: string; value: string }[] {
    return [{ label: t('roulette.zero'), value: formatPercent(1 / ROULETTE_POCKETS, getLang()) }];
  }

  protected override rtp(): number {
    const red: RouletteBet = { kind: 'red' };
    return rouletteChance(red) * rouletteMult(red);
  }

  protected override payNote(): string {
    return t('roulette.spread');
  }

  /** Lo que pagaste (sin la ficha de la casa). */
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

  // ---- Armado ------------------------------------------------------------------------------------

  protected build(): void {
    const s = this.scene;
    const root = this.own(s.add.container(TABLE.x, TABLE.y).setDepth(this.depth + 1));
    this.root = root;
    const felt = s.add
      .image(0, 0, BACKGROUNDS.rouletteTable.key)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.onTable());
    const half = ROULETTE_FRAME_SIZE / 2;
    this.wheel = s.add
      .image(
        ROULETTE_GEOM.cx - half,
        ROULETTE_GEOM.cy - half,
        BACKGROUNDS.rouletteWheel.key,
        String(this.restFrame),
      )
      .setOrigin(0, 0);
    this.ball = s.add
      .image(0, 0, ATLAS.key, frameName('roulette_ball', 'default', 0))
      .setOrigin(0, 0)
      .setVisible(false);
    this.decor = new RouletteDecor({
      scene: s,
      rng: this.rng,
      offset: TABLE,
      sparkle: (x, y) => this.particles.burst('sparkle', x, y, 1, { tint: paletteInt('gold_4') }),
      every: (ms, fn) => this.every(ms, fn),
      after: (ms, fn) => this.after(ms, fn),
      tracks: (obj) => this.tracks(obj),
    });
    const b = ROULETTE_BOARD;
    this.boardNumber = this.tracks(
      pixelText(s, b.x + b.w / 2, b.y + 19, '', 'gold_3', 2).setOrigin(0.5, 0.5),
    );
    this.boardWord = this.tracks(
      pixelText(s, b.x + b.w / 2, b.y + b.h - 10, '', 'grey_2').setOrigin(0.5, 0.5),
    );
    this.bulbs = new BulbRing(s, ROULETTE_BULBS);
    root.add([
      felt,
      this.decor.spot,
      this.wheel,
      this.decor.glint,
      this.ball,
      ...this.decor.layers,
      this.boardNumber,
      this.boardWord,
    ]);
    root.add(this.bulbs.images);
    this.buildFelt(root);
    this.summary = this.own(s.add.container(SUMMARY.x, SUMMARY.y).setDepth(this.depth + 1));
    this.buildBar();
    this.buildOdds();

    s.events.on('update', this.onUpdate);
    this.updateRack(true);
    // Una tirada pagada y sin cobrar (recargaste a mitad del giro): gira otra vez y cae igual.
    const pending = this.session.core.state.roulette;
    if (pending) {
      this.chips = this.chipsOf(pending);
      const paid = this.chips.filter((c) => c.look !== 'gold');
      if (paid.length > 0) this.lastPaid = paid.map((c) => ({ ...c }));
    }
    this.renderStacks();
    this.setPhase('idle');
    root.setY(-ROULETTE_TABLE.h - 60);
    s.tweens.add({ targets: root, y: TABLE.y, duration: 320, ease: 'Back.easeOut' });
    if (pending) this.start(pending);
  }

  /** Los números y palabras del tapete, y una zona invisible por apuesta para poner fichas. */
  private buildFelt(root: Phaser.GameObjects.Container): void {
    const s = this.scene;
    const parts: Phaser.GameObjects.GameObject[] = [];
    const label = (r: Rect, text: string): void => {
      parts.push(
        pixelText(s, r.x + Math.ceil(r.w / 2), r.y + Math.ceil(r.h / 2), text, 'cream').setOrigin(
          0.5,
          0.5,
        ),
      );
    };
    for (let n = 0; n <= ROULETTE_MAX; n++) label(numberCell(n), String(n));
    for (const d of [1, 2, 3]) label(dozenCell(d), `${(d - 1) * 12 + 1}-${d * 12}`);
    for (const c of [1, 2, 3]) label(columnCell(c), t('roulette.columnCell'));
    label(outsideCell('even'), t('roulette.even'));
    label(outsideCell('odd'), t('roulette.odd'));
    this.hover = new Frame(s, 'gold_3');
    for (const bet of FELT_BETS) {
      const r = cellOf(bet);
      const zone = s.add
        .zone(r.x, r.y, r.w, r.h)
        .setOrigin(0, 0)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => this.onHover(bet));
      zone.on('pointerout', () => this.onHover(null));
      zone.on('pointerdown', (p: Phaser.Input.Pointer) =>
        p.rightButtonDown() ? this.takeChip(bet) : this.putChip(bet),
      );
      parts.push(zone);
      registerSnapPoint(
        `table_ui_felt_${betKey(bet)}`,
        TABLE.x + r.x + Math.round(r.w / 2),
        TABLE.y + r.y + Math.round(r.h / 2),
      );
    }
    root.add([...parts, ...this.hover.parts]);
  }

  /** La barra de la izquierda: las fichas, lo apostado, los botones y GIRAR. */
  private buildBar(): void {
    const s = this.scene;
    const { x, y, w, h, pad } = BAR;
    const box = this.own(s.add.container(x, y).setDepth(this.depth + 1));
    this.totalText = pixelText(s, w / 2, INFO.total, '', 'gold_3', 2).setOrigin(0.5, 0);
    this.limitText = pixelText(s, w / 2, INFO.limit, '', 'grey_2').setOrigin(0.5, 0);
    this.waitLine = pixelText(s, w / 2, INFO.wait, '', 'grey_2').setOrigin(0.5, 0);
    const barW = w - pad * 2;
    this.waitTrack = s.add.rectangle(pad, INFO.bar, barW, 4, paletteInt('ink')).setOrigin(0, 0);
    this.waitProgress = s.add
      .rectangle(pad, INFO.bar, barW, 4, paletteInt('rare_special'))
      .setOrigin(0, 0);
    box.add([
      panel(s, 0, 0, w, h),
      pixelText(s, w / 2, 7, t('casino.bet'), 'gold_3').setOrigin(0.5, 0),
      pixelText(s, w / 2, INFO.label, t('roulette.onTable'), 'grey_2').setOrigin(0.5, 0),
      this.totalText,
      this.limitText,
      this.waitLine,
      this.waitTrack,
      this.waitProgress,
    ]);

    // Las fichas de la barra: una fila por valor y, si el Crupier regaló una jugada, la de la casa.
    const rowW = w - pad * 2;
    const row = (cy: number, rh: number, onPick: () => void, key: string): RackRow => {
      const glow = s.add
        .rectangle(-rowW / 2, -rh / 2, rowW, rh, paletteInt('gold_1'))
        .setOrigin(0, 0)
        .setVisible(false);
      const chip = s.add.image(-rowW / 2 + 10, 0, ATLAS.key, frameName('roulette_chip', 'c0', 0));
      const label = pixelText(s, -rowW / 2 + 22, -6, '', 'gold_3');
      const rowBox = s.add
        .container(x + w / 2, y + cy, [glow, chip, label])
        .setDepth(this.depth + 2)
        .setSize(rowW, rh);
      makeButton(rowBox, onPick);
      this.own(rowBox);
      if (key !== 'gift') registerSnapPoint(`table_ui_chip_${key}`, x + w / 2, y + cy);
      return { box: rowBox, glow, chip, label };
    };
    this.rack = ROULETTE_CHIP_STATES.map((_, i) =>
      row(RACK.top + i * RACK.rowH + RACK.rowH / 2, RACK.rowH, () => this.pickTool(i), String(i)),
    );
    const giftY = RACK.top + ROULETTE_CHIP_STATES.length * RACK.rowH + 2 + RACK.giftH / 2;
    const gift = row(giftY, RACK.giftH, () => this.pickTool('gift'), 'gift');
    gift.chip.setFrame(frameName('roulette_chip', 'gold', 0));
    gift.label.setY(-11).setText(t('roulette.gift')).setTint(paletteInt('gold_4'));
    gift.sub = pixelText(s, -rowW / 2 + 22, 1, '', 'cream');
    gift.box.add(gift.sub);
    this.giftRow = gift;

    // Los botones: Quitar y Borrar arriba; Repetir y ×2 abajo.
    const half = (rowW - BTN.gap) / 2;
    const wide = Math.round(rowW * 0.66);
    const button = (
      bx: number,
      by: number,
      bw: number,
      text: string,
      key: string,
      hint: I18nKey,
      fn: () => void,
    ): BarButton => {
      const label = pixelText(s, 0, 0, text, 'cream').setOrigin(0.5, 0.5);
      const cx = x + pad + bx + bw / 2;
      const cy = y + by + BTN.h / 2;
      const b = s.add
        .container(cx, cy, [panel(s, -bw / 2, -BTN.h / 2, bw, BTN.h), label])
        .setDepth(this.depth + 2)
        .setSize(bw, BTN.h);
      makeButton(b, fn);
      b.on('pointerover', () => this.showSummary(t(hint)));
      b.on('pointerout', () => this.showSummary());
      this.own(b);
      registerSnapPoint(`table_ui_${key}`, cx, cy);
      return { box: b, label, x: cx };
    };
    const row2 = BTN.y + BTN.h + BTN.gap;
    this.buttons = {
      undo: button(0, BTN.y, half, t('roulette.undo'), 'undo', 'roulette.undoHint', () =>
        this.undo(),
      ),
      clear: button(
        half + BTN.gap,
        BTN.y,
        half,
        t('roulette.clear'),
        'clear',
        'roulette.clearHint',
        () => this.clear(),
      ),
      rebet: button(0, row2, wide, t('roulette.rebet'), 'rebet', 'roulette.rebetHint', () =>
        this.rebet(),
      ),
      double: button(
        wide + BTN.gap,
        row2,
        rowW - wide - BTN.gap,
        '×2',
        'double',
        'roulette.doubleHint',
        () => this.double(),
      ),
    };
    const spinLabel = pixelText(s, 0, 0, t('roulette.spin'), 'gold_4', 2).setOrigin(0.5, 0.5);
    const cx = x + w / 2;
    const cy = y + SPIN_BTN.y + SPIN_BTN.h / 2;
    const spin = s.add
      .container(cx, cy, [panel(s, -rowW / 2, -SPIN_BTN.h / 2, rowW, SPIN_BTN.h), spinLabel])
      .setDepth(this.depth + 2)
      .setSize(rowW, SPIN_BTN.h);
    makeButton(spin, () => this.spinTable());
    this.own(spin);
    registerSnapPoint('table_ui_spin', cx, cy);
    this.spinButton = { box: spin, label: spinLabel, x: cx };
  }

  /** El botón "Probabilidades" arriba y su tabla de pagos, que se despliega debajo. */
  private buildOdds(): void {
    const s = this.scene;
    const { right, y, w, h } = ODDS;
    const label = pixelText(s, -w / 2 + 8, -5, t('roulette.odds'), 'cream');
    // La flechita: tres rayitas, de 5, 3 y 1 px.
    this.oddsArrow = [5, 3, 1].map((len, i) =>
      s.add
        .rectangle(w / 2 - 12 + (5 - len) / 2, -2 + i, len, 1, paletteInt('gold_3'))
        .setOrigin(0, 0),
    );
    const cx = right - w / 2;
    const cy = y + h / 2;
    const button = s.add
      .container(cx, cy, [panel(s, -w / 2, -h / 2, w, h), label, ...this.oddsArrow])
      .setDepth(this.depth + 3)
      .setSize(w, h);
    makeButton(button, () => this.toggleOdds());
    this.own(button);
    registerSnapPoint('table_ui_odds', cx, cy);
    this.odds = this.own(this.payPanel(right - PAY_PANEL_W, y + h + 2))
      .setDepth(this.depth + 4)
      .setVisible(false);
  }

  protected teardown(): void {
    this.scene.events.off('update', this.onUpdate);
    this.resetCamera();
    this.winBlink = null;
    this.root = null;
    this.wheel = null;
    this.ball = null;
    this.decor = null;
    this.hover = null;
    this.hovered = null;
    this.wins = [];
    this.stacks.clear();
    this.boardNumber = null;
    this.boardWord = null;
    this.summary = null;
    this.bulbs = null;
    this.rack = [];
    this.giftRow = null;
    this.totalText = null;
    this.limitText = null;
    this.waitLine = null;
    this.waitTrack = null;
    this.waitProgress = null;
    this.buttons = null;
    this.spinButton = null;
    this.odds = null;
    this.oddsArrow = [];
    this.spin = null;
    this.plan = null;
    this.phase = 'idle';
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.playing = phase === 'spinning';
    // Quieta, el marcador muestra el último número que salió (como en un casino de verdad).
    if (phase === 'idle') {
      if (this.last === null) this.board('?', 'gold_3');
      else this.showNumber(this.last);
    }
    if (phase !== 'done') this.showSummary();
    if (phase === 'spinning') {
      registerSnapPoint('table_ui_wheel', WHEEL.x, WHEEL.y);
    } else {
      removeSnapPoint('table_ui_wheel');
    }
    this.refresh();
  }

  private betName(bet: RouletteBet): string {
    switch (bet.kind) {
      case 'number':
        return t('roulette.bet.number', { n: bet.number });
      case 'dozen':
        return t('roulette.bet.dozen', { from: (bet.dozen - 1) * 12 + 1, to: bet.dozen * 12 });
      case 'column':
        return t('roulette.bet.column', { c: bet.column });
      default:
        return t(`roulette.bet.${bet.kind}`);
    }
  }

  /**
   * La línea de abajo. Sin texto: lo de siempre según lo que pasa (girando, cómo apurar; quieta, qué
   * hay en la mesa o cómo empezar; tocando una casilla, cuánto paga).
   */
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
    if (this.phase === 'spinning') return t('roulette.hurry');
    if (this.hovered && this.phase === 'idle') return this.cellInfo(this.hovered);
    if (this.chips.length === 0) return t('roulette.hint');
    const wagers = this.chips.map(wagerOf);
    const best = rouletteBest(wagers, this.session.core.vipModifiers().tableTip);
    return t('roulette.summary', {
      total: this.session.money(sum(this.chips)),
      best: this.session.money(best.payout),
      n: best.number,
      chance: formatPercent(rouletteCoverage(wagers), getLang(), 1),
    });
  }

  /** "Rojo: paga ×2 · 48,6%", y lo que ya tiene encima. */
  private cellInfo(bet: RouletteBet): string {
    const info = t('roulette.cell', {
      bet: this.betName(bet),
      mult: rouletteMult(bet),
      chance: formatPercent(rouletteChance(bet), getLang(), 1),
    });
    const on = sum(this.chips.filter((c) => sameRouletteBet(c.bet, bet)));
    return on.gt(0) ? t('roulette.cellOn', { info, money: this.session.money(on) }) : info;
  }

  /** El número en el marcador, en su color y con su color escrito abajo. */
  private showNumber(n: number): void {
    const color = rouletteColor(n);
    this.board(String(n), COLOR_TEXT[color], t(`roulette.color.${color}`), COLOR_TEXT[color]);
  }

  /** El marcador de la derecha: el número en grande y una palabra abajo. */
  private board(
    text: string,
    color: PaletteName,
    word = '',
    wordColor: PaletteName = 'grey_2',
  ): void {
    this.boardNumber?.setText(text).setTint(paletteInt(color));
    this.boardWord?.setText(word).setTint(paletteInt(wordColor));
  }

  // ---- Las fichas -----------------------------------------------------------------------------------

  /** Los valores de la barra según lo que puedes apostar ahora (solo con el tapete vacío). */
  private updateRack(force = false): void {
    if (!force && (this.chips.length > 0 || this.playing)) return;
    const values = rouletteChips(this.limit());
    const same =
      values.length === this.values.length && values.every((v, i) => v.eq(this.values[i] ?? 0));
    if (same && !force) return;
    this.values = values;
    if (typeof this.tool === 'number') this.tool = Math.min(this.tool, values.length - 1);
    this.rack.forEach((row, i) => {
      const value = values[i];
      row.box.setVisible(value !== undefined);
      if (!value) return;
      row.chip.setFrame(frameName('roulette_chip', this.lookOf(i), 0));
      row.label.setText(this.chipLabel(value));
    });
  }

  /** El valor de una ficha, sin ceros de más: "$10K" y no "$10,0K" (son valores redondos). */
  private chipLabel(value: Decimal): string {
    return this.session
      .money(value)
      .replace(/([.,])(\d+)(\D*)$/, (_, sep: string, digits: string, suffix: string) => {
        const kept = digits.replace(/0+$/, '');
        return (kept ? sep + kept : '') + suffix;
      });
  }

  /** El dibujo de la ficha `i` de la barra: la más grande siempre es la negra y dorada. */
  private lookOf(i: number): ChipLook {
    const offset = ROULETTE_CHIP_STATES.length - this.values.length;
    return ROULETTE_CHIP_STATES[i + offset] ?? 'c0';
  }

  /** Las fichas de una tirada guardada: cada pila con el dibujo de la ficha más grande que entra. */
  private chipsOf(spin: RouletteSpin): Chip[] {
    const look = (stake: Decimal): ChipLook => {
      let i = 0;
      this.values.forEach((v, k) => {
        if (v.lte(stake)) i = k;
      });
      return this.lookOf(i);
    };
    const chips: Chip[] = spin.wagers.map((w) => ({
      bet: w.bet,
      value: w.stake,
      look: look(w.stake),
    }));
    if (spin.gift) chips.push({ bet: spin.gift.bet, value: spin.gift.stake, look: 'gold' });
    return chips;
  }

  private pickTool(tool: number | 'gift'): void {
    if (this.deps.covered()) return;
    if (tool === 'gift' && this.session.core.tableStatus('roulette').freePlays <= 0) return;
    this.tool = tool;
    sfx().play('click_pop', { pitch: 1.3, volume: 0.5, vary: false });
    if (tool === 'gift') this.showSummary(t('roulette.giftHint'));
    this.refresh();
  }

  /** Antes de tocar el tapete otra vez: se van el resultado y las pilas que ganaron. */
  private leaveResult(): void {
    if (this.phase !== 'done') return;
    this.clearResult();
    this.setPhase('idle');
  }

  /** Pone la ficha elegida en esa casilla (si alcanza). Girando, el click apura. */
  private putChip(bet: RouletteBet): void {
    if (this.deps.covered()) return;
    if (this.playing) {
      this.onTable();
      return;
    }
    this.leaveResult();
    this.toggleOdds(false);
    const { core } = this.session;
    let chip: Chip;
    if (this.tool === 'gift') {
      if (core.tableStatus('roulette').freePlays <= 0) {
        this.tool = this.values.length - 1;
        this.refuse(null);
        return;
      }
      // Hay una sola ficha de la casa: si ya estaba en el tapete, se mueve.
      this.chips = this.chips.filter((c) => c.look !== 'gold');
      chip = { bet, value: core.freeStake(), look: 'gold' };
      this.renderStacks();
    } else {
      const value = this.values[this.tool];
      if (!value) return;
      const limit = this.limit();
      if (this.paid().add(value).gt(limit)) {
        this.refuse(null, t('roulette.overLimit', { money: this.session.money(limit) }));
        return;
      }
      chip = { bet, value, look: this.lookOf(this.tool) };
    }
    this.chips.push(chip);
    this.renderStack(bet, true);
    sfx().play('chip_drop', { pitch: 1.2, volume: 0.6, vary: true });
    this.afterChange();
  }

  /** Click derecho: saca la última ficha de esa casilla. */
  private takeChip(bet: RouletteBet): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    let i = this.chips.length - 1;
    while (i >= 0 && !sameRouletteBet(this.chips[i]?.bet ?? bet, bet)) i--;
    if (i < 0) return;
    this.chips.splice(i, 1);
    this.renderStack(bet);
    sfx().play('chip_drop', { pitch: 0.9, volume: 0.45, vary: true });
    this.afterChange();
  }

  private undo(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    const chip = this.chips.pop();
    if (!chip) {
      this.refuse(this.buttons?.undo ?? null);
      return;
    }
    this.renderStack(chip.bet);
    sfx().play('chip_drop', { pitch: 0.9, volume: 0.45, vary: true });
    this.afterChange();
  }

  private clear(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    if (this.chips.length === 0) {
      this.refuse(this.buttons?.clear ?? null);
      return;
    }
    this.chips = [];
    this.renderStacks();
    sfx().play('table_lose', { pitch: 1.4, volume: 0.4, vary: false });
    this.afterChange();
  }

  /** Vuelve a poner las fichas pagadas de la última tirada (la de la casa, si está, se queda). */
  private rebet(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    const limit = this.limit();
    if (this.lastPaid.length === 0) {
      this.refuse(this.buttons?.rebet ?? null);
      return;
    }
    if (sum(this.lastPaid).gt(limit)) {
      const text = t('roulette.overLimit', { money: this.session.money(limit) });
      this.refuse(this.buttons?.rebet ?? null, text);
      return;
    }
    const gift = this.gift();
    this.chips = this.lastPaid.map((c) => ({ ...c }));
    if (gift) this.chips.push(gift);
    this.renderStacks(true);
    sfx().play('chip_drop', { pitch: 1.1, volume: 0.7, vary: false });
    this.afterChange();
  }

  /** Duplica cada pila pagada (si entra en lo que puedes apostar). */
  private double(): void {
    if (this.deps.covered() || this.playing) return;
    this.leaveResult();
    const paid = this.chips.filter((c) => c.look !== 'gold');
    const limit = this.limit();
    if (paid.length === 0 || sum(paid).mul(2).gt(limit)) {
      const text = paid.length
        ? t('roulette.overLimit', { money: this.session.money(limit) })
        : undefined;
      this.refuse(this.buttons?.double ?? null, text);
      return;
    }
    this.chips.push(...paid.map((c) => ({ ...c })));
    this.renderStacks(true);
    sfx().play('chip_drop', { pitch: 1.3, volume: 0.7, vary: false });
    this.afterChange();
  }

  private afterChange(): void {
    this.updateRack();
    this.showSummary();
    this.refresh();
  }

  /** No se pudo: suena, tiembla el botón (si hay) y, si hace falta, se dice por qué. */
  private refuse(button: BarButton | null, why?: string): void {
    sfx().play('cant_afford', { vary: false });
    if (why) this.showSummary(why);
    if (!button || effectsReduced()) return;
    this.scene.tweens.killTweensOf(button.box);
    button.box.setX(button.x);
    this.scene.tweens.add({
      targets: button.box,
      x: button.x + SHAKE.px,
      duration: SHAKE.ms,
      yoyo: true,
      repeat: SHAKE.times - 1,
    });
  }

  /** Vuelve a dibujar todas las pilas (con `pop`, cada una da un saltito). */
  private renderStacks(pop = false): void {
    for (const images of this.stacks.values()) for (const img of images) img.destroy();
    this.stacks.clear();
    const seen: RouletteBet[] = [];
    for (const chip of this.chips) {
      if (seen.some((b) => sameRouletteBet(b, chip.bet))) continue;
      seen.push(chip.bet);
      this.renderStack(chip.bet, pop);
    }
  }

  /** La pila de una casilla: las últimas fichas puestas, una encima de otra. */
  private renderStack(bet: RouletteBet, pop = false): void {
    const root = this.root;
    if (!root) return;
    const key = betKey(bet);
    for (const img of this.stacks.get(key) ?? []) img.destroy();
    const on = this.chips.filter((c) => sameRouletteBet(c.bet, bet)).slice(-STACK.shown);
    const at = stackAt(bet);
    const images = on.map((chip, i) =>
      this.scene.add
        .image(at.x, at.y - i * STACK.step, ATLAS.key, frameName('roulette_chip', chip.look, 0))
        .setOrigin(0.5, 0.5),
    );
    root.add(images);
    if (images.length) this.stacks.set(key, images);
    else this.stacks.delete(key);
    const top = images.at(-1);
    if (!pop || !top || effectsReduced()) return;
    top.setScale(1.5);
    this.scene.tweens.add({ targets: top, scale: 1, duration: 150, ease: 'Back.easeOut' });
  }

  private onHover(bet: RouletteBet | null): void {
    this.hovered = bet;
    this.hover?.show(bet && this.phase !== 'spinning' ? cellOf(bet) : null);
    if (this.phase === 'idle') this.showSummary();
  }

  private toggleOdds(open = !this.odds?.visible): void {
    if (!this.odds || this.odds.visible === open) return;
    this.odds.setVisible(open);
    // La flechita apunta para abajo cerrado y para arriba abierto.
    this.oddsArrow.forEach((r, i) => r.setY(open ? -2 + (2 - i) : -2 + i));
    if (open) sfx().play('click_pop', { pitch: 1.1, volume: 0.5, vary: false });
  }

  /** Montos, esperas y qué se puede apretar (el dinero y los ingresos cambian con la ventana abierta). */
  protected override refresh(): void {
    super.refresh();
    const { core } = this.session;
    if (!this.totalText) return;
    this.updateRack();
    const status = core.tableStatus('roulette');
    const waiting = status.waitMs > 0;
    const limit = this.limit();
    const paid = this.paid();
    const idle = !this.playing;
    // Las fichas que ya no entran se ven apagadas; la elegida, resaltada.
    this.rack.forEach((row, i) => {
      const value = this.values[i];
      if (!value) return;
      const fits = paid.add(value).lte(limit);
      const picked = this.tool === i;
      row.glow.setVisible(picked);
      row.label.setTint(paletteInt(!fits ? 'grey_1' : picked ? 'gold_4' : 'gold_3'));
      row.chip.setAlpha(fits ? 1 : 0.5);
    });
    const gift = this.giftRow;
    if (gift) {
      const has = status.freePlays > 0 || this.gift() !== undefined;
      gift.box.setVisible(has);
      if (has) registerSnapPoint('table_ui_chip_gift', gift.box.x, gift.box.y);
      else removeSnapPoint('table_ui_chip_gift');
      gift.glow.setVisible(has && this.tool === 'gift');
      gift.sub?.setText(
        this.gift() ? t('roulette.giftPlaced') : this.session.money(core.freeStake()),
      );
      if (!has && this.tool === 'gift') this.tool = this.values.length - 1;
    }
    // Lo que hay en la mesa, en grande si entra en la barra.
    const total = this.totalText.setText(this.session.money(sum(this.chips)));
    total.setFontSize(FONT_SMALL.size * 2);
    const k = total.width <= BAR.w - BAR.pad * 2 ? 2 : 1;
    total.setFontSize(FONT_SMALL.size * k).setDropShadow(k, k, paletteInt('ink'), 1);
    this.limitText?.setText(t('roulette.limit', { money: this.session.money(limit) }));
    this.waitTrack?.setVisible(waiting);
    this.waitProgress?.setVisible(waiting);
    if (waiting) {
      const done = 1 - status.waitMs / Math.max(1, status.totalMs);
      const barW = BAR.w - BAR.pad * 2;
      this.waitProgress?.setSize(Math.max(1, Math.round(barW * done)), 4);
    }
    this.waitLine
      ?.setText(
        waiting
          ? t('casino.ready', { time: formatClock(status.waitMs) })
          : paid.gt(0)
            ? t('casino.wait', { time: formatClock(core.betWait(paid)) })
            : '',
      )
      .setTint(paletteInt(waiting ? 'rare_special' : 'grey_2'));
    // Tus fichas al costado: lo que no está en el tapete (girando, ya está cobrado).
    const purse = this.phase === 'spinning' ? core.state.money : core.state.money.sub(paid);
    this.decor?.setPurse(
      purse,
      this.values,
      this.values.map((_, i) => this.lookOf(i)),
    );
    const has = this.chips.length > 0;
    const on = (b: BarButton | undefined, ok: boolean): void => {
      b?.label.setTint(paletteInt(ok ? 'cream' : 'grey_1'));
    };
    on(this.buttons?.undo, idle && has);
    on(this.buttons?.clear, idle && has);
    on(this.buttons?.rebet, idle && this.lastPaid.length > 0);
    on(this.buttons?.double, idle && paid.gt(0) && paid.mul(2).lte(limit));
    // Recién cobrada, con el tapete vacío, GIRAR repite la jugada anterior.
    const repeat = this.phase === 'done' && !has ? sum(this.lastPaid) : paid;
    const canSpin =
      idle && (repeat.gt(0) ? !waiting && repeat.lte(limit) : this.gift() !== undefined);
    this.spinButton?.label.setTint(paletteInt(canSpin ? 'gold_4' : 'grey_1'));
  }

  // ---- Jugar -------------------------------------------------------------------------------------

  /** La base no tiene botones de apuesta en esta mesa: girar es el botón de la barra. */
  protected play(): boolean {
    return this.spinTable();
  }

  /** GIRAR: cobra lo que hay en el tapete y lanza la bola. Girando, apura. */
  private spinTable(): boolean {
    if (this.deps.covered()) return false;
    if (this.playing) {
      this.onTable();
      return false;
    }
    this.toggleOdds(false);
    // Recién cobrada una tirada, GIRAR vuelve a jugar lo mismo (como Repetir y girar).
    if (this.phase === 'done') {
      this.leaveResult();
      if (this.chips.length === 0) {
        this.chips = this.lastPaid.map((c) => ({ ...c }));
        this.renderStacks(true);
      }
    }
    const { core } = this.session;
    const status = core.tableStatus('roulette');
    const paid = this.chips.filter((c) => c.look !== 'gold');
    const gift = this.gift();
    if (this.chips.length === 0) {
      this.refuse(this.spinButton, t('roulette.empty'));
      return false;
    }
    if (paid.length > 0 && status.waitMs > 0) {
      const time = formatClock(status.waitMs);
      this.refuse(this.spinButton, t('roulette.waitFirst', { time }));
      return false;
    }
    const spin = core.playRoulette(paid.map(wagerOf), gift?.bet ?? null);
    if (!spin) {
      const text = t('roulette.overLimit', { money: this.session.money(this.limit()) });
      this.refuse(this.spinButton, text);
      return false;
    }
    if (paid.length > 0) {
      this.deps.onBet(WHEEL);
      this.lastPaid = paid.map((c) => ({ ...c }));
    }
    this.start(spin);
    return true;
  }

  private start(spin: RouletteSpin): void {
    this.spin = spin;
    const hops = rouletteHops(() => this.rng.next(), effectsReduced());
    this.plan = planRouletteSpin(roulettePocket(spin.number), this.restFrame, hops);
    this.elapsed = 0;
    this.speed = 1;
    this.ballPhase = 'track';
    this.hops = 0;
    this.landed = false;
    this.nextRoll = 0;
    this.nextBeat = 0;
    this.clearResult();
    this.hover?.show(null);
    this.ball?.setVisible(true);
    this.bulbs?.set('spin');
    this.board('', 'gold_3', t('roulette.spinning'), 'rare_special');
    this.setPhase('spinning');
    sfx().play('roulette_throw', { vary: false });
    this.decor?.throwBall();
  }

  /** Click en la mesa: girando, apura; si no, recuerda cómo se juega. */
  private onTable(): void {
    if (this.deps.covered()) return;
    if (this.phase === 'spinning') {
      this.speed = HURRY_SPEED;
      if (this.zoomed) this.zoomOut();
      return;
    }
    this.toggleOdds(false);
    sfx().play('click_pop', { pitch: 1.2, volume: 0.5, vary: false });
    this.showSummary(t('roulette.hint'));
  }

  private readonly onUpdate = (_time: number, delta: number): void => {
    this.bulbs?.update();
    if (this.phase !== 'spinning' || !this.plan) return;
    this.elapsed += delta * this.speed;
    const view = rouletteSpinAt(this.plan, this.elapsed);
    this.wheel?.setFrame(String(view.frame));
    const half = Math.floor(ROULETTE_BALL / 2);
    this.ball?.setPosition(
      ROULETTE_GEOM.cx + Math.round(view.ball.x) - half,
      ROULETTE_GEOM.cy + Math.round(view.ball.y) - half,
    );
    this.decor?.watch(view.ball.y);
    this.sounds(view.phase, view.hops);
    if (view.landed && !this.landed) this.onLanded();
    if (view.done) this.finish();
  };

  /** La bola rodando, el "no va más", los rebotes y el corazón mientras no se sabe dónde cae. */
  private sounds(phase: BallPhase, hops: number): void {
    const plan = this.plan;
    if (!plan) return;
    if (phase === 'track' && this.elapsed >= this.nextRoll) {
      const k = this.elapsed / plan.dropAt;
      this.nextRoll = this.elapsed + ROLL_SOUND_MS * (1 + k * 1.5);
      sfx().play('roulette_roll', { volume: 0.7 - k * 0.35, pitch: 1.1 - k * 0.25 });
    }
    if (phase !== this.ballPhase) {
      if (phase === 'fall') this.onDrop();
      if (phase === 'bounce') sfx().play('roulette_bounce', { pitch: 1.1, vary: false });
      this.ballPhase = phase;
    }
    if (phase === 'bounce' && hops > this.hops) {
      sfx().play('roulette_bounce', {
        volume: Math.max(0.35, 0.9 - hops * 0.18),
        pitch: 1 + hops * 0.06,
      });
    }
    this.hops = hops;
    if ((phase === 'fall' || phase === 'bounce') && this.elapsed >= this.nextBeat) {
      this.nextBeat = this.elapsed + BEAT_MS * this.speed;
      sfx().play('heartbeat', { vary: false, volume: 0.6 });
    }
  }

  /** La bola deja la pista: el marcador espera y la cámara se acerca. */
  private onDrop(): void {
    this.board('?', 'gold_4');
    this.nextBeat = this.elapsed;
    if (this.speed === 1) this.zoomIn();
  }

  /** Quedó en su casilla: el número aparece en el marcador (todavía con la rueda frenando). */
  private onLanded(): void {
    this.landed = true;
    const n = this.spin?.number ?? 0;
    sfx().play('roulette_land', { vary: false });
    shake(this.scene, 1, 80);
    this.decor?.flashSpot();
    this.last = n;
    this.showNumber(n);
    this.popBoard();
    this.markWins(n);
    const at = this.ballScreen();
    this.particles.burst('sparkle', at.x, at.y, 5, { tint: paletteInt('gold_4') });
  }

  /** Terminó de frenar: se aleja la cámara y recién ahí se cobra (el cartel queda a la derecha). */
  private finish(): void {
    if (this.plan) this.restFrame = rouletteSpinAt(this.plan, this.plan.endAt).frame;
    this.plan = null;
    if (!this.landed) this.onLanded();
    // Sigue "jugando" hasta cobrar: si cierras mientras la cámara se aleja, cerrar cobra.
    if (this.zoomed) {
      this.zoomOut();
      this.after(ZOOM.outMs, () => this.payOut());
    } else {
      this.payOut();
    }
  }

  private payOut(): void {
    const spin = this.spin;
    this.spin = null;
    const result = this.session.core.claimRoulette();
    this.setPhase('done');
    if (!result || !spin) {
      this.decor?.rest();
      return;
    }
    const staked = sum(this.chipsOf(spin));
    this.decor?.react(result.payout.gte(staked) && result.payout.gt(0));
    const n = spin.number;
    const color = t(`roulette.color.${rouletteColor(n)}`);
    this.blinkWin();
    this.showSummary(t('roulette.out', { n, color }));
    // La casa se lleva a su caja las pilas que perdieron; las que ganaron se ven un momento y se van
    // al cartel, y la casa paga de su caja.
    const winners = this.chips.filter((c) => rouletteWins(c.bet, n));
    const decor = this.decor;
    this.sweep(
      this.chips.filter((c) => !rouletteWins(c.bet, n)),
      (look) => decor?.houseTop(look) ?? ROULETTE_PRIZE,
      0,
      (look, count) => decor?.collect(look, count),
    );
    this.sweep(winners, () => ROULETTE_PRIZE, WIN_HOLD_MS);
    for (const key of new Set(winners.map((c) => betKey(c.bet)))) {
      const top = [...winners].reverse().find((c) => betKey(c.bet) === key);
      if (top) decor?.pay(top.look, ROULETTE_PRIZE, WIN_HOLD_MS);
    }
    this.chips = [];
    if (result.payout.lte(0)) {
      sfx().play('table_lose', { vary: false });
      this.bulbs?.set('idle');
      this.refresh();
      return;
    }
    this.floatWins(spin);
    const mult = result.payout.div(Decimal.max(1, staked)).toNumber();
    const straight = winners.some((c) => c.bet.kind === 'number');
    this.bulbs?.set('win');
    this.showBanner(
      straight ? t('roulette.straight', { n }) : t('roulette.hit', { n }),
      `+${this.session.money(result.payout)}`,
      mult,
      { x: TABLE.x + ROULETTE_PRIZE.x, y: TABLE.y + ROULETTE_PRIZE.y },
    );
    // Un pleno se festeja en grande aunque haya sido una ficha chica entre muchas.
    this.celebrate(straight ? Math.max(mult, BIG_MULT) : mult, {
      x: WHEEL.x,
      y: WHEEL.y,
      top: TABLE.y + 10,
    });
    this.deps.onPaid(
      result,
      { x: TABLE.x + ROULETTE_PRIZE.x, y: TABLE.y + ROULETTE_PRIZE.y },
      mult,
    );
    this.refresh();
  }

  protected settle(): void {
    if (this.plan) this.restFrame = rouletteSpinAt(this.plan, this.plan.endAt).frame;
    const spin = this.spin ?? this.session.core.state.roulette;
    const result = this.session.core.claimRoulette();
    // Lo del tapete ya se jugó.
    this.chips = [];
    if (!result || !spin || result.payout.lte(0)) return;
    const staked = sum(this.chipsOf(spin));
    const mult = result.payout.div(Decimal.max(1, staked)).toNumber();
    this.deps.onPaid(result, { x: CENTER_X, y: 160 }, mult);
  }

  // ---- Juice -----------------------------------------------------------------------------------------

  private popBoard(): void {
    const { boardNumber } = this;
    if (!boardNumber || effectsReduced()) return;
    this.scene.tweens.killTweensOf(boardNumber);
    boardNumber.setScale(1);
    this.scene.tweens.add({ targets: boardNumber, scale: 1.3, duration: 110, yoyo: true });
  }

  /** Marca el número que salió y las casillas que cobran (el número en blanco, las demás en oro). */
  private markWins(n: number): void {
    const root = this.root;
    if (!root) return;
    this.clearWins();
    const mark = (r: Rect, color: PaletteName): void => {
      const frame = new Frame(this.scene, color);
      frame.show(r);
      root.add(frame.parts);
      this.wins.push(frame);
    };
    mark(numberCell(n), 'white');
    for (const bet of FELT_BETS) {
      if (bet.kind === 'number' || !rouletteWins(bet, n)) continue;
      if (this.chips.some((c) => sameRouletteBet(c.bet, bet))) mark(cellOf(bet), 'gold_4');
    }
  }

  /** Las casillas que cobraron parpadean en el tapete. */
  private blinkWin(): void {
    this.winBlink?.remove();
    this.winBlink = null;
    if (effectsReduced()) return;
    let on = true;
    this.winBlink = this.every(240, () => {
      on = !on;
      for (const frame of this.wins) frame.setVisible(on);
    });
  }

  /**
   * Las pilas de esas fichas se deslizan hasta `to` (en la mesa; según el valor de la de arriba) y
   * se apagan. Al llegar, `arrive` recibe cuántas fichas de cada valor traía la pila.
   */
  private sweep(
    chips: readonly Chip[],
    to: (look: ChipLook) => Pt,
    wait: number,
    arrive?: (look: ChipLook, count: number) => void,
  ): void {
    const seen = new Set<string>();
    let delay = wait;
    for (const chip of chips) {
      const key = betKey(chip.bet);
      if (seen.has(key)) continue;
      seen.add(key);
      const pile = chips.filter((c) => betKey(c.bet) === key);
      const top = pile[pile.length - 1] ?? chip;
      const landed = (): void => {
        const counts = new Map<ChipLook, number>();
        for (const c of pile) counts.set(c.look, (counts.get(c.look) ?? 0) + 1);
        for (const [look, count] of counts) arrive?.(look, count);
      };
      const target = to(top.look);
      const images = this.stacks.get(key) ?? [];
      this.stacks.delete(key);
      if (effectsReduced() || images.length === 0) {
        for (const img of images) img.destroy();
        landed();
        continue;
      }
      images.forEach((img, i) => {
        this.tracks(img);
        this.scene.tweens.add({
          targets: img,
          x: target.x - Math.floor(img.width / 2),
          y: target.y - Math.floor(img.height / 2),
          alpha: 0,
          delay,
          duration: 360,
          ease: 'Quad.easeIn',
          onComplete: () => {
            img.destroy();
            if (i === 0) landed();
          },
        });
      });
      delay += 35;
    }
    if (seen.size > 0 && wait === 0) {
      this.after(delay + 200, () =>
        sfx().play('chip_drop', { pitch: 0.7, volume: 0.5, vary: false }),
      );
    }
  }

  /** Sobre cada pila que cobró, sube lo que pagó. */
  private floatWins(spin: RouletteSpin): void {
    const root = this.root;
    if (!root) return;
    const tip = this.session.core.vipModifiers().tableTip;
    const all = spin.gift ? [...spin.wagers, spin.gift] : spin.wagers;
    const paid = new Map<string, Decimal>();
    for (const w of all) {
      const won = tablePayout(w.stake, roulettePayMult(w.bet, spin.number), tip);
      if (won.lte(0)) continue;
      const key = betKey(w.bet);
      paid.set(key, (paid.get(key) ?? new Decimal(0)).add(won));
    }
    for (const bet of FELT_BETS) {
      const won = paid.get(betKey(bet));
      if (!won) continue;
      const at = stackAt(bet);
      const text = pixelText(
        this.scene,
        at.x,
        at.y - 10,
        `+${this.session.money(won)}`,
        'gold_4',
      ).setOrigin(0.5, 1);
      root.add(this.tracks(text));
      if (effectsReduced()) {
        this.after(1400, () => text.destroy());
        continue;
      }
      this.scene.tweens.add({
        targets: text,
        y: text.y - 12,
        alpha: { from: 1, to: 0 },
        delay: 500,
        duration: 1100,
        ease: 'Quad.easeIn',
        onComplete: () => text.destroy(),
      });
    }
  }

  private clearWins(): void {
    for (const frame of this.wins) for (const p of frame.parts) p.destroy();
    this.wins = [];
  }

  private clearResult(): void {
    this.clearBanner();
    this.winBlink?.remove();
    this.winBlink = null;
    this.clearWins();
  }

  /** Dónde está la bola en la pantalla (con la cámara como esté). */
  private ballScreen(): Pt {
    const ball = this.ball;
    if (!ball) return WHEEL;
    const half = Math.floor(ROULETTE_BALL / 2);
    return { x: TABLE.x + ball.x + half, y: TABLE.y + ball.y + half };
  }

  // ---- La cámara -------------------------------------------------------------------------------------

  private zoomIn(): void {
    if (effectsReduced() || this.zoomed) return;
    this.zoomed = true;
    const cam = this.scene.cameras.main;
    cam.pan(WHEEL.x, WHEEL.y, ZOOM.inMs, 'Sine.easeInOut', true);
    cam.zoomTo(ZOOM.scale, ZOOM.inMs, 'Sine.easeInOut', true);
    registerSnapPoint('table_ui_zoomed', WHEEL.x, WHEEL.y);
  }

  private zoomOut(): void {
    if (!this.zoomed) return;
    this.zoomed = false;
    removeSnapPoint('table_ui_zoomed');
    const cam = this.scene.cameras.main;
    cam.pan(SCREEN.width / 2, SCREEN.height / 2, ZOOM.outMs, 'Sine.easeInOut', true);
    cam.zoomTo(1, ZOOM.outMs, 'Sine.easeInOut', true);
  }

  /** Al cerrar (o recargar la escena) la cámara vuelve a su lugar al instante. */
  private resetCamera(): void {
    const cam = this.scene.cameras.main;
    if (!this.zoomed && cam.zoom === 1) return;
    this.zoomed = false;
    removeSnapPoint('table_ui_zoomed');
    cam.panEffect.reset();
    cam.zoomEffect.reset();
    cam.setZoom(1);
    cam.centerOn(SCREEN.width / 2, SCREEN.height / 2);
  }
}
