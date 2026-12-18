/**
 * Rueda de la Fortuna (GDD §6): un número del show sobre el escenario. La rueda grande en el
 * centro, sobre su pedestal y con rayos de luz detrás; arriba, la cinta del título; a la
 * izquierda, el Crupier que la presenta; a la derecha, un desplegable chico con las
 * probabilidades reales (cerrado al abrir) y, al ganar, la tarjeta del premio.
 *
 * La rueda no gira (rotar pixel art rompe los píxeles): una luz recorre los 50 focos del aro,
 * cada vez más lento, y frena en la casilla que eligió el core. Mientras espera, los focos hacen
 * una "carrera" de luces, como en los casinos, y el aro suelta brillitos.
 *
 * Flujo: ¡GIRAR! → `core.spinWheel()` (el core decide y guarda la casilla) → la luz corre y frena →
 * ¡COBRAR! → `core.claimWheel()` (aplica el premio) → se cierra.
 */
import type { Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, animKey, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { WHEEL, WHEEL_BURST, WHEEL_RIBBON, wheelPoint } from '../../art/backgrounds/wheelLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { formatPercent } from '../core/format';
import { wheelLayout } from '../core/minigames/wheel';
import type { RewardOutcome } from '../core/rewards';
import type { Rng } from '../core/rng';
import { WHEEL_SLICES } from '../data/events';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { effectsReduced } from '../fx/effects';
import type { Particles } from '../fx/particles';
import { getLang, t } from '../i18n';
import type { Session } from '../session';
import { makeButton } from '../ui/button';
import { panel, pixelText } from '../ui/pixel';
import { rewardName, rewardPromise } from '../ui/rewardText';

/** Centro de la rueda en la pantalla. */
const CENTER = { x: SCREEN.width / 2, y: 158 } as const;
const RIBBON_Y = 2;
/** Mitad de la altura de la banda de la cinta (ahí va el título, centrado). */
const TITLE_Y = Math.round((WHEEL_RIBBON.bandTop + WHEEL_RIBBON.bandBottom) / 2) + 1;
const BUTTON = { w: 128, h: 28, y: 338 } as const;
/** El Crupier (al doble): pie en `y`, centro en `x`. */
const HOST = { x: 106, y: 300, size: 48 * 2 } as const;
/** Desplegable de probabilidades (arriba a la derecha). */
const ODDS = { x: 462, y: 44, w: 166, toggleH: 20, rowH: 16, pad: 8 } as const;
/** Tarjeta del premio (aparece al ganar, debajo del desplegable). */
const CARD = { x: 462, y: 120, w: 166, h: 98 } as const;
/** Vueltas completas de la luz antes de empezar a frenar en la casilla. */
const LAPS = 3;
const SPIN_MS = 4200;
const IDLE_STEP_MS = 140;
const WIN_BLINK_MS = 160;
const TWINKLE_MS = 320;
const MIN_TICK_GAP_MS = 28;

export interface WheelClaim {
  slice: number;
  prize: string;
  outcome: RewardOutcome;
  /** Centro del ícono del premio en la pantalla (de ahí salen las monedas). */
  at: { x: number; y: number };
}

export class WheelModal {
  /** Todo lo que se destruye al cerrar (los de arriba de la lista). */
  private parts: Phaser.GameObjects.GameObject[] = [];
  /** Lo que tiene tweens propios adentro de un contenedor (hay que cortarlos al cerrar). */
  private animated: Phaser.GameObjects.GameObject[] = [];
  private stage: Phaser.GameObjects.Container | null = null;
  private bulbs: Phaser.GameObjects.Image[] = [];
  private icons: Phaser.GameObjects.Image[] = [];
  private iconScales: number[] = [];
  private oddsRows: Phaser.GameObjects.BitmapText[] = [];
  private oddsList: Phaser.GameObjects.Container | null = null;
  private oddsArrow: Phaser.GameObjects.Image | null = null;
  private host: Phaser.GameObjects.Sprite | null = null;
  private bubble: Phaser.GameObjects.Container | null = null;
  private button: Phaser.GameObjects.Container | null = null;
  private buttonText: Phaser.GameObjects.BitmapText | null = null;
  private timers: Phaser.Time.TimerEvent[] = [];
  private idle: Phaser.Time.TimerEvent | null = null;
  private lit = 0;
  private state: 'ready' | 'spinning' | 'won' = 'ready';
  private winner = -1;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    private readonly particles: Particles,
    private readonly rng: Rng,
    private readonly onClaimed: (claim: WheelClaim) => void,
  ) {}

  get isOpen(): boolean {
    return this.parts.length > 0;
  }

  open(): void {
    if (this.isOpen) return;
    this.state = 'ready';
    this.winner = -1;
    const s = this.scene;
    const dim = s.add
      .tileSprite(0, 0, SCREEN.width, SCREEN.height, ATLAS.key, frameName('ui_dim', 'default', 0))
      .setOrigin(0, 0)
      .setDepth(this.depth)
      .setInteractive();
    this.parts = [dim];

    this.buildStage();
    this.buildRibbon();
    this.buildHost();
    this.buildOdds();
    this.buildButton();

    // Al abrir: la carrera de luces y los brillitos del aro.
    this.startIdle();
    this.timers.push(
      s.time.addEvent({ delay: TWINKLE_MS, loop: true, callback: () => this.twinkle() }),
    );
    sfx().play('ability_ready', { vary: false, volume: 0.6 });
  }

  // ---- Armado ---------------------------------------------------------------------------------

  /** La rueda (con sus focos e íconos) y los rayos de atrás, en un contenedor centrado. */
  private buildStage(): void {
    const s = this.scene;
    const stage = s.add.container(CENTER.x, CENTER.y).setDepth(this.depth + 1);
    this.stage = stage;
    this.parts.push(stage);
    const half = WHEEL_BURST.size / 2;
    stage.add(s.add.image(-half, -half, BACKGROUNDS.wheelBurst.key).setOrigin(0, 0));
    stage.add(s.add.image(-WHEEL.center, -WHEEL.center, BACKGROUNDS.wheel.key).setOrigin(0, 0));

    const b = Math.floor(WHEEL.bulbSize / 2);
    this.bulbs = [];
    for (let i = 0; i < WHEEL.bulbs; i++) {
      const p = wheelPoint((i + 0.5) / WHEEL.bulbs, WHEEL.bulbRadius);
      const bulb = s.add
        .image(
          Math.round(p.x) - WHEEL.center - b,
          Math.round(p.y) - WHEEL.center - b,
          ATLAS.key,
          frameName('wheel_bulb', 'off', 0),
        )
        .setOrigin(0, 0);
      this.bulbs.push(bulb);
      stage.add(bulb);
    }

    // Íconos: al doble donde entran; en la casilla angosta (el Legendario), a 1× y más afuera.
    this.icons = [];
    this.iconScales = [];
    for (const [i, slice] of wheelLayout().entries()) {
      const big = slice.chance >= WHEEL.bigIconMinChance;
      const r = big ? WHEEL.iconRadius : WHEEL.smallIconRadius;
      const p = wheelPoint((slice.start + slice.end) / 2, r);
      const icon = s.add
        .image(
          Math.round(p.x) - WHEEL.center,
          Math.round(p.y) - WHEEL.center,
          ATLAS.key,
          frameName(WHEEL_SLICES[i]?.icon ?? 'reward_loot', 'default', 0),
        )
        .setScale(big ? 2 : 1);
      this.icons.push(icon);
      this.iconScales.push(big ? 2 : 1);
      stage.add(icon);
    }
    this.animated.push(...this.icons);

    // Entra con un "pop" (al terminar queda en escala 1: los píxeles, enteros).
    stage.setScale(0.6).setAlpha(0);
    s.tweens.add({ targets: stage, scale: 1, alpha: 1, duration: 340, ease: 'Back.easeOut' });
  }

  private buildRibbon(): void {
    const s = this.scene;
    const ribbon = s.add.container(CENTER.x, -WHEEL_RIBBON.height).setDepth(this.depth + 2);
    ribbon.add(
      s.add.image(-WHEEL_RIBBON.width / 2, 0, BACKGROUNDS.wheelRibbon.key).setOrigin(0, 0),
    );
    ribbon.add(pixelText(s, 0, TITLE_Y, t('wheel.title'), 'gold_3', 2).setOrigin(0.5, 0.5));
    this.parts.push(ribbon);
    s.tweens.add({ targets: ribbon, y: RIBBON_Y, duration: 380, delay: 90, ease: 'Back.easeOut' });
  }

  /** El Crupier presenta la rueda, con su globo. */
  private buildHost(): void {
    const s = this.scene;
    const host = s.add
      .sprite(-HOST.size, HOST.y, ATLAS.key)
      .setOrigin(0.5, 1)
      .setScale(2)
      .setDepth(this.depth + 2)
      .play(animKey('cat_crupier', 'idle'));
    this.host = host;
    const bubble = s.add.container(HOST.x, HOST.y - HOST.size - 14).setDepth(this.depth + 2);
    bubble.setAlpha(0);
    this.bubble = bubble;
    this.parts.push(host, bubble);
    this.say(t('wheel.hostIdle'));
    s.tweens.add({ targets: host, x: HOST.x, duration: 420, delay: 140, ease: 'Cubic.easeOut' });
    s.tweens.add({ targets: bubble, alpha: 1, duration: 200, delay: 480 });
    s.tweens.add({
      targets: bubble,
      y: bubble.y - 2,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private say(text: string): void {
    const bubble = this.bubble;
    if (!bubble) return;
    bubble.removeAll(true);
    const s = this.scene;
    const label = pixelText(s, 0, 0, text, 'gold_3').setOrigin(0.5, 0.5);
    const w = Math.ceil(label.width) + 16;
    const h = 20;
    // Colita del globo, apuntando al Crupier.
    const tail = s.add
      .image(0, h / 2 - 1, ATLAS.key, frameName('ui_arrow', 'default', 0))
      .setOrigin(0.5, 0)
      .setFlipY(true);
    bubble.add([panel(s, Math.round(-w / 2), Math.round(-h / 2), w, h), tail, label]);
  }

  /** El botón "Probabilidades ▾" y su lista (cerrada hasta que la abran). */
  private buildOdds(): void {
    const s = this.scene;
    const { x, y, w, toggleH, rowH, pad } = ODDS;
    const toggle = s.add.container(x + w / 2, y + toggleH / 2).setDepth(this.depth + 3);
    const arrow = s.add
      .image(w / 2 - 16, -3, ATLAS.key, frameName('ui_arrow', 'default', 0))
      .setOrigin(0, 0)
      .setFlipY(true);
    toggle.add([
      panel(s, -w / 2, -toggleH / 2, w, toggleH),
      pixelText(s, -w / 2 + pad, -4, t('wheel.odds'), 'cream'),
      arrow,
    ]);
    toggle.setSize(w, toggleH);
    makeButton(toggle, () => this.toggleOdds());
    this.oddsArrow = arrow;
    registerSnapPoint('wheel_odds', x + w / 2, y + toggleH / 2);

    // La lista: encabezado, una fila por casilla y la nota de abajo.
    const list = s.add.container(x, y + toggleH + 2).setDepth(this.depth + 3);
    const lang = getLang();
    const items: Phaser.GameObjects.GameObject[] = [
      pixelText(s, pad, pad, t('wheel.prize'), 'grey_2'),
      pixelText(s, w - pad, pad, t('wheel.chance'), 'grey_2').setOrigin(1, 0),
    ];
    this.oddsRows = [];
    let rowY = pad + 13;
    for (const [i, slice] of wheelLayout().entries()) {
      const def = WHEEL_SLICES[i];
      if (!def) continue;
      const name = pixelText(s, pad + 19, rowY + 4, rewardName(def.id), 'cream');
      items.push(
        s.add.image(pad, rowY, ATLAS.key, frameName(def.icon, 'default', 0)).setOrigin(0, 0),
        name,
        pixelText(s, w - pad, rowY + 4, formatPercent(slice.chance, lang), 'gold_3').setOrigin(
          1,
          0,
        ),
      );
      this.oddsRows.push(name);
      rowY += rowH;
    }
    const note = pixelText(s, pad, rowY + 4, t('wheel.note'), 'grey_2').setMaxWidth(w - pad * 2);
    items.push(note);
    const h = Math.ceil(rowY + 4 + note.height + pad);
    list.add([panel(s, 0, 0, w, h), ...items]);
    list.setVisible(false);
    this.oddsList = list;
    this.parts.push(toggle, list);
  }

  private toggleOdds(force?: boolean): void {
    const list = this.oddsList;
    if (!list) return;
    const open = force ?? !list.visible;
    if (open === list.visible) return;
    list.setVisible(open);
    this.oddsArrow?.setFlipY(!open);
    if (open) {
      const y = ODDS.y + ODDS.toggleH + 2;
      list.setY(y - 6);
      this.scene.tweens.add({ targets: list, y, duration: 140, ease: 'Quad.easeOut' });
    }
  }

  private buildButton(): void {
    const s = this.scene;
    const { w, h } = BUTTON;
    const text = pixelText(s, 0, 0, t('wheel.spin'), 'gold_3', 2).setOrigin(0.5, 0.5);
    const button = s.add
      .container(CENTER.x, BUTTON.y, [panel(s, -w / 2, -h / 2, w, h), text])
      .setDepth(this.depth + 3);
    button.setSize(w, h);
    makeButton(button, () => this.press());
    this.parts.push(button);
    this.animated.push(text);
    this.button = button;
    this.buttonText = text;
    // Late mientras espera el click.
    s.tweens.add({
      targets: text,
      scale: effectsReduced() ? 1.04 : 1.12,
      duration: 380,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    registerSnapPoint('wheel_button', CENTER.x, BUTTON.y);
  }

  private setButton(label: string): void {
    this.buttonText?.setText(label);
    this.button?.setVisible(label !== '');
  }

  // ---- Juego ----------------------------------------------------------------------------------

  private press(): void {
    if (this.state === 'ready') this.spin();
    else if (this.state === 'won') this.claim();
  }

  private spin(): void {
    const slice = this.session.core.spinWheel();
    if (slice === null) {
      this.close();
      return;
    }
    this.state = 'spinning';
    this.winner = slice;
    this.setButton('');
    this.stopIdle();
    this.toggleOdds(false);
    this.say(t('wheel.hostSpin'));
    const layout = wheelLayout();
    const info = layout[slice];
    if (!info) return;
    const first = Math.round(info.start * WHEEL.bulbs);
    const last = Math.max(first, Math.round(info.end * WHEEL.bulbs) - 1);
    const target = this.rng.int(first, last);
    const steps = LAPS * WHEEL.bulbs + ((target - this.lit + WHEEL.bulbs) % WHEEL.bulbs);
    const start = this.lit;
    let shown = -1;
    let under = -1;
    let lastTick = -Infinity;
    this.scene.tweens.addCounter({
      from: 0,
      to: steps,
      duration: SPIN_MS,
      ease: 'Cubic.easeOut',
      onUpdate: (tween) => {
        const step = Math.floor(tween.getValue() ?? 0);
        if (step === shown) return;
        shown = step;
        const bulb = (start + step) % WHEEL.bulbs;
        this.light(bulb);
        // El ícono de la casilla por la que pasa la luz salta un poquito.
        const turns = (bulb + 0.5) / WHEEL.bulbs;
        const now = layout.findIndex((sl) => turns >= sl.start && turns < sl.end);
        if (now !== under && now !== -1) {
          under = now;
          this.bump(now);
        }
        const time = this.scene.time.now;
        if (time - lastTick > MIN_TICK_GAP_MS) {
          lastTick = time;
          sfx().play('wheel_tick', { volume: 0.7 });
        }
      },
      onComplete: () => {
        this.lit = target;
        this.land(slice);
      },
    });
  }

  /** Prende un foco (y el anterior, como estela). */
  private light(index: number): void {
    this.bulbs.forEach((b, i) => {
      const on = i === index || i === (index + WHEEL.bulbs - 1) % WHEEL.bulbs;
      b.setFrame(frameName('wheel_bulb', on ? 'on' : 'off', 0));
    });
  }

  private bump(slice: number): void {
    const icon = this.icons[slice];
    const base = this.iconScales[slice] ?? 1;
    if (!icon) return;
    this.scene.tweens.killTweensOf(icon);
    icon.setScale(base + 1);
    this.scene.tweens.add({ targets: icon, scale: base, duration: 110, ease: 'Quad.easeOut' });
  }

  private land(slice: number): void {
    this.state = 'won';
    const s = this.scene;
    const def = WHEEL_SLICES[slice];
    const info = wheelLayout()[slice];
    const icon = this.icons[slice];
    if (!def || !info || !icon || !this.stage) return;
    const rare = def.id === 'legendary_egg' || def.id === 'epic_egg';
    sfx().play(rare ? 'reveal_legendary' : 'wheel_win', { vary: false });

    // Las demás casillas se apagan; la ganadora late.
    this.icons.forEach((ic, i) => {
      if (i !== slice) ic.setTint(paletteInt('grey_1'));
    });
    const base = this.iconScales[slice] ?? 1;
    s.tweens.killTweensOf(icon);
    icon.setScale(base);
    s.tweens.add({
      targets: icon,
      scale: base + 1,
      duration: 260,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // El premio aparece grande en el centro de la rueda.
    const hubIcon = s.add.image(0, 0, ATLAS.key, frameName(def.icon, 'default', 0)).setScale(0);
    this.stage.add(hubIcon);
    this.animated.push(hubIcon);
    s.tweens.chain({
      targets: hubIcon,
      tweens: [
        { scale: 3, duration: 220, ease: 'Back.easeOut' },
        { scale: 2, duration: 160, ease: 'Quad.easeIn' },
      ],
    });
    this.particles.burst('ring', CENTER.x, CENTER.y, 1);
    this.particles.burst('sparkle', CENTER.x, CENTER.y, 16, {
      tint: [paletteInt('gold_4'), paletteInt('white')],
    });
    this.particles.burst('sparkle', CENTER.x + icon.x, CENTER.y + icon.y, 10, {
      tint: paletteInt('gold_4'),
    });
    this.particles.burst('confetti', CENTER.x, CENTER.y - WHEEL.outer, rare ? 40 : 18, {
      tint: rare
        ? [paletteInt('gold_3'), paletteInt('rare_epic'), paletteInt('rare_mythic')]
        : [paletteInt('gold_3'), paletteInt('velvet_3'), paletteInt('cream')],
    });

    // Todos los focos de la casilla parpadean juntos hasta cobrar.
    const first = Math.round(info.start * WHEEL.bulbs);
    const last = Math.round(info.end * WHEEL.bulbs) - 1;
    let on = true;
    this.timers.push(
      s.time.addEvent({
        delay: WIN_BLINK_MS,
        loop: true,
        callback: () => {
          this.bulbs.forEach((b, i) => {
            const inSlice = i >= first && i <= last;
            b.setFrame(frameName('wheel_bulb', inSlice && on ? 'on' : 'off', 0));
          });
          on = !on;
        },
      }),
    );

    // El Crupier festeja.
    this.say(t('wheel.hostWin'));
    if (this.host) {
      const host = this.host;
      s.tweens.add({
        targets: host,
        y: HOST.y - 12,
        duration: 160,
        yoyo: true,
        repeat: 1,
        ease: 'Quad.easeOut',
      });
      this.particles.burst('heart', host.x, HOST.y - HOST.size, 6);
    }

    this.oddsRows[slice]?.setTint(paletteInt('gold_3'));
    this.showCard(slice);
    this.setButton(t('wheel.claim'));
  }

  /** La tarjeta del premio, a la derecha. */
  private showCard(slice: number): void {
    const def = WHEEL_SLICES[slice];
    if (!def) return;
    const s = this.scene;
    const { w, h } = CARD;
    const card = s.add.container(CARD.x + w / 2, CARD.y + h / 2).setDepth(this.depth + 3);
    const won = t('wheel.won', { prize: rewardName(def.id) });
    let name = pixelText(s, 0, -h / 2 + 60, won, 'gold_3', 2).setOrigin(0.5, 0);
    if (name.width > w - 12) {
      name.destroy();
      name = pixelText(s, 0, -h / 2 + 63, won, 'gold_3').setOrigin(0.5, 0);
    }
    card.add([
      panel(s, -w / 2, -h / 2, w, h),
      pixelText(s, 0, -h / 2 + 7, t('wheel.prizeLabel'), 'grey_2').setOrigin(0.5, 0),
      s.add.image(0, -h / 2 + 38, ATLAS.key, frameName(def.icon, 'default', 0)).setScale(2),
      name,
      pixelText(s, 0, -h / 2 + 81, rewardPromise(def.reward), 'cream').setOrigin(0.5, 0),
    ]);
    card.setScale(0);
    s.tweens.add({ targets: card, scale: 1, duration: 300, delay: 120, ease: 'Back.easeOut' });
    this.parts.push(card);
  }

  private claim(): void {
    const slice = this.winner;
    const icon = this.icons[slice];
    const outcome = this.session.core.claimWheel();
    const def = WHEEL_SLICES[slice];
    const at = icon ? { x: CENTER.x + icon.x, y: CENTER.y + icon.y } : { ...CENTER };
    this.close();
    if (outcome && def) this.onClaimed({ slice, prize: def.id, outcome, at });
  }

  /** Carrera de luces mientras espera: uno de cada tres focos prendido, corriendo. */
  private startIdle(): void {
    let step = 0;
    this.idle = this.scene.time.addEvent({
      delay: IDLE_STEP_MS,
      loop: true,
      callback: () => {
        step = (step + 1) % 3;
        this.bulbs.forEach((b, i) =>
          b.setFrame(frameName('wheel_bulb', i % 3 === step ? 'on' : 'off', 0)),
        );
      },
    });
  }

  private stopIdle(): void {
    this.idle?.remove();
    this.idle = null;
  }

  /** Un brillito en algún punto del aro (no mientras gira: ahí manda la luz). */
  private twinkle(): void {
    if (this.state === 'spinning') return;
    const p = wheelPoint(this.rng.next(), WHEEL.outer + 1);
    this.particles.burst(
      'sparkle',
      CENTER.x + p.x - WHEEL.center,
      CENTER.y + p.y - WHEEL.center,
      1,
      { tint: paletteInt('gold_4') },
    );
  }

  close(): void {
    this.stopIdle();
    for (const timer of this.timers) timer.remove();
    this.timers = [];
    const tweens = this.scene.tweens;
    for (const obj of [...this.animated, ...this.parts]) tweens.killTweensOf(obj);
    for (const p of this.parts) p.destroy();
    this.parts = [];
    this.animated = [];
    this.stage = null;
    this.bulbs = [];
    this.icons = [];
    this.iconScales = [];
    this.oddsRows = [];
    this.oddsList = null;
    this.oddsArrow = null;
    this.host = null;
    this.bubble = null;
    this.button = null;
    this.buttonText = null;
    removeSnapPoints('wheel_');
  }
}
