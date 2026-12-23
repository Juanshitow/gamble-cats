/**
 * Dados, o "Doble o Nada" (docs/GDD.md §8): la casa (Dadito) tira dos dados y después tiras tú. Si
 * ganas, eliges: cobrar, o arriesgar todo por el doble. Cada doble ganado prende un escalón.
 *
 * Lo que sale lo decidió (y guardó) el core al apretar el botón; acá los dados solo llegan a su
 * número. Un click en la mesa los apura. Si el último dado decide la tirada, se hace rogar.
 */
import type Decimal from 'break_eternity.js';
import { ATLAS, BACKGROUNDS, FONT_SMALL, animKey, frameName } from '../../art/assetKeys';
import {
  DICE_BULBS,
  DICE_POT,
  DICE_ROWS,
  DICE_SIDES,
  DICE_STEP,
  DICE_TABLE,
  DIE,
  DIE_SHADOW,
  diceStepX,
  type DiceSide,
} from '../../art/backgrounds/diceLayout';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import { formatPercent } from '../core/format';
import type { BetChoice } from '../core/game';
import {
  canDouble,
  diceMult,
  diceNeeds,
  diceReachChance,
  diceSum,
  diceWinChance,
  diceWon,
  throwOutcome,
  type DiceThrow,
} from '../core/minigames/dice';
import { tablePayout } from '../core/minigames/table';
import type { DiceGame } from '../core/state';
import { DICE_HOUSE_TIE, DICE_MAX_DOUBLES, type TableId } from '../data/minigames';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { SUSPENSE_ARCS, TOSS_ARCS, tossAt, type Toss } from '../fx/diceToss';
import { effectsReduced, shake } from '../fx/effects';
import type { Pt } from '../fx/math';
import { getLang, t } from '../i18n';
import { makeButton } from '../ui/button';
import { panel, pixelText } from '../ui/pixel';
import { BulbRing } from './bulbs';
import { TableModal, type PayRow } from './tableModal';

/** La mesa ocupa casi toda la pantalla: a la izquierda, la barra angosta de la apuesta. */
const TABLE = { x: SCREEN.width - 6 - DICE_TABLE.w, y: 60 } as const;
const CX = TABLE.x + DICE_TABLE.w / 2;
/** Debajo de la mesa: la pista, los botones de decidir y el cartel del premio. */
const BELOW_Y = TABLE.y + DICE_TABLE.h;
/** Dadito, detrás de la mesa (la baranda le tapa las patas). */
const DEALER = { x: DICE_TABLE.w / 2, y: 12, hop: 7, duck: 14 } as const;
const SIDES = ['house', 'you'] as const;
const STEPS = DICE_MAX_DOUBLES + 1;
const ROLL_FRAMES = 12;

/** La tirada (ms): salen los de la casa, después los tuyos; `rest` = respiro antes del resultado. */
const THROW = {
  second: 80,
  houseLand: 620,
  you: 860,
  youLand: 1420,
  rest: 260,
  tie: 900,
} as const;
/** El dado que decide tarda esto de más, y más todavía con cada doble. */
const SUSPENSE = { ms: 900, perDouble: 200, beatMs: 430 } as const;
const HURRY_SPEED = 5;
const PEAK = { normal: 58, suspense: 40, reduced: 14 } as const;
/** De dónde salen los dados de cada lado (dentro de la mesa). */
const HAND: Readonly<Record<DiceSide, Pt>> = {
  house: { x: DICE_TABLE.w / 2, y: 6 },
  you: { x: DICE_TABLE.w / 2, y: DICE_TABLE.h - 14 },
};

/** Cobrar o arriesgar: dos botones debajo de la mesa, que tardan `armMs` en responder. */
const CHOICE = {
  y: BELOW_Y + 23,
  w: 160,
  h: 38,
  gap: 10,
  armMs: 450,
  noteY: BELOW_Y + 53,
} as const;
const HINT = { y: BELOW_Y + 17, h: 20, pad: 8 } as const;
/** El corazón mientras decides: más rápido con cada doble. */
const CHOICE_BEAT = { ms: 1050, perDouble: 130 } as const;
const BULBS = { spinMs: 76, perDouble: 8 } as const;

type Phase = 'idle' | 'rolling' | 'choose' | 'done';

interface Die {
  side: DiceSide;
  index: 0 | 1;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  toss: Toss;
  hits: number;
}

interface Step {
  plate: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.BitmapText;
  /** La probabilidad de llegar hasta acá si siempre arriesgas. */
  chance: Phaser.GameObjects.BitmapText;
}

export class DiceModal extends TableModal {
  protected readonly table: TableId = 'dice';
  protected override readonly chanceDecimals: number = 1;
  protected override readonly slim: boolean = true;
  private phase: Phase = 'idle';
  private game: DiceGame | null = null;
  private dealer: Phaser.GameObjects.Sprite | null = null;
  private dice: Die[] = [];
  private sums: Partial<Record<DiceSide, Phaser.GameObjects.BitmapText>> = {};
  private pot: Phaser.GameObjects.BitmapText | null = null;
  private steps: Step[] = [];
  private bulbs: BulbRing | null = null;
  private hint: Phaser.GameObjects.Container | null = null;
  private choice: Phaser.GameObjects.Container[] = [];
  /** La tirada que se está viendo (los empates de la ronda se muestran todos). */
  private throwIndex = 0;
  private elapsed = 0;
  private speed = 1;
  private suspense = false;
  private nextBeat = 0;
  /** Lo que ya se contó de esta tirada. */
  private told = { house: false, needs: false, you: false };
  private armedAt = 0;

  protected title(): string {
    return t('dice.title');
  }

  protected goal(): string {
    return t('dice.goal');
  }

  protected payRows(): readonly PayRow[] {
    const label = (doubles: number): string => {
      if (doubles === 0) return t('dice.first');
      return doubles === 1 ? t('dice.oneDouble') : t('dice.doubles', { n: doubles });
    };
    return Array.from({ length: STEPS }, (_, doubles) => ({
      label: label(doubles),
      mult: diceMult(doubles),
      chance: diceReachChance(doubles),
    }));
  }

  protected loseChance(): number {
    return 1 - diceWinChance(0);
  }

  protected override loseLabel(): string {
    return t('dice.lost');
  }

  protected override extraOdds(): readonly { label: string; value: string }[] {
    return [{ label: t('dice.each'), value: formatPercent(diceWinChance(1), getLang()) }];
  }

  // ---- Armado ------------------------------------------------------------------------------------

  protected build(): void {
    const s = this.scene;
    const root = this.own(s.add.container(TABLE.x, TABLE.y).setDepth(this.depth + 1));
    this.dealer = this.tracks(
      s.add
        .sprite(DEALER.x, DEALER.y, ATLAS.key)
        .setOrigin(0.5, 1)
        .play(animKey('cat_dadito', 'idle')),
    );
    const felt = s.add
      .image(0, 0, BACKGROUNDS.diceTable.key)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.onTable());
    this.bulbs = new BulbRing(s, DICE_BULBS);
    root.add([this.dealer, felt, ...this.bulbs.images]);

    this.steps = Array.from({ length: STEPS }, (_, i) => {
      const x = diceStepX(i, STEPS);
      const plate = s.add.sprite(x, DICE_STEP.y, ATLAS.key, frameName('dice_step', 'off', 0));
      const side = DICE_STEP.w / 2 - 8;
      const label = this.tracks(
        pixelText(s, x - side, DICE_STEP.y, `×${diceMult(i)}`, 'grey_2', 2).setOrigin(0, 0.5),
      );
      const odds = formatPercent(diceReachChance(i), getLang(), this.chanceDecimals);
      const chance = pixelText(s, x + side, DICE_STEP.y, odds, 'grey_2').setOrigin(1, 0.5);
      root.add([plate, label, chance]);
      return { plate, label, chance };
    });
    for (const side of SIDES) {
      const { x } = DICE_SIDES[side];
      const name = side === 'house' ? t('dice.house') : t('dice.you');
      const total = this.tracks(
        pixelText(s, x, DICE_ROWS.sum, '', 'gold_3', 3).setOrigin(0.5, 0.5),
      );
      this.sums[side] = total;
      root.add([
        pixelText(s, x, DICE_ROWS.name, name, side === 'house' ? 'pink' : 'cream', 2).setOrigin(
          0.5,
          0.5,
        ),
        total,
      ]);
    }
    const { x, y, w, h } = DICE_POT;
    this.pot = this.tracks(pixelText(s, x + w / 2, y + h / 2, '', 'gold_3').setOrigin(0.5, 0.5));
    root.add(this.pot);
    for (const side of SIDES) {
      for (const index of [0, 1] as const) this.dice.push(this.buildDie(root, side, index));
    }
    // Los dados, siempre por encima de las sombras.
    for (const die of this.dice) root.bringToTop(die.image);
    this.hint = this.own(s.add.container(CX, HINT.y).setDepth(this.depth + 1));

    s.events.on('update', this.onUpdate);
    this.setPhase('idle');
    root.setY(-DICE_TABLE.h - 60);
    s.tweens.add({ targets: root, y: TABLE.y, duration: 320, ease: 'Back.easeOut' });

    // Una partida sin terminar (recargaste a mitad): si ya habías ganado, vuelve la pregunta; si no
    // hay nada que decidir, se ve otra vez la tirada que la terminó.
    const pending = this.session.core.state.dice;
    if (!pending) return;
    if (diceWon(pending.throws, pending.doubles) && canDouble(pending.doubles)) {
      this.resume(pending);
    } else {
      this.roll(pending);
    }
  }

  private buildDie(root: Phaser.GameObjects.Container, side: DiceSide, index: 0 | 1): Die {
    const s = this.scene;
    const to = { x: DICE_SIDES[side].dice[index], y: DICE_ROWS.dice };
    const shadow = s.add
      .image(to.x, to.y, ATLAS.key, frameName('die_shadow', 'default', 0))
      .setVisible(false);
    const image = s.add
      .image(to.x, to.y, ATLAS.key, frameName(`die_${side}`, 'face', 0))
      .setVisible(false);
    root.add([shadow, image]);
    const toss = { from: HAND[side], to, start: 0, land: 0, peak: 0, arcs: TOSS_ARCS };
    return { side, index, image, shadow, toss, hits: 0 };
  }

  protected teardown(): void {
    this.scene.events.off('update', this.onUpdate);
    this.clearChoice();
    this.phase = 'idle';
    this.game = null;
    this.dealer = null;
    this.dice = [];
    this.sums = {};
    this.pot = null;
    this.steps = [];
    this.bulbs = null;
    this.hint = null;
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.playing = phase === 'rolling' || phase === 'choose';
    if (phase === 'idle') {
      this.say(t('casino.upTo', { mult: diceMult(DICE_MAX_DOUBLES) }));
      this.showHint(t('dice.hint'));
      this.paintSteps(-1, null);
    }
    if (phase === 'rolling') {
      registerSnapPoint('table_ui_dice', CX, TABLE.y + DICE_POT.y + DICE_POT.h / 2);
    } else {
      removeSnapPoint('table_ui_dice');
    }
  }

  /** Un renglón en su panel, centrado en un contenedor. */
  private notePanel(text: string, color: PaletteName): Phaser.GameObjects.GameObject[] {
    const label = pixelText(this.scene, 0, 0, text, color).setOrigin(0.5, 0.5);
    const w = Math.ceil(label.width) + HINT.pad * 2;
    return [panel(this.scene, -Math.round(w / 2), -HINT.h / 2, w, HINT.h), label];
  }

  /** La pista debajo de la mesa (o nada: ahí van los botones y el premio). */
  private showHint(text: string, color: PaletteName = 'cream'): void {
    this.hint?.removeAll(true);
    if (text) this.hint?.add(this.notePanel(text, color));
  }

  /** Escribe en el recuadro del medio: en grande y, si no entra (números enormes), en chico. */
  private say(text: string, color: PaletteName = 'gold_3'): void {
    const { pot } = this;
    if (!pot) return;
    const write = (scale: number): void => {
      pot.setText(text).setFontSize(FONT_SMALL.size * scale);
      pot.setDropShadow(scale, scale, paletteInt('ink'), 1);
    };
    this.scene.tweens.killTweensOf(pot);
    pot.setScale(1);
    write(2);
    if (pot.width > DICE_POT.w - 12) write(1);
    pot.setTint(paletteInt(color));
  }

  /** Prende los escalones ganados (hasta `won`) y hace titilar el que se está jugando. */
  private paintSteps(won: number, next: number | null): void {
    this.steps.forEach(({ plate, label, chance }, i) => {
      if (i === next && !effectsReduced()) plate.play(animKey('dice_step', 'next'), true);
      else if (i === next) plate.stop().setFrame(frameName('dice_step', 'next', 1));
      else plate.stop().setFrame(frameName('dice_step', i <= won ? 'on' : 'off', 0));
      const tint = paletteInt(i <= won ? 'white' : i === next ? 'pink' : 'grey_2');
      label.setTint(tint);
      chance.setTint(tint);
    });
  }

  // ---- Tirar -------------------------------------------------------------------------------------

  protected play(choice: BetChoice): boolean {
    const game = this.session.core.playDice(choice);
    if (!game) return false;
    this.session.save();
    if (choice !== 'free') this.deps.onBet({ x: CX, y: TABLE.y + DICE_POT.y });
    this.roll(game);
    return true;
  }

  /** Muestra la ronda: los empates que se repitieron y la tirada que decide. */
  private roll(game: DiceGame): void {
    this.game = game;
    this.highlightRow(null);
    this.toggleOdds(false);
    this.clearBanner();
    this.clearChoice();
    this.setPhase('rolling');
    const atStake = game.doubles === 0 ? game.stake : this.prize(game, game.doubles - 1);
    this.say(t('dice.pot', { money: this.session.money(atStake) }));
    this.paintSteps(game.doubles - 1, game.doubles);
    this.bulbs?.set('spin', BULBS.spinMs - game.doubles * BULBS.perDouble);
    this.startThrow(0);
  }

  private startThrow(index: number): void {
    const { game } = this;
    const toss = game?.throws[index];
    if (!game || !toss) return;
    this.throwIndex = index;
    this.elapsed = 0;
    this.speed = 1;
    this.told = { house: false, needs: false, you: false };
    // ¿El último dado decide? Entonces se hace rogar.
    this.suspense = diceNeeds(diceSum(toss.house), toss.you[0], game.doubles) !== null;
    this.nextBeat = THROW.youLand;
    for (const die of this.dice) this.launch(die, game.doubles);
    for (const sum of Object.values(this.sums)) sum.setText('');
    this.showHint(t('dice.hurry'));
    this.rollSound();
    this.hop();
  }

  /** Prepara el vuelo de un dado. */
  private launch(die: Die, doubles: number): void {
    const late = die.index === 1 ? THROW.second : 0;
    const yours = die.side === 'you';
    const slow = yours && die.index === 1 && this.suspense;
    const extra = slow ? SUSPENSE.ms + doubles * SUSPENSE.perDouble : 0;
    const reduced = effectsReduced();
    die.hits = 0;
    die.image.clearTint();
    die.toss = {
      from: HAND[die.side],
      to: { x: DICE_SIDES[die.side].dice[die.index], y: DICE_ROWS.dice },
      start: (yours ? THROW.you : 0) + late,
      land: (yours ? THROW.youLand : THROW.houseLand) + late + extra,
      peak: reduced ? PEAK.reduced : slow ? PEAK.suspense : PEAK.normal,
      arcs: reduced ? [1] : slow ? SUSPENSE_ARCS : TOSS_ARCS,
    };
  }

  private rollSound(): void {
    sfx().play('dice_roll', { pitch: 1 + (this.game?.doubles ?? 0) * 0.07, vary: false });
  }

  /** Click en la mesa: con los dados en el aire, los apura; si no, recuerda que primero se apuesta. */
  private onTable(): void {
    if (this.deps.covered() || this.phase === 'choose') return;
    if (this.phase === 'rolling') {
      this.speed = HURRY_SPEED;
      return;
    }
    sfx().play('click_pop', { pitch: 1.2, volume: 0.5, vary: false });
    this.say(t('casino.pick'));
    this.pop(this.pot, 1.15);
  }

  private readonly onUpdate = (_time: number, delta: number): void => {
    this.bulbs?.update();
    if (this.phase === 'choose') this.choiceBeat();
    const toss = this.game?.throws[this.throwIndex];
    if (this.phase !== 'rolling' || !toss) return;
    const before = this.elapsed;
    this.elapsed += delta * this.speed;
    for (const die of this.dice) this.drawDie(die, toss[die.side][die.index]);
    this.narrate(toss, before);
  };

  private drawDie(die: Die, value: number): void {
    const view = tossAt(die.toss, this.elapsed);
    const seen = view.phase !== 'hidden';
    const rolling = view.phase === 'rolling';
    die.image.setVisible(seen);
    die.shadow.setVisible(seen);
    if (!seen) return;
    const frame = rolling ? view.roll % ROLL_FRAMES : value - 1;
    die.image
      .setFrame(frameName(`die_${die.side}`, rolling ? 'roll' : 'face', frame))
      .setPosition(Math.round(view.x), Math.round(view.y - view.z));
    die.shadow
      .setPosition(Math.round(view.x), Math.round(view.y) + DIE.base)
      .setScale(view.z > DIE_SHADOW.h ? 0.75 : 1);
    if (view.hits === die.hits) return;
    die.hits = view.hits;
    sfx().play('dice_land', {
      pitch: 1 + view.hits * 0.06,
      volume: 0.35 + 0.5 / view.hits,
    });
    if (view.hits > 2) return;
    this.particles.burst('puff', TABLE.x + view.x, TABLE.y + view.y + DIE.base, 3);
  }

  /** Lo que va pasando en la tirada: las sumas, lo que hace falta, el corazón y el resultado. */
  private narrate(toss: DiceThrow, before: number): void {
    const { elapsed, told, game } = this;
    if (!game) return;
    const reached = (ms: number): boolean => before < ms && elapsed >= ms;
    if (!told.house && elapsed >= THROW.houseLand + THROW.second) {
      told.house = true;
      this.showSum('house', diceSum(toss.house));
    }
    if (reached(THROW.you)) this.rollSound();
    if (this.suspense && !told.you && elapsed >= THROW.youLand) this.tease(toss, game.doubles);
    const landed = Math.max(...this.dice.map((d) => d.toss.land));
    if (!told.you && elapsed >= landed) {
      told.you = true;
      this.showSum('you', diceSum(toss.you));
      if (this.suspense) shake(this.scene, 1, 80);
    }
    const tie = throwOutcome(toss, game.doubles) === 'tie';
    if (tie && reached(landed + THROW.rest)) {
      this.showHint(t('dice.tie'), 'rare_special');
      sfx().play('symbol_pop', { pitch: 0.8, vary: false });
    }
    if (elapsed < landed + (tie ? THROW.tie : THROW.rest)) return;
    if (tie) this.startThrow(this.throwIndex + 1);
    else this.finishRound(toss);
  }

  /** El último dado sigue en el aire y decide: cuánto hace falta, y el corazón. */
  private tease(toss: DiceThrow, doubles: number): void {
    if (!this.told.needs) {
      this.told.needs = true;
      const n = diceNeeds(diceSum(toss.house), toss.you[0], doubles) ?? 0;
      this.showHint(n === 6 ? t('dice.needsSix') : t('dice.needs', { n }), 'gold_4');
    }
    if (this.elapsed < this.nextBeat) return;
    this.nextBeat = this.elapsed + SUSPENSE.beatMs * this.speed;
    sfx().play('heartbeat', { pitch: 1 + doubles * 0.05, vary: false });
  }

  private showSum(side: DiceSide, value: number): void {
    const text = this.sums[side];
    if (!text) return;
    text.setText(String(value)).setTint(paletteInt('gold_3'));
    this.pop(text, 1.3);
    sfx().play('symbol_pop', { pitch: side === 'house' ? 0.9 : 1.1, vary: false, volume: 0.7 });
  }

  // ---- El resultado --------------------------------------------------------------------------------

  /** Lo que se cobraría después de ganar `doubles` dobles, con la propina. */
  private prize(game: DiceGame, doubles: number): Decimal {
    const tip = this.session.core.vipModifiers().tableTip;
    return tablePayout(game.stake, diceMult(doubles), tip);
  }

  private finishRound(toss: DiceThrow): void {
    const { game } = this;
    if (!game) return;
    const won = throwOutcome(toss, game.doubles) === 'win';
    this.paintSides(won);
    if (!won) {
      this.lose(diceSum(toss.you) === diceSum(toss.house));
      return;
    }
    this.showHint('');
    this.celebrateStep(game.doubles);
    if (canDouble(game.doubles)) this.choose(game);
    else this.cash(t('dice.max'));
  }

  /** El lado que ganó queda encendido; el otro, apagado. */
  private paintSides(youWin: boolean): void {
    for (const die of this.dice) {
      if ((die.side === 'you') === youWin) die.image.clearTint();
      else die.image.setTint(paletteInt('grey_2'));
    }
    this.sums.you?.setTint(paletteInt(youWin ? 'gold_4' : 'grey_2'));
    this.sums.house?.setTint(paletteInt(youWin ? 'grey_2' : 'pink'));
  }

  private lose(tie: boolean): void {
    this.session.core.claimDice();
    this.game = null;
    this.setPhase('done');
    this.paintSteps(-1, null);
    this.bulbs?.set('idle');
    this.say(t('casino.lose'), 'grey_2');
    this.showHint(tie ? t('dice.houseTie', { n: DICE_HOUSE_TIE }) : t('dice.lost'), 'grey_2');
    sfx().play('table_lose', { vary: false });
    this.particles.burst('puff', CX, TABLE.y + DICE_POT.y + 8, 5);
    this.hop();
    this.refresh();
  }

  /** Un escalón más: suena más agudo y con más fiesta cada vez. */
  private celebrateStep(doubles: number): void {
    const x = TABLE.x + diceStepX(doubles, STEPS);
    const y = TABLE.y + DICE_STEP.y;
    sfx().play('dice_step', { pitch: 1 + doubles * 0.12, vary: false });
    this.particles.burst('sparkle', x, y, 6 + doubles * 2, { tint: paletteInt('gold_4') });
    this.particles.burst('star', x, y, 2 + doubles * 2, { tint: paletteInt('gold_3') });
    this.paintSteps(doubles, canDouble(doubles) ? doubles + 1 : null);
    this.pop(this.steps[doubles]?.label ?? null, 1.4);
    this.highlightRow(doubles);
    this.bulbs?.set('win');
    this.duck();
    if (doubles > 1) shake(this.scene, Math.min(3, doubles - 1), 120);
  }

  // ---- Cobrar o arriesgar ----------------------------------------------------------------------------

  /** Volver a una partida ganada y sin cobrar: los dados quietos y la pregunta. */
  private resume(game: DiceGame): void {
    const last = game.throws[game.throws.length - 1];
    if (!last) return;
    this.game = game;
    for (const die of this.dice) {
      die.toss = { ...die.toss, start: -1, land: -1 };
      die.hits = die.toss.arcs.length;
      this.drawDie(die, last[die.side][die.index]);
      this.sums[die.side]?.setText(String(diceSum(last[die.side])));
    }
    this.paintSides(true);
    this.paintSteps(game.doubles, game.doubles + 1);
    this.highlightRow(game.doubles);
    this.showHint('');
    this.choose(game);
  }

  private choose(game: DiceGame): void {
    const { now } = this.scene.time;
    this.setPhase('choose');
    this.say(t('dice.won', { money: this.session.money(game.payout) }));
    this.pop(this.pot, 1.2);
    this.armedAt = now + CHOICE.armMs;
    this.nextBeat = now + CHOICE_BEAT.ms;
    this.choiceButton('cash', game.payout, '', () =>
      this.cash(t('dice.cashed', { mult: diceMult(game.doubles) })),
    );
    const odds = formatPercent(diceWinChance(game.doubles + 1), getLang());
    this.choiceButton('risk', this.prize(game, game.doubles + 1), odds, () => this.risk());
    this.choice.push(
      this.scene.add
        .container(CX, CHOICE.noteY, this.notePanel(t('dice.odds'), 'cream'))
        .setDepth(this.depth + 2),
    );
  }

  private choiceButton(
    id: 'cash' | 'risk',
    money: Decimal,
    odds: string,
    onPress: () => void,
  ): void {
    const s = this.scene;
    const { y, w, h } = CHOICE;
    const cash = id === 'cash';
    const x = CX + ((w + CHOICE.gap) / 2) * (cash ? -1 : 1);
    const title = cash ? t('dice.cash') : t('dice.risk');
    const name = pixelText(s, 0, -11, title, 'cream').setOrigin(0.5, 0.5);
    const extra = pixelText(s, 0, 5, odds, 'cream').setOrigin(0, 0.5);
    const side = odds ? 6 + Math.ceil(extra.width) : 0;
    // El monto en grande; si no entra (números enormes), en chico.
    const amount = pixelText(s, 0, 5, this.session.money(money), cash ? 'gold_3' : 'pink', 2);
    if (amount.width + side > w - 14)
      amount.setFontSize(amount.fontSize / 2).setDropShadow(1, 1, paletteInt('ink'), 1);
    const left = -Math.round((amount.width + side) / 2);
    amount.setOrigin(0, 0.5).setX(left);
    extra.setX(left + Math.ceil(amount.width) + 6);
    const box = s.add
      .container(x, y, [
        panel(s, -w / 2, -h / 2, w, h),
        s.add.rectangle(0, 0, w - 8, h - 8, paletteInt(cash ? 'felt_1' : 'velvet_1')),
        name,
        amount,
        extra,
      ])
      .setDepth(this.depth + 2)
      .setSize(w, h);
    // Un click de más al tirar no puede decidir por ti: los botones tardan un instante en responder.
    makeButton(box, () => {
      const ready = this.phase === 'choose' && s.time.now >= this.armedAt;
      if (ready && !this.deps.covered()) onPress();
    });
    box.setScale(0);
    s.tweens.add({ targets: box, scale: 1, duration: 240, ease: 'Back.easeOut' });
    this.choice.push(box);
    this.after(CHOICE.armMs + 20, () => {
      if (this.choice.includes(box)) registerSnapPoint(`table_ui_${id}`, x, y);
    });
  }

  private clearChoice(): void {
    for (const box of this.choice) {
      this.scene.tweens.killTweensOf(box);
      box.destroy();
    }
    this.choice = [];
    removeSnapPoint('table_ui_cash');
    removeSnapPoint('table_ui_risk');
  }

  /** Mientras decides: el corazón late más rápido con cada doble y Dadito se pone nervioso. */
  private choiceBeat(): void {
    const doubles = this.game?.doubles ?? 0;
    const { now } = this.scene.time;
    if (doubles === 0 || now < this.nextBeat) return;
    this.nextBeat = now + CHOICE_BEAT.ms - doubles * CHOICE_BEAT.perDouble;
    sfx().play('heartbeat', { volume: 0.35 + doubles * 0.1, vary: false });
    this.pop(this.pot, 1.08);
    const { dealer } = this;
    if (!dealer || doubles < 3 || effectsReduced()) return;
    this.scene.tweens.killTweensOf(dealer);
    dealer.setPosition(DEALER.x - 1, DEALER.y);
    this.scene.tweens.add({
      targets: dealer,
      x: DEALER.x + 1,
      duration: 45,
      yoyo: true,
      repeat: 3,
      onComplete: () => dealer.setX(DEALER.x),
    });
  }

  private risk(): void {
    const game = this.session.core.doubleDice();
    if (!game) return;
    this.session.save();
    sfx().play('dice_risk', { pitch: 1 + game.doubles * 0.07, vary: false });
    this.roll(game);
  }

  /** Se cobra lo que haya en juego y se festeja según cuánto paga. */
  private cash(title: string): void {
    const doubles = this.game?.doubles ?? 0;
    const result = this.session.core.claimDice();
    this.game = null;
    this.clearChoice();
    this.setPhase('done');
    this.paintSteps(doubles, null);
    if (!result) return;
    const mult = diceMult(doubles);
    this.say(`×${mult}`);
    this.bulbs?.set('win');
    this.showBanner(title, `+${this.session.money(result.payout)}`, mult, {
      x: CX,
      y: BELOW_Y + 31,
    });
    this.celebrate(mult, {
      x: CX,
      y: TABLE.y + DICE_POT.y,
      top: TABLE.y + 10,
      sound: canDouble(doubles) ? undefined : 'slots_jackpot',
    });
    this.deps.onPaid(result, { x: CX, y: BELOW_Y + 31 }, mult);
    this.refresh();
  }

  /** Cerrar la mesa cobra lo ganado (o, si la tirada en curso la ganaba la casa, la termina). */
  protected settle(): void {
    const doubles = this.game?.doubles ?? 0;
    const result = this.session.core.claimDice();
    if (!result?.payout.gt(0)) return;
    this.deps.onPaid(result, { x: CX, y: 160 }, diceMult(doubles));
  }

  // ---- Gestos ----------------------------------------------------------------------------------------

  private pop(target: Phaser.GameObjects.BitmapText | null, scale: number): void {
    if (!target || effectsReduced()) return;
    this.scene.tweens.killTweensOf(target);
    target.setScale(1);
    this.scene.tweens.add({ targets: target, scale, duration: 100, yoyo: true });
  }

  /** Dadito salta: tira los dados, o festeja. */
  private hop(): void {
    this.moveDealer(DEALER.y - DEALER.hop, 110, 'Quad.easeOut');
  }

  /** Dadito se esconde: perdió. */
  private duck(): void {
    this.moveDealer(DEALER.y + DEALER.duck, 260, 'Quad.easeInOut');
  }

  private moveDealer(y: number, ms: number, ease: string): void {
    const { dealer } = this;
    if (!dealer || effectsReduced()) return;
    this.scene.tweens.killTweensOf(dealer);
    dealer.setPosition(DEALER.x, DEALER.y);
    this.scene.tweens.add({ targets: dealer, y, duration: ms, yoyo: true, ease });
  }
}
