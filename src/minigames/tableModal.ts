/**
 * La ventana común de las mesas del casino (docs/GDD.md §8): un número del show sobre el escenario
 * oscurecido, como la Rueda. Cada juego dibuja lo suyo en el centro (hereda de esta clase) y acá vive
 * lo que comparten todos:
 *
 * - Izquierda: las apuestas (10% / 25% / 50% / TODO), cuánto es cada una y la espera que dejaría; la
 *   cuenta regresiva de la mesa y el botón de la jugada gratis del Crupier.
 * - Derecha: la tabla de pagos con las probabilidades reales (diseño responsable).
 * - Arriba: la cinta del título y ✕. Cerrar a mitad de una jugada la cobra igual: nunca se pierde.
 *
 * Una mesa puede traer su propio panel de apuestas (`ownPanels`): la Ruleta pone las fichas en una
 * barra angosta y la tabla de pagos en un desplegable (`buildOdds`), para que la mesa ocupe casi toda la
 * pantalla. Con `slim` las apuestas de siempre van así de angostas: los Dados.
 */
import type { Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, frameName, type SfxId } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { WHEEL_RIBBON } from '../../art/backgrounds/wheelLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import type { TableResult } from '../core/events';
import { formatClock, formatPercent } from '../core/format';
import type { BetChoice } from '../core/game';
import type { Rng } from '../core/rng';
import { BASE_RTP, BET_CAP_MINUTES, BET_FRACTIONS, type TableId } from '../data/minigames';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { effectsReduced, flash, shake } from '../fx/effects';
import type { Pt } from '../fx/math';
import type { Particles } from '../fx/particles';
import { getLang, t } from '../i18n';
import type { Session } from '../session';
import { makeButton } from '../ui/button';
import { dimLayer, panel, pixelText } from '../ui/pixel';

export const CENTER_X = SCREEN.width / 2;
/** Debajo del juego: el botón propio de cada mesa y el cartel del premio. */
export const BELOW_Y = 276;
/** Desde cuánto pagan los premios que se festejan en grande, y los enormes. */
export const BIG_MULT = 7;
const HUGE_MULT = 20;
const TITLE_Y = Math.round((WHEEL_RIBBON.bandTop + WHEEL_RIBBON.bandBottom) / 2) + 1;
const CLOSE = { x: SCREEN.width - 16, y: 16, size: 22 } as const;
/** Las apuestas, en el panel ancho o en la barra angosta (monto y espera en dos renglones). */
const BETS = {
  wide: { x: 8, y: 50, w: 184, h: 186, pad: 8, top: 38, btnH: 26, gap: 4, waitY: 174, freeY: 262 },
  slim: { x: 8, y: 60, w: 108, h: 200, pad: 7, top: 36, btnH: 30, gap: 4, waitY: 188, freeY: 284 },
} as const;
const WAIT_BAR_H = 4;
const FREE_H = 40;
/** El botón de las probabilidades, a la izquierda del ✕. */
const ODDS = { right: SCREEN.width - 33, y: 6, w: 104, h: 20 } as const;
const PAYS = { x: SCREEN.width - 8 - 184, y: 50, w: 184, pad: 8, top: 22, rowH: 32 } as const;
/** Cada cuánto se repintan los montos y la cuenta regresiva. */
const REFRESH_MS = 200;
const SHAKE = { px: 2, ms: 40, times: 3 } as const;

export interface TableModalDeps {
  scene: Scene;
  session: Session;
  depth: number;
  particles: Particles;
  rng: Rng;
  onToggle(open: boolean): void;
  /** Hay una tarjeta de gato encima: los clicks son de ella, no de la mesa. */
  covered(): boolean;
  /** Se apostó: las monedas vuelan del contador a la mesa. */
  onBet(at: Pt): void;
  /** Se cobró una jugada que pagó algo (`mult` = cuántas veces la apuesta). */
  onPaid(result: TableResult, at: Pt, mult: number): void;
}

/** Una fila de la tabla de pagos. */
export interface PayRow {
  /** Sprite de 32×32… */
  icon?: string;
  /** …o, si no hace falta un dibujo, un texto ("2 dobles"). Con `note`, la nota va debajo. */
  label?: string;
  mult: number;
  chance: number;
  /** Aclaración al lado del símbolo, si no hacen falta tantos como dice `goal` ("par"). */
  note?: string | undefined;
}

/** Dónde es la fiesta: el centro del juego y su borde de arriba. `sound`: en vez del de siempre. */
export interface Party extends Pt {
  top: number;
  sound?: SfxId | undefined;
}

interface BetButton {
  fraction: number;
  box: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.BitmapText;
  amount: Phaser.GameObjects.BitmapText;
  wait: Phaser.GameObjects.BitmapText;
}

export abstract class TableModal {
  protected abstract readonly table: TableId;
  /** Hay una jugada en curso (apostada y sin cobrar). */
  protected playing = false;
  protected readonly scene: Scene;
  protected readonly session: Session;
  protected readonly depth: number;
  protected readonly particles: Particles;
  protected readonly rng: Rng;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private animated: object[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private bets: BetButton[] = [];
  private capText: Phaser.GameObjects.BitmapText | null = null;
  private waitText: Phaser.GameObjects.BitmapText | null = null;
  private waitFill: Phaser.GameObjects.Rectangle | null = null;
  private waitBack: Phaser.GameObjects.Rectangle | null = null;
  private free: Phaser.GameObjects.Container | null = null;
  private freeStake: Phaser.GameObjects.BitmapText | null = null;
  private rows: Phaser.GameObjects.Rectangle[] = [];
  private loseText: Phaser.GameObjects.BitmapText | null = null;
  private blink: Phaser.Time.TimerEvent | null = null;
  private banner: Phaser.GameObjects.Container | null = null;
  /** La tabla de pagos desplegable y su flechita. */
  private odds: Phaser.GameObjects.Container | null = null;
  private oddsArrow: Phaser.GameObjects.Rectangle[] = [];
  private readonly onEsc = (): void => this.close();

  constructor(protected readonly deps: TableModalDeps) {
    this.scene = deps.scene;
    this.session = deps.session;
    this.depth = deps.depth;
    this.particles = deps.particles;
    this.rng = deps.rng;
  }

  // ---- Lo que pone cada juego --------------------------------------------------------------------

  protected abstract title(): string;
  /** Qué hay que juntar para ganar (encabezado de la tabla de pagos). */
  protected abstract goal(): string;
  protected abstract payRows(): readonly PayRow[];
  protected abstract loseChance(): number;
  /** Cómo se llama no ganar nada, al pie de la tabla. */
  protected loseLabel(): string {
    return t('casino.lose');
  }
  /** Otras probabilidades del juego, al pie de la tabla. */
  protected extraOdds(): readonly { label: string; value: string }[] {
    return [];
  }
  /** Decimales de las probabilidades de 10% o más (en los Dados, 48,5% no es lo mismo que 50%). */
  protected readonly chanceDecimals: number = 0;
  /** Lo que devuelve la mesa a la larga, sin la propina (la Ruleta europea da 36/37). */
  protected rtp(): number {
    return BASE_RTP;
  }
  /** Con cuántos decimales se muestra ese retorno (97% en casi todas; 97,3% en la Ruleta). */
  protected readonly rtpDecimals: number = 0;
  /** La mesa arma sus propias apuestas y su tabla de pagos (no se ponen las de los costados). */
  protected readonly ownPanels: boolean = false;
  /** Las apuestas en una barra angosta y los pagos en un desplegable: más lugar para la mesa. */
  protected readonly slim: boolean = false;
  private get betsBox(): (typeof BETS)['wide' | 'slim'] {
    return this.slim ? BETS.slim : BETS.wide;
  }
  /** Una nota al pie de la tabla de pagos. */
  protected payNote(): string {
    return '';
  }
  /** Dibuja el juego en el centro (y retoma la jugada en curso, si quedó una sin cobrar). */
  protected abstract build(): void;
  /** Apuesta y empieza una jugada. `false` si no se pudo. */
  protected abstract play(choice: BetChoice): boolean;
  /** Cobra la jugada en curso sin esperar la animación (al cerrar la ventana). */
  protected abstract settle(): void;
  /** Suelta lo que no sea un objeto de `own` (escuchas del mouse, referencias). */
  protected abstract teardown(): void;

  // ---- Abrir y cerrar ----------------------------------------------------------------------------

  get isOpen(): boolean {
    return this.parts.length > 0;
  }

  open(): void {
    if (this.isOpen) return;
    const s = this.scene;
    this.playing = false;
    this.own(dimLayer(s).setDepth(this.depth).setInteractive());
    this.buildRibbon();
    this.buildClose();
    if (!this.ownPanels) {
      this.buildBets();
      if (this.slim) this.buildOdds();
      else this.own(this.payPanel(PAYS.x, PAYS.y));
    }
    this.build();
    this.every(REFRESH_MS, () => this.refresh());
    this.refresh();
    s.input.keyboard?.on('keydown-ESC', this.onEsc);
    this.deps.onToggle(true);
    sfx().play('ability_ready', { vary: false, volume: 0.6 });
  }

  close(): void {
    if (!this.isOpen) return;
    if (this.playing) this.settle();
    this.teardown();
    this.scene.input.keyboard?.off('keydown-ESC', this.onEsc);
    for (const timer of this.timers) timer.remove();
    for (const obj of [...this.animated, ...this.parts]) this.scene.tweens.killTweensOf(obj);
    for (const p of this.parts) p.destroy();
    this.timers = [];
    this.animated = [];
    this.parts = [];
    this.bets = [];
    this.rows = [];
    this.loseText = null;
    this.blink = null;
    this.banner = null;
    this.free = null;
    this.odds = null;
    this.oddsArrow = [];
    removeSnapPoints('table_ui_');
    this.deps.onToggle(false);
  }

  // ---- Ayudas para los juegos --------------------------------------------------------------------

  /** Anota un objeto para destruirlo al cerrar. */
  protected own<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.parts.push(obj);
    return obj;
  }

  /** Anota algo con tweens que está adentro de un contenedor (para cortarlos al cerrar). */
  protected tracks<T extends object>(obj: T): T {
    this.animated.push(obj);
    return obj;
  }

  protected after(ms: number, fn: () => void): void {
    this.timers.push(this.scene.time.delayedCall(ms, fn));
  }

  protected every(ms: number, fn: () => void): Phaser.Time.TimerEvent {
    const timer = this.scene.time.addEvent({ delay: ms, loop: true, callback: fn });
    this.timers.push(timer);
    return timer;
  }

  /** Resalta (parpadeando) la fila del premio que salió; con `null`, ninguna. */
  protected highlightRow(index: number | null): void {
    this.blink?.remove();
    this.blink = null;
    for (const row of this.rows) row.setVisible(false);
    const row = index === null ? undefined : this.rows[index];
    if (!row) return;
    row.setVisible(true);
    if (!effectsReduced()) this.blink = this.every(220, () => row.setVisible(!row.visible));
  }

  // ---- El premio -----------------------------------------------------------------------------------

  /** El cartel debajo del juego (o en `at`): qué salió y cuánto paga. */
  protected showBanner(
    title: string,
    money: string,
    mult: number,
    at: Pt = { x: CENTER_X, y: BELOW_Y + 6 },
  ): void {
    const s = this.scene;
    this.clearBanner();
    const top = pixelText(s, 0, -13, title, mult > 1 ? 'gold_4' : 'cream').setOrigin(0.5, 0.5);
    const amount = pixelText(s, 0, 6, money, 'gold_3', 2).setOrigin(0.5, 0.5);
    const w = Math.ceil(Math.max(top.width, amount.width, 110)) + 28;
    const banner = s.add
      .container(at.x, at.y, [panel(s, -Math.round(w / 2), -24, w, 48), top, amount])
      .setDepth(this.depth + 3)
      .setScale(0);
    this.banner = this.own(banner);
    s.tweens.add({ targets: banner, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  protected clearBanner(): void {
    if (!this.banner) return;
    this.scene.tweens.killTweensOf(this.banner);
    this.banner.destroy();
    this.banner = null;
  }

  /** Cuanto más paga, más fiesta. Recuperar la apuesta (×1) no se festeja como un premio. */
  protected celebrate(mult: number, at: Party): void {
    const s = this.scene;
    if (mult <= 1) {
      sfx().play('symbol_pop', { pitch: 0.8, vary: false });
      return;
    }
    const sound = at.sound ?? (mult >= HUGE_MULT ? 'reveal_legendary' : 'wheel_win');
    sfx().play(sound, { vary: false });
    this.particles.burst('confetti', at.x, at.top, mult >= BIG_MULT ? 40 : 16, {
      tint: [paletteInt('gold_3'), paletteInt('rare_mythic'), paletteInt('rare_special')],
    });
    if (mult < BIG_MULT) return;
    flash(s, 160, 'gold_4');
    shake(s, 2, 220);
    this.particles.burst('ring', at.x, at.y, 1);
    this.particles.burst('star', at.x, at.y, 18, { tint: paletteInt('gold_3') });
    if (mult < HUGE_MULT) return;
    // Premio mayor: lluvia de monedas de lado a lado.
    for (let i = 0; i < 12; i++) {
      this.after(i * 90, () =>
        this.particles.burst('coin', this.rng.int(40, s.scale.width - 40), -8, 5),
      );
    }
    this.after(260, () => shake(s, 3, 300));
  }

  // ---- Partes comunes ----------------------------------------------------------------------------

  private buildRibbon(): void {
    const s = this.scene;
    const ribbon = s.add.container(CENTER_X, -WHEEL_RIBBON.height).setDepth(this.depth + 2);
    ribbon.add([
      s.add.image(-WHEEL_RIBBON.width / 2, 0, BACKGROUNDS.wheelRibbon.key).setOrigin(0, 0),
      pixelText(s, 0, TITLE_Y, this.title(), 'gold_3', 2).setOrigin(0.5, 0.5),
    ]);
    this.own(ribbon);
    s.tweens.add({ targets: ribbon, y: 2, duration: 340, ease: 'Back.easeOut' });
  }

  private buildClose(): void {
    const s = this.scene;
    const { x, y, size } = CLOSE;
    const box = s.add
      .container(x, y, [
        panel(s, -size / 2, -size / 2, size, size),
        s.add.image(0, 0, ATLAS.key, frameName('icon_close', 'default', 0)),
      ])
      .setDepth(this.depth + 3)
      .setSize(size, size);
    makeButton(box, () => this.close());
    this.own(box);
    registerSnapPoint('table_ui_close', x, y);
  }

  private buildBets(): void {
    const s = this.scene;
    const { x, y, w, h, pad, top, btnH, gap, waitY, freeY } = this.betsBox;
    const box = s.add.container(x, y).setDepth(this.depth + 1);
    this.own(box);
    this.capText = pixelText(s, pad, pad + 13, '', 'grey_2');
    const barW = w - pad * 2;
    this.waitBack = s.add
      .rectangle(pad, waitY, barW, WAIT_BAR_H, paletteInt('ink'))
      .setOrigin(0, 0);
    this.waitFill = s.add
      .rectangle(pad, waitY, barW, WAIT_BAR_H, paletteInt('rare_special'))
      .setOrigin(0, 0);
    this.waitText = pixelText(s, w / 2, waitY - 13, '', 'rare_special')
      .setOrigin(0.5, 0)
      .setCenterAlign()
      .setMaxWidth(barW);
    box.add([
      panel(s, 0, 0, w, h),
      pixelText(s, pad, pad, t('casino.bet'), 'gold_3'),
      this.capText,
      this.waitBack,
      this.waitFill,
      this.waitText,
    ]);

    const bw = w - pad * 2;
    this.bets = BET_FRACTIONS.map((fraction, i) => {
      const cy = y + top + i * (btnH + gap) + btnH / 2;
      // En la barra angosta, la espera va en un segundo renglón.
      const [line1, line2] = this.slim ? [-12, 1] : [-5, -5];
      const label = pixelText(s, -bw / 2 + 8, line1, '', 'cream');
      const amount = this.slim
        ? pixelText(s, bw / 2 - 8, line1, '', 'gold_3').setOrigin(1, 0)
        : pixelText(s, -bw / 2 + 44, line1, '', 'gold_3');
      const wait = pixelText(s, bw / 2 - 8, line2, '', 'grey_2').setOrigin(1, 0);
      const button = s.add
        .container(x + w / 2, cy, [panel(s, -bw / 2, -btnH / 2, bw, btnH), label, amount, wait])
        .setDepth(this.depth + 2)
        .setSize(bw, btnH);
      makeButton(button, () => this.bet(fraction, button));
      this.own(button);
      registerSnapPoint(`table_ui_bet_${Math.round(fraction * 100)}`, x + w / 2, cy);
      return { fraction, box: button, label, amount, wait };
    });

    // La jugada gratis del Crupier: aparece debajo, dorada y latiendo.
    const freeX = this.slim ? 10 : 0;
    const gift = this.slim ? t('casino.free') : t('casino.freePlay');
    const name = pixelText(s, freeX, -13, gift, 'gold_4').setOrigin(0.5, 0);
    this.freeStake = pixelText(s, freeX, 2, '', 'cream').setOrigin(0.5, 0);
    const free = s.add
      .container(x + w / 2, freeY, [
        panel(s, -w / 2, -FREE_H / 2, w, FREE_H),
        s.add.image(-w / 2 + 18, 0, ATLAS.key, frameName('golden_chip', 'spin', 0)),
        name,
        this.freeStake,
      ])
      .setDepth(this.depth + 2)
      .setSize(w, FREE_H)
      .setVisible(false);
    makeButton(free, () => this.bet('free', free));
    this.own(free);
    this.free = free;
    if (!effectsReduced()) {
      s.tweens.add({
        targets: this.tracks(name),
        scale: 1.08,
        duration: 420,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    registerSnapPoint('table_ui_free', x + w / 2, freeY);
  }

  /** El botón "Probabilidades" arriba y su tabla de pagos, que se despliega debajo. */
  protected buildOdds(): void {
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
    this.odds = this.own(this.payPanel(right - PAYS.w, y + h + 2))
      .setDepth(this.depth + 4)
      .setVisible(false);
  }

  protected toggleOdds(open = !this.odds?.visible): void {
    if (!this.odds || this.odds.visible === open) return;
    this.odds.setVisible(open);
    // La flechita apunta para abajo cerrado y para arriba abierto.
    this.oddsArrow.forEach((r, i) => r.setY(open ? -2 + (2 - i) : -2 + i));
    if (open) sfx().play('click_pop', { pitch: 1.1, volume: 0.5, vary: false });
  }

  /** La tabla de pagos con sus probabilidades, con la esquina en (x, y). */
  private payPanel(x: number, y: number): Phaser.GameObjects.Container {
    const s = this.scene;
    const { w, pad, top, rowH } = PAYS;
    const lang = getLang();
    const tip = this.session.core.vipModifiers().tableTip;
    const box = s.add.container(x, y).setDepth(this.depth + 1);
    const right = (tx: number, ty: number, text: string, color: PaletteName, scale = 1) =>
      pixelText(s, tx, ty, text, color, scale).setOrigin(1, 0);
    const items: Phaser.GameObjects.GameObject[] = [
      pixelText(s, pad, pad, this.goal(), 'gold_3'),
      right(116, pad, t('casino.pays'), 'grey_2'),
      right(w - pad, pad, t('casino.chance'), 'grey_2'),
    ];
    this.rows = [];
    let rowY = top;
    for (const row of this.payRows()) {
      const glow = s.add
        .rectangle(4, rowY, w - 8, rowH, paletteInt('gold_1'))
        .setOrigin(0, 0)
        .setVisible(false);
      this.rows.push(glow);
      items.push(
        glow,
        right(116, rowY + 4, `×${this.session.number(row.mult)}`, 'gold_3', 2),
        right(w - pad, rowY + 10, formatPercent(row.chance, lang, this.chanceDecimals), 'cream'),
      );
      if (row.icon) {
        const icon = frameName(row.icon, 'default', 0);
        items.push(s.add.image(pad + 2, rowY, ATLAS.key, icon).setOrigin(0, 0));
      }
      if (row.label) items.push(pixelText(s, pad, rowY + (row.note ? 4 : 10), row.label, 'cream'));
      if (row.note && row.label) items.push(pixelText(s, pad, rowY + 16, row.note, 'grey_2'));
      else if (row.note) items.push(pixelText(s, pad + 38, rowY + 10, row.note, 'grey_2'));
      rowY += rowH;
    }
    rowY += 4;
    const line = (text: string, color: PaletteName, value = ''): void => {
      items.push(pixelText(s, pad, rowY, text, color));
      if (value) items.push(right(w - pad, rowY, value, color));
      rowY += 13;
    };
    line(this.loseLabel(), 'grey_2', formatPercent(this.loseChance(), lang, this.chanceDecimals));
    // Lo último agregado es la probabilidad de no ganar: se repinta si cambia (en la Ruleta, con la apuesta).
    this.loseText = items[items.length - 1] as Phaser.GameObjects.BitmapText;
    for (const odds of this.extraOdds()) line(odds.label, 'grey_2', odds.value);
    line(
      t('casino.rtp', { pct: formatPercent(this.rtp() * (1 + tip), lang, this.rtpDecimals) }),
      'grey_2',
    );
    if (tip > 0) line(t('casino.tip', { pct: formatPercent(tip, lang) }), 'rare_uncommon');
    const note = this.payNote();
    if (note) line(note, 'gold_3');
    box.add([panel(s, 0, 0, w, rowY + pad - 2), ...items]);
    return box;
  }

  // ---- Apostar -----------------------------------------------------------------------------------

  private bet(choice: BetChoice, button: Phaser.GameObjects.Container): void {
    if (!this.playing && this.play(choice)) {
      this.refresh();
      return;
    }
    sfx().play('cant_afford', { vary: false });
    if (effectsReduced()) return;
    this.scene.tweens.killTweensOf(button);
    button.setX(this.betsBox.x + this.betsBox.w / 2);
    this.scene.tweens.add({
      targets: button,
      x: button.x + SHAKE.px,
      duration: SHAKE.ms,
      yoyo: true,
      repeat: SHAKE.times - 1,
    });
  }

  /** Montos, esperas y qué se puede apretar (el dinero y los ingresos cambian con la ventana abierta). */
  protected refresh(): void {
    const { core } = this.session;
    const status = core.tableStatus(this.table);
    const waiting = status.waitMs > 0;
    const capMult = core.vipModifiers().betCapMult;
    const min = this.session.number(BET_CAP_MINUTES * capMult);
    this.capText?.setText(this.slim ? t('casino.capShort', { min }) : t('casino.cap', { min }));
    const broke = core.quoteBet(1).bet.lte(0);
    for (const b of this.bets) {
      const { bet, waitMs } = core.quoteBet(b.fraction);
      const on = !waiting && !this.playing && bet.gt(0);
      // "TODO" solo si de verdad es todo tu dinero; si manda el tope, es el "MÁX".
      const all = core.state.money.lte(core.betCap()) ? t('casino.all') : t('casino.max');
      b.label
        .setText(b.fraction === 1 ? all : `${Math.round(b.fraction * 100)}%`)
        .setTint(paletteInt(on ? 'cream' : 'grey_1'));
      b.amount.setText(this.session.money(bet)).setTint(paletteInt(on ? 'gold_3' : 'grey_1'));
      b.wait
        .setText(t('casino.wait', { time: formatClock(waitMs) }))
        .setTint(paletteInt(on ? 'grey_2' : 'grey_1'));
    }
    this.waitBack?.setVisible(waiting);
    this.waitFill?.setVisible(waiting);
    if (waiting) {
      const done = 1 - status.waitMs / Math.max(1, status.totalMs);
      const barW = this.betsBox.w - this.betsBox.pad * 2;
      this.waitFill?.setSize(Math.max(1, Math.round(barW * done)), WAIT_BAR_H);
    }
    this.waitText?.setText(
      waiting
        ? t('casino.ready', { time: formatClock(status.waitMs) })
        : broke
          ? t('casino.noMoney')
          : '',
    );
    this.loseText?.setText(formatPercent(this.loseChance(), getLang(), this.chanceDecimals));
    this.free?.setVisible(status.freePlays > 0 && !this.playing);
    if (status.freePlays > 0) {
      const money = this.session.money(core.freeStake());
      this.freeStake?.setText(this.slim ? money : t('casino.freeStake', { money }));
    }
  }
}
