/**
 * Ruleta europea (docs/GDD.md §8): eliges en el tapete a qué apuestas (un color, par o impar, una
 * docena o un número) y los botones de la izquierda ponen el monto y la hacen girar.
 *
 * El número lo decidió el core al apostar. La Gata Ruleta lanza la bola, que corre al revés por la
 * pista, cae, rebota en los separadores y queda en su casilla; la rueda frena con esa casilla arriba.
 * En los rebotes la cámara se acerca al doble (con Reducir efectos, no se mueve). Un click en la mesa
 * apura el giro sin cambiar el resultado.
 */
import type { Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, animKey, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import {
  OUTSIDE_BETS,
  ROULETTE_BOARD,
  ROULETTE_BULBS,
  ROULETTE_CAT,
  ROULETTE_FRAME_SIZE,
  ROULETTE_GEOM,
  ROULETTE_TABLE,
  dozenCell,
  numberCell,
  outsideCell,
  type Rect,
} from '../../art/backgrounds/rouletteLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import { formatPercent } from '../core/format';
import type { BetChoice } from '../core/game';
import {
  ROULETTE_MAX,
  ROULETTE_POCKETS,
  rouletteChance,
  rouletteColor,
  rouletteMult,
  roulettePocket,
  rouletteWins,
  type RouletteColor,
} from '../core/minigames/roulette';
import type { RouletteSpin } from '../core/state';
import { ROULETTE_DEFAULT_BET, type RouletteBet, type TableId } from '../data/minigames';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { effectsReduced, shake } from '../fx/effects';
import type { Pt } from '../fx/math';
import {
  planRouletteSpin,
  rouletteHops,
  rouletteSpinAt,
  type BallPhase,
  type SpinPlan,
} from '../fx/rouletteSpin';
import { getLang, t } from '../i18n';
import { panel, pixelText } from '../ui/pixel';
import { BulbRing } from './bulbs';
import { BELOW_Y, CENTER_X, TableModal, type PayRow } from './tableModal';

const TABLE = { x: CENTER_X - ROULETTE_TABLE.w / 2, y: 50 } as const;
/** El centro de la rueda en la pantalla (sin la cámara acercada). */
const WHEEL: Pt = { x: TABLE.x + ROULETTE_GEOM.cx, y: TABLE.y + ROULETTE_GEOM.cy };
const HINT = { y: BELOW_Y - 10, h: 20, pad: 9 } as const;
/** La cámara se acerca al doble (entero: los píxeles quedan limpios) mientras la bola rebota. */
const ZOOM = { scale: 2, inMs: 420, outMs: 380 } as const;
const HURRY_SPEED = 4;
const ROLL_SOUND_MS = 230;
const BEAT_MS = 430;
const BALL = 5;
/** Desde el borde derecho de una casilla ancha hasta el centro de la ficha. */
const CHIP_INSET = 7;
/** Las filas de la tabla de pagos, en orden. */
const ROWS = ['colors', 'parity', 'dozen', 'number'] as const;
type RowId = (typeof ROWS)[number];

const COLOR_TEXT: Readonly<Record<RouletteColor, PaletteName>> = {
  red: 'velvet_3',
  black: 'cream',
  green: 'rare_uncommon',
};

type Phase = 'idle' | 'spinning' | 'done';

/** Las 44 apuestas del tapete: los 37 números, las 3 docenas y las 4 de afuera. */
const FELT_BETS: readonly RouletteBet[] = [
  ...Array.from({ length: ROULETTE_POCKETS }, (_, number): RouletteBet => ({
    kind: 'number',
    number,
  })),
  ...([1, 2, 3] as const).map((dozen): RouletteBet => ({ kind: 'dozen', dozen })),
  ...OUTSIDE_BETS.map((kind): RouletteBet => ({ kind })),
];

function cellOf(bet: RouletteBet): Rect {
  if (bet.kind === 'number') return numberCell(bet.number);
  if (bet.kind === 'dozen') return dozenCell(bet.dozen);
  return outsideCell(bet.kind);
}

/** Un nombre corto para los puntos de las capturas: `red`, `dozen2`, `n17`. */
function betKey(bet: RouletteBet): string {
  if (bet.kind === 'number') return `n${bet.number}`;
  if (bet.kind === 'dozen') return `dozen${bet.dozen}`;
  return bet.kind;
}

function rowOf(bet: RouletteBet): RowId {
  if (bet.kind === 'red' || bet.kind === 'black') return 'colors';
  if (bet.kind === 'even' || bet.kind === 'odd') return 'parity';
  return bet.kind;
}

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

export class RouletteModal extends TableModal {
  protected readonly table: TableId = 'roulette';
  protected override readonly chanceDecimals: number = 1;
  protected override readonly rtpDecimals: number = 1;
  private phase: Phase = 'idle';
  /** A qué apuestas: se recuerda entre una tirada y otra (y al cerrar y abrir la ventana). */
  private selected: RouletteBet = ROULETTE_DEFAULT_BET;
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
  private wheel: Phaser.GameObjects.Image | null = null;
  private ball: Phaser.GameObjects.Image | null = null;
  private cat: Phaser.GameObjects.Sprite | null = null;
  private chip: Phaser.GameObjects.Image | null = null;
  private pick: Frame | null = null;
  private hover: Frame | null = null;
  private win: Frame | null = null;
  private winBlink: Phaser.Time.TimerEvent | null = null;
  private boardNumber: Phaser.GameObjects.BitmapText | null = null;
  private boardWord: Phaser.GameObjects.BitmapText | null = null;
  private hint: Phaser.GameObjects.Container | null = null;
  private bulbs: BulbRing | null = null;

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
      row(t('roulette.number'), t('roulette.pays35'), { kind: 'number', number: 0 }),
    ];
  }

  /** La de lo que tienes elegido en el tapete. */
  protected loseChance(): number {
    return 1 - rouletteChance(this.selected);
  }

  protected override loseLabel(): string {
    return t('roulette.lost');
  }

  protected override extraOdds(): readonly { label: string; value: string }[] {
    return [{ label: t('roulette.zero'), value: formatPercent(1 / ROULETTE_POCKETS, getLang()) }];
  }

  protected override rtp(): number {
    return rouletteChance(ROULETTE_DEFAULT_BET) * rouletteMult(ROULETTE_DEFAULT_BET);
  }

  // ---- Armado ------------------------------------------------------------------------------------

  protected build(): void {
    const s = this.scene;
    const root = this.own(s.add.container(TABLE.x, TABLE.y).setDepth(this.depth + 1));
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
    this.cat = this.tracks(
      s.add
        .sprite(ROULETTE_CAT.x, ROULETTE_CAT.y, ATLAS.key)
        .setOrigin(0.5, 1)
        .play(animKey('cat_ruleta', 'idle')),
    );
    const b = ROULETTE_BOARD;
    this.boardNumber = this.tracks(
      pixelText(s, b.x + b.w / 2, b.y + 15, '', 'gold_3', 2).setOrigin(0.5, 0.5),
    );
    this.boardWord = this.tracks(
      pixelText(s, b.x + b.w / 2, b.y + b.h - 9, '', 'grey_2').setOrigin(0.5, 0.5),
    );
    this.bulbs = new BulbRing(s, ROULETTE_BULBS);
    root.add([felt, this.wheel, this.ball, this.cat, this.boardNumber, this.boardWord]);
    root.add(this.bulbs.images);
    this.buildFelt(root);
    this.hint = this.own(s.add.container(CENTER_X, HINT.y).setDepth(this.depth + 1));

    s.events.on('update', this.onUpdate);
    this.setPhase('idle');
    this.pickBet(this.selected, false);
    root.setY(-ROULETTE_TABLE.h - 60);
    s.tweens.add({ targets: root, y: TABLE.y, duration: 320, ease: 'Back.easeOut' });
    // Una tirada pagada y sin cobrar (recargaste a mitad del giro): gira otra vez y cae igual.
    const pending = this.session.core.state.roulette;
    if (pending) this.start(pending);
  }

  /** Los números y palabras del tapete, y una zona invisible por apuesta para elegirla. */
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
    label(outsideCell('even'), t('roulette.even'));
    label(outsideCell('odd'), t('roulette.odd'));
    this.hover = new Frame(s, 'gold_3');
    this.pick = new Frame(s, 'gold_4');
    this.win = new Frame(s, 'white');
    this.chip = s.add.image(0, 0, ATLAS.key, frameName('roulette_chip', 'default', 0));
    for (const bet of FELT_BETS) {
      const r = cellOf(bet);
      const zone = s.add
        .zone(r.x, r.y, r.w, r.h)
        .setOrigin(0, 0)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        if (!this.playing) this.hover?.show(r);
      });
      zone.on('pointerout', () => this.hover?.show(null));
      zone.on('pointerdown', () => this.pickBet(bet, true));
      parts.push(zone);
      registerSnapPoint(
        `table_ui_felt_${betKey(bet)}`,
        TABLE.x + r.x + Math.round(r.w / 2),
        TABLE.y + r.y + Math.round(r.h / 2),
      );
    }
    root.add([...parts, ...this.hover.parts, ...this.pick.parts, ...this.win.parts, this.chip]);
  }

  protected teardown(): void {
    this.scene.events.off('update', this.onUpdate);
    this.resetCamera();
    this.winBlink = null;
    this.wheel = null;
    this.ball = null;
    this.cat = null;
    this.chip = null;
    this.pick = null;
    this.hover = null;
    this.win = null;
    this.boardNumber = null;
    this.boardWord = null;
    this.hint = null;
    this.bulbs = null;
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
    if (phase !== 'done') this.showHint(phase === 'idle' ? this.betLine() : t('roulette.hurry'));
    if (phase === 'spinning') {
      registerSnapPoint('table_ui_wheel', WHEEL.x, WHEEL.y);
    } else {
      removeSnapPoint('table_ui_wheel');
    }
  }

  /** "Apuestas a: Rojo" (o, sin nada en juego, cómo se elige). */
  private betLine(): string {
    return t('roulette.yourBet', { bet: this.betName(this.selected) });
  }

  private betName(bet: RouletteBet): string {
    switch (bet.kind) {
      case 'number':
        return t('roulette.bet.number', { n: bet.number });
      case 'dozen':
        return t('roulette.bet.dozen', { from: (bet.dozen - 1) * 12 + 1, to: bet.dozen * 12 });
      default:
        return t(`roulette.bet.${bet.kind}`);
    }
  }

  /** La pista debajo de la mesa, en su panel (o nada: ahí va el cartel del premio). */
  private showHint(text: string): void {
    this.hint?.removeAll(true);
    if (!text) return;
    const label = pixelText(this.scene, 0, 0, text, 'cream').setOrigin(0.5, 0.5);
    const w = Math.ceil(label.width) + HINT.pad * 2;
    this.hint?.add([panel(this.scene, -Math.round(w / 2), -HINT.h / 2, w, HINT.h), label]);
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

  // ---- Elegir en el tapete ---------------------------------------------------------------------------

  /** Pone la ficha en esa casilla. Mientras gira no se cambia: lo jugado ya está jugado. */
  private pickBet(bet: RouletteBet, byClick: boolean): void {
    if (byClick && this.deps.covered()) return;
    // Girando, la apuesta ya está hecha: el click en el tapete apura, como en el resto de la mesa.
    if (byClick && this.playing) {
      this.onTable();
      return;
    }
    this.selected = bet;
    const r = cellOf(bet);
    this.pick?.show(r);
    // En un número la ficha lo tapa, como en la mesa de verdad; en las demás va a la derecha, para
    // que se siga leyendo la casilla.
    const chipX = bet.kind === 'number' ? r.x + Math.round(r.w / 2) : r.x + r.w - CHIP_INSET;
    this.chip?.setPosition(chipX, r.y + Math.round(r.h / 2));
    this.selectRow(ROWS.indexOf(rowOf(bet)));
    if (!byClick) return;
    sfx().play('chip_drop', { pitch: 1.2, volume: 0.6, vary: true });
    if (this.phase === 'done') this.clearResult();
    this.setPhase('idle');
    this.refresh();
    const { chip } = this;
    if (!chip || effectsReduced()) return;
    this.scene.tweens.killTweensOf(chip);
    chip.setScale(1.6);
    this.scene.tweens.add({ targets: chip, scale: 1, duration: 160, ease: 'Back.easeOut' });
  }

  // ---- Jugar -------------------------------------------------------------------------------------

  protected play(choice: BetChoice): boolean {
    const spin = this.session.core.playRoulette(choice, this.selected);
    if (!spin) return false;
    if (choice !== 'free') this.deps.onBet(WHEEL);
    this.start(spin);
    return true;
  }

  private start(spin: RouletteSpin): void {
    this.spin = spin;
    this.pickBet(spin.bet, false);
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
    this.ball?.setVisible(true);
    this.bulbs?.set('spin');
    this.board('', 'gold_3', t('roulette.spinning'), 'rare_special');
    this.setPhase('spinning');
    sfx().play('roulette_throw', { vary: false });
    this.hop();
  }

  /** Click en la mesa: girando, apura; si no, recuerda que primero se elige y se apuesta. */
  private onTable(): void {
    if (this.deps.covered()) return;
    if (this.phase === 'spinning') {
      this.speed = HURRY_SPEED;
      if (this.zoomed) this.zoomOut();
      return;
    }
    sfx().play('click_pop', { pitch: 1.2, volume: 0.5, vary: false });
    this.showHint(t('roulette.hint'));
  }

  private readonly onUpdate = (_time: number, delta: number): void => {
    this.bulbs?.update();
    if (this.phase !== 'spinning' || !this.plan) return;
    this.elapsed += delta * this.speed;
    const view = rouletteSpinAt(this.plan, this.elapsed);
    this.wheel?.setFrame(String(view.frame));
    this.ball?.setPosition(
      ROULETTE_GEOM.cx + Math.round(view.ball.x) - Math.floor(BALL / 2),
      ROULETTE_GEOM.cy + Math.round(view.ball.y) - Math.floor(BALL / 2),
    );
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
    this.last = n;
    this.showNumber(n);
    this.popBoard();
    this.win?.show(numberCell(n));
    const at = this.ballScreen();
    this.particles.burst('sparkle', at.x, at.y, 5, { tint: paletteInt('gold_4') });
  }

  /** Terminó de frenar: se aleja la cámara y recién ahí se cobra (el cartel queda abajo). */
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
    this.setPhase('done');
    const spin = this.spin;
    this.spin = null;
    const result = this.session.core.claimRoulette();
    if (!result || !spin) return;
    const n = spin.number;
    const color = t(`roulette.color.${rouletteColor(n)}`);
    this.blinkWin();
    if (!rouletteWins(spin.bet, n)) {
      sfx().play('table_lose', { vary: false });
      this.showHint(t('roulette.out', { n, color }));
      this.bulbs?.set('idle');
      this.refresh();
      return;
    }
    const mult = rouletteMult(spin.bet);
    this.showHint('');
    this.highlightRow(ROWS.indexOf(rowOf(spin.bet)));
    this.bulbs?.set('win');
    this.showBanner(
      spin.bet.kind === 'number'
        ? t('roulette.straight', { n })
        : t('roulette.won', { bet: this.betName(spin.bet), n }),
      `+${this.session.money(result.payout)}`,
      mult,
    );
    this.celebrate(mult, { x: WHEEL.x, y: WHEEL.y, top: TABLE.y + 10 });
    this.deps.onPaid(result, { x: CENTER_X, y: BELOW_Y + 12 }, mult);
    this.refresh();
  }

  protected settle(): void {
    if (this.plan) this.restFrame = rouletteSpinAt(this.plan, this.plan.endAt).frame;
    const spin = this.spin;
    const result = this.session.core.claimRoulette();
    if (result && spin && rouletteWins(spin.bet, spin.number)) {
      this.deps.onPaid(result, { x: CENTER_X, y: 160 }, rouletteMult(spin.bet));
    }
  }

  // ---- Juice -----------------------------------------------------------------------------------------

  /** La Gata Ruleta da un saltito (al lanzar la bola). */
  private hop(): void {
    const { cat } = this;
    if (!cat || effectsReduced()) return;
    this.scene.tweens.killTweensOf(cat);
    cat.setY(ROULETTE_CAT.y);
    this.scene.tweens.add({
      targets: cat,
      y: ROULETTE_CAT.y - 5,
      duration: 120,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private popBoard(): void {
    const { boardNumber } = this;
    if (!boardNumber || effectsReduced()) return;
    this.scene.tweens.killTweensOf(boardNumber);
    boardNumber.setScale(1);
    this.scene.tweens.add({ targets: boardNumber, scale: 1.3, duration: 110, yoyo: true });
  }

  /** La casilla del número que salió parpadea en el tapete. */
  private blinkWin(): void {
    this.winBlink?.remove();
    this.winBlink = null;
    if (effectsReduced()) return;
    let on = true;
    this.winBlink = this.every(240, () => {
      on = !on;
      this.win?.setVisible(on);
    });
  }

  private clearResult(): void {
    this.highlightRow(null);
    this.clearBanner();
    this.winBlink?.remove();
    this.winBlink = null;
    this.win?.show(null);
  }

  /** Dónde está la bola en la pantalla (con la cámara como esté). */
  private ballScreen(): Pt {
    const ball = this.ball;
    if (!ball) return WHEEL;
    return {
      x: TABLE.x + ball.x + Math.floor(BALL / 2),
      y: TABLE.y + ball.y + Math.floor(BALL / 2),
    };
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
