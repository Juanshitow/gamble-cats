/**
 * Rasca y Gana (docs/GDD.md §8): la tarjeta de 3×3 en el centro. La lámina plateada se raspa de
 * verdad, píxel por píxel, arrastrando la moneda (o a clicks); cuando una casilla está casi limpia,
 * salta su símbolo. Con 3 iguales, ¡premio! También se puede raspar todo con un botón.
 *
 * La lámina es una *textura de lienzo* (CanvasTexture): una imagen en memoria en la que se puede
 * dibujar y borrar mientras el juego corre. Raspar = borrar un circulito donde está el mouse.
 *
 * Lo que trae la tarjeta lo decidió el core al apostar: raspar solo lo muestra.
 */
import type { Input, Textures } from 'phaser';
import { ATLAS, BACKGROUNDS, frameName } from '../../art/assetKeys';
import {
  SCRATCH_CARD,
  SCRATCH_FOOTER_Y,
  SCRATCH_GRID,
  SCRATCH_HEADER,
  scratchCell,
} from '../../art/backgrounds/scratchLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { BetChoice } from '../core/game';
import { scratchLoseChance, scratchPrize } from '../core/minigames/scratch';
import type { ScratchCard } from '../core/state';
import {
  SCRATCH_CELLS,
  SCRATCH_MATCH,
  SCRATCH_PRIZES,
  type CasinoSymbol,
  type TableId,
} from '../data/minigames';
import { registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { effectsReduced, flash, shake } from '../fx/effects';
import type { Pt } from '../fx/math';
import { t, tKey } from '../i18n';
import { makeButton } from '../ui/button';
import { panel, pixelText } from '../ui/pixel';
import { CENTER_X, TableModal, type PayRow } from './tableModal';

const CARD = { x: CENTER_X - SCRATCH_CARD.w / 2, y: 46 } as const;
const FOIL_KEY = 'scratch_foil_canvas';
const CELL = SCRATCH_GRID.cell;
const SIDE = SCRATCH_GRID.cols * CELL + (SCRATCH_GRID.cols - 1) * SCRATCH_GRID.gap;
const PIXELS = CELL * CELL;
/** Radio de la moneda al raspar y qué parte de la casilla hay que limpiar para que salte sola. */
const BRUSH = 7;
const OPEN_AT = 0.45;
/** Un click suelto raspa un trazo corto en diagonal alrededor del mouse. */
const CLICK_STROKE = { x: 11, y: 7 } as const;
const SCRATCH_SOUND_GAP_MS = 80;
/** "Raspar todo", y lo que queda cuando ya salió el premio. */
const AUTO_STEP_MS = 130;
const REST_STEP_MS = 60;
/** Los símbolos que pagan esto o más hacen suspenso cuando ya hay dos. */
const TENSION_MULT = 7;
const BIG_MULT = 7;
const HUGE_MULT = 20;
const BELOW_Y = 276;
const ALL_BUTTON = { w: 120, h: 26 } as const;

/** Esperando apuesta, raspando, abriéndose sola, o ya cobrada (a la vista hasta la próxima). */
type Phase = 'idle' | 'scratching' | 'resolving' | 'done';

export class ScratchModal extends TableModal {
  protected readonly table: TableId = 'scratch';
  private phase: Phase = 'idle';
  private cells: CasinoSymbol[] = [];
  private root: Phaser.GameObjects.Container | null = null;
  private symbols: Phaser.GameObjects.Image[] = [];
  private foil: Textures.CanvasTexture | null = null;
  private mask = new Uint8Array(0);
  private cleared: number[] = [];
  private opened: boolean[] = [];
  private coin: Phaser.GameObjects.Image | null = null;
  private footer: Phaser.GameObjects.BitmapText | null = null;
  private allButton: Phaser.GameObjects.Container | null = null;
  private banner: Phaser.GameObjects.Container | null = null;
  private last: Pt | null = null;
  private lastSound = -Infinity;

  protected title(): string {
    return t('scratch.title');
  }

  protected goal(): string {
    return t('scratch.goal');
  }

  protected payRows(): readonly PayRow[] {
    return SCRATCH_PRIZES.map((p) => ({
      icon: `sym_${p.symbol}`,
      mult: p.mult,
      chance: p.chance,
    }));
  }

  protected loseChance(): number {
    return scratchLoseChance();
  }

  // ---- Armado ------------------------------------------------------------------------------------

  protected build(): void {
    const s = this.scene;
    const root = this.own(s.add.container(CARD.x, CARD.y).setDepth(this.depth + 1));
    this.root = root;
    root.add(s.add.image(0, 0, BACKGROUNDS.scratchCard.key).setOrigin(0, 0));
    const best = Math.max(...SCRATCH_PRIZES.map((p) => p.mult));
    root.add(
      pixelText(
        s,
        SCRATCH_CARD.w / 2,
        SCRATCH_HEADER.y + SCRATCH_HEADER.h / 2,
        t('scratch.upTo', { mult: best }),
        'gold_3',
        2,
      ).setOrigin(0.5, 0.5),
    );
    this.symbols = [];
    for (let i = 0; i < SCRATCH_CELLS; i++) {
      const p = scratchCell(i);
      const symbol = s.add
        .image(p.x + CELL / 2, p.y + CELL / 2, ATLAS.key, frameName('sym_fish', 'default', 0))
        .setVisible(false);
      this.symbols.push(this.tracks(symbol));
      root.add(symbol);
    }
    if (s.textures.exists(FOIL_KEY)) s.textures.remove(FOIL_KEY);
    this.foil = s.textures.createCanvas(FOIL_KEY, SIDE, SIDE);
    root.add(s.add.image(SCRATCH_GRID.x, SCRATCH_GRID.y, FOIL_KEY).setOrigin(0, 0));
    this.footer = pixelText(s, SCRATCH_CARD.w / 2, SCRATCH_FOOTER_Y, '', 'velvet_2')
      .setDropShadow(0, 0, 0, 0)
      .setOrigin(0.5, 0.5);
    root.add(this.footer);

    this.coin = this.own(
      s.add
        .image(0, 0, ATLAS.key, frameName('scratch_coin', 'default', 0))
        .setDepth(this.depth + 4)
        .setVisible(false),
    );
    this.buildAllButton();

    s.input.on('pointerdown', this.onDown);
    s.input.on('pointermove', this.onMove);
    s.input.on('pointerup', this.onUp);

    this.setPhase('idle');
    this.paintFoil();
    this.dropIn();
    // Una tarjeta pagada y sin cobrar (recargaste a mitad de camino): se sigue raspando.
    const pending = this.session.core.state.scratch;
    if (pending) this.deal(pending);
  }

  private buildAllButton(): void {
    const s = this.scene;
    const { w, h } = ALL_BUTTON;
    const button = s.add
      .container(CENTER_X, BELOW_Y, [
        panel(s, -w / 2, -h / 2, w, h),
        pixelText(s, 0, 0, t('scratch.all'), 'gold_3').setOrigin(0.5, 0.5),
      ])
      .setDepth(this.depth + 2)
      .setSize(w, h)
      .setVisible(false);
    makeButton(button, () => this.scratchAll());
    this.allButton = this.own(button);
  }

  protected teardown(): void {
    const { input } = this.scene;
    input.off('pointerdown', this.onDown);
    input.off('pointermove', this.onMove);
    input.off('pointerup', this.onUp);
    this.root = null;
    this.symbols = [];
    this.coin = null;
    this.footer = null;
    this.allButton = null;
    this.banner = null;
    this.last = null;
    // La textura queda en memoria (es chica) y se rehace al volver a abrir.
    this.foil = null;
    this.phase = 'idle';
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.playing = phase === 'scratching' || phase === 'resolving';
    if (phase === 'idle') this.footer?.setText(t('scratch.pick'));
    if (phase === 'scratching') this.footer?.setText(t('scratch.hint'));
    this.allButton?.setVisible(phase === 'scratching');
    if (phase === 'scratching') {
      registerSnapPoint('table_ui_all', CENTER_X, BELOW_Y);
      for (let i = 0; i < SCRATCH_CELLS; i++) {
        const c = this.cellCenter(i);
        registerSnapPoint(`table_ui_cell_${i}`, c.x, c.y);
      }
    } else {
      removeSnapPoint('table_ui_all');
      this.coin?.setVisible(false);
    }
  }

  /** Centro de una casilla, en la pantalla. */
  private cellCenter(i: number): Pt {
    const p = scratchCell(i);
    return { x: CARD.x + p.x + CELL / 2, y: CARD.y + p.y + CELL / 2 };
  }

  /** Cubre las 9 casillas con lámina nueva. */
  private paintFoil(): void {
    const foil = this.foil;
    if (!foil) return;
    foil.getContext().clearRect(0, 0, SIDE, SIDE);
    for (let i = 0; i < SCRATCH_CELLS; i++) {
      const p = scratchCell(i);
      const x = p.x - SCRATCH_GRID.x;
      const y = p.y - SCRATCH_GRID.y;
      foil.drawFrame(ATLAS.key, frameName('scratch_foil', 'default', 0), x, y, false);
    }
    foil.refresh();
    this.mask = new Uint8Array(SIDE * SIDE);
    this.cleared = new Array<number>(SCRATCH_CELLS).fill(0);
    this.opened = new Array<boolean>(SCRATCH_CELLS).fill(false);
  }

  private dropIn(): void {
    const root = this.root;
    if (!root) return;
    this.scene.tweens.killTweensOf(root);
    root.setY(-SCRATCH_CARD.h);
    this.scene.tweens.add({ targets: root, y: CARD.y, duration: 320, ease: 'Back.easeOut' });
  }

  // ---- Jugar -------------------------------------------------------------------------------------

  protected play(choice: BetChoice): boolean {
    const card = this.session.core.playScratch(choice);
    if (!card) return false;
    sfx().play('chip_drop', { vary: false });
    if (choice !== 'free') this.deps.onBet({ x: CENTER_X, y: CARD.y + SCRATCH_CARD.h / 2 });
    this.deal(card);
    return true;
  }

  /** Reparte una tarjeta: símbolos nuevos bajo lámina nueva. */
  private deal(card: ScratchCard): void {
    this.cells = card.cells;
    this.highlightRow(null);
    if (this.banner) this.scene.tweens.killTweensOf(this.banner);
    this.banner?.destroy();
    this.banner = null;
    this.symbols.forEach((image, i) => {
      this.scene.tweens.killTweensOf(image);
      const p = scratchCell(i);
      image
        .setFrame(frameName(`sym_${card.cells[i] ?? 'fish'}`, 'default', 0))
        .setPosition(p.x + CELL / 2, p.y + CELL / 2)
        .setScale(1)
        .clearTint()
        .setVisible(true);
    });
    this.paintFoil();
    this.dropIn();
    this.setPhase('scratching');
  }

  private readonly onDown = (pointer: Input.Pointer): void => {
    if (this.phase !== 'scratching' || this.deps.covered() || !this.overGrid(pointer)) return;
    const at = { x: pointer.x, y: pointer.y };
    this.last = at;
    const { x, y } = CLICK_STROKE;
    this.stroke({ x: at.x - x, y: at.y + y }, { x: at.x + x, y: at.y - y });
  };

  private readonly onMove = (pointer: Input.Pointer): void => {
    const scratching = this.phase === 'scratching';
    const over = scratching && this.overGrid(pointer);
    this.coin?.setVisible(over).setPosition(Math.round(pointer.x) + 4, Math.round(pointer.y) + 4);
    if (!scratching || !pointer.isDown || !this.last) return;
    const at = { x: pointer.x, y: pointer.y };
    this.stroke(this.last, at);
    this.last = at;
  };

  private readonly onUp = (): void => {
    this.last = null;
  };

  private overGrid(p: Pt): boolean {
    const x = p.x - CARD.x - SCRATCH_GRID.x;
    const y = p.y - CARD.y - SCRATCH_GRID.y;
    return x >= -BRUSH && y >= -BRUSH && x < SIDE + BRUSH && y < SIDE + BRUSH;
  }

  /** Raspa en línea recta de un punto a otro (en la pantalla). */
  private stroke(from: Pt, to: Pt): void {
    const foil = this.foil;
    if (!foil) return;
    const ox = CARD.x + SCRATCH_GRID.x;
    const oy = CARD.y + SCRATCH_GRID.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2));
    let removed = 0;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      removed += this.rub(
        Math.round(from.x + (to.x - from.x) * k - ox),
        Math.round(from.y + (to.y - from.y) * k - oy),
      );
    }
    if (removed === 0) return;
    foil.refresh();
    const now = this.scene.time.now;
    if (now - this.lastSound > SCRATCH_SOUND_GAP_MS) {
      this.lastSound = now;
      sfx().play('scratch');
      this.flakes(to, 2);
    }
    for (let i = 0; i < SCRATCH_CELLS; i++) {
      if (!this.opened[i] && (this.cleared[i] ?? 0) >= PIXELS * OPEN_AT) this.openCell(i);
    }
  }

  /** Borra un circulito de lámina y devuelve cuántos píxeles nuevos limpió. */
  private rub(cx: number, cy: number): number {
    const ctx = this.foil?.getContext();
    if (!ctx) return 0;
    const step = CELL + SCRATCH_GRID.gap;
    let removed = 0;
    for (let dy = -BRUSH; dy <= BRUSH; dy++) {
      const half = Math.floor(Math.sqrt(BRUSH * BRUSH - dy * dy));
      const y = cy + dy;
      if (y < 0 || y >= SIDE || y % step >= CELL) continue;
      for (let x = Math.max(0, cx - half); x <= Math.min(SIDE - 1, cx + half); x++) {
        if (x % step >= CELL || this.mask[y * SIDE + x]) continue;
        this.mask[y * SIDE + x] = 1;
        const cell = Math.floor(y / step) * SCRATCH_GRID.cols + Math.floor(x / step);
        this.cleared[cell] = (this.cleared[cell] ?? 0) + 1;
        removed++;
      }
      ctx.clearRect(cx - half, y, half * 2 + 1, 1);
    }
    return removed;
  }

  /** Virutas plateadas que saltan. */
  private flakes(at: Pt, count: number): void {
    this.particles.burst('shell', at.x, at.y, count, {
      tint: [paletteInt('rare_common'), paletteInt('grey_2'), paletteInt('white')],
    });
  }

  /** La casilla queda limpia y su símbolo salta. Con el tercero igual, ¡premio! */
  private openCell(i: number): void {
    if (this.opened[i]) return;
    this.opened[i] = true;
    const p = scratchCell(i);
    this.foil?.getContext().clearRect(p.x - SCRATCH_GRID.x, p.y - SCRATCH_GRID.y, CELL, CELL);
    this.foil?.refresh();
    this.flakes(this.cellCenter(i), 4);
    const symbol = this.cells[i];
    const same = this.cells.flatMap((c, j) => (c === symbol && this.opened[j] ? [j] : []));
    const mult = SCRATCH_PRIZES.find((x) => x.symbol === symbol)?.mult ?? 0;
    const openCount = this.opened.filter(Boolean).length;
    sfx().play('symbol_pop', { pitch: 1 + openCount * 0.06, vary: false });
    this.hop(i, 1.3);
    if (this.phase !== 'scratching') return;
    if (same.length >= SCRATCH_MATCH) {
      this.resolve(REST_STEP_MS);
      return;
    }
    // Dos de un símbolo bueno: laten juntos y suena el corazón.
    if (same.length === SCRATCH_MATCH - 1 && mult >= TENSION_MULT) {
      sfx().play('heartbeat', { vary: false });
      for (const j of same) this.hop(j, 1.4);
    }
    if (this.opened.every(Boolean)) this.finish();
  }

  private hop(i: number, scale: number): void {
    const image = this.symbols[i];
    if (!image) return;
    this.scene.tweens.killTweensOf(image);
    image.setScale(0.6);
    this.scene.tweens.chain({
      targets: image,
      tweens: [
        { scale, duration: 110, ease: 'Quad.easeOut' },
        { scale: 1, duration: 160, ease: 'Bounce.easeOut' },
      ],
    });
  }

  private scratchAll(): void {
    if (this.phase !== 'scratching') return;
    this.resolve(AUTO_STEP_MS);
  }

  /** Se abre solo lo que falta, una casilla cada `stepMs`, y después se cobra. */
  private resolve(stepMs: number): void {
    this.setPhase('resolving');
    const left = this.opened.flatMap((o, i) => (o ? [] : [i]));
    left.forEach((cell, n) => {
      this.after((n + 1) * stepMs, () => {
        sfx().play('scratch', { volume: 0.6 });
        this.openCell(cell);
      });
    });
    this.after((left.length + 1) * stepMs + 140, () => this.finish());
  }

  /** Todo a la vista: cobrar y festejar (o no). */
  private finish(): void {
    if (this.phase === 'done') return;
    const result = this.session.core.claimScratch();
    this.setPhase('done');
    if (!result) return;
    const prize = scratchPrize(this.cells);
    if (!prize) {
      sfx().play('table_lose', { vary: false });
      this.footer?.setText(t('casino.lose'));
      for (const image of this.symbols) image.setTint(paletteInt('grey_2'));
      this.refresh();
      return;
    }
    this.highlightRow(SCRATCH_PRIZES.indexOf(prize));
    this.footer?.setText(prize.mult === 1 ? t('casino.betBack') : `×${prize.mult}`);
    this.symbols.forEach((image, i) => {
      if (this.cells[i] !== prize.symbol) {
        image.setTint(paletteInt('grey_2'));
        return;
      }
      const at = this.cellCenter(i);
      this.particles.burst('sparkle', at.x, at.y, 6, { tint: paletteInt('gold_4') });
      this.scene.tweens.killTweensOf(image);
      image.setScale(1);
      this.scene.tweens.add({
        targets: image,
        y: image.y - 4,
        duration: 200,
        delay: i * 30,
        yoyo: true,
        repeat: effectsReduced() ? 1 : -1,
        ease: 'Quad.easeOut',
      });
    });
    this.showBanner(
      tKey(`scratch.win.${prize.symbol}`),
      `+${this.session.money(result.payout)}`,
      prize.mult,
    );
    this.celebrate(prize.mult);
    this.deps.onPaid(result, { x: CENTER_X, y: BELOW_Y + 12 }, prize.mult);
    this.refresh();
  }

  /** El cartel debajo de la tarjeta: qué salió y cuánto paga. */
  private showBanner(title: string, money: string, mult: number): void {
    const s = this.scene;
    const top = pixelText(s, 0, -13, title, mult > 1 ? 'gold_4' : 'cream').setOrigin(0.5, 0.5);
    const amount = pixelText(s, 0, 6, money, 'gold_3', 2).setOrigin(0.5, 0.5);
    const w = Math.ceil(Math.max(top.width, amount.width, 110)) + 28;
    const banner = s.add
      .container(CENTER_X, BELOW_Y + 6, [panel(s, -Math.round(w / 2), -24, w, 48), top, amount])
      .setDepth(this.depth + 3)
      .setScale(0);
    this.banner = this.own(banner);
    s.tweens.add({ targets: banner, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  /** Cuanto más paga, más fiesta. Recuperar la apuesta (×1) no se festeja como un premio. */
  private celebrate(mult: number): void {
    const s = this.scene;
    const y = CARD.y + SCRATCH_CARD.h / 2;
    if (mult <= 1) {
      sfx().play('symbol_pop', { pitch: 0.8, vary: false });
      return;
    }
    sfx().play(mult >= HUGE_MULT ? 'reveal_legendary' : 'wheel_win', { vary: false });
    this.particles.burst('confetti', CENTER_X, CARD.y + 20, mult >= BIG_MULT ? 40 : 16, {
      tint: [paletteInt('gold_3'), paletteInt('rare_mythic'), paletteInt('rare_special')],
    });
    if (mult < BIG_MULT) return;
    flash(s, 160, 'gold_4');
    shake(s, 2, 220);
    this.particles.burst('ring', CENTER_X, y, 1);
    this.particles.burst('star', CENTER_X, y, 18, { tint: paletteInt('gold_3') });
    if (mult < HUGE_MULT) return;
    // Premio mayor: lluvia de monedas de lado a lado.
    for (let i = 0; i < 12; i++) {
      this.after(i * 90, () =>
        this.particles.burst('coin', this.rng.int(40, s.scale.width - 40), -8, 5),
      );
    }
    this.after(260, () => shake(s, 3, 300));
  }

  protected settle(): void {
    const prize = scratchPrize(this.cells);
    const result = this.session.core.claimScratch();
    if (result && prize) this.deps.onPaid(result, { x: CENTER_X, y: 160 }, prize.mult);
  }
}
