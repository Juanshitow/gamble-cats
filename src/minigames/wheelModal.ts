/**
 * Rueda de la Fortuna (GDD §6): ventana sobre el escenario con la rueda a la izquierda y, a la
 * derecha, la lista de premios con su probabilidad real.
 *
 * La rueda no gira (rotar pixel art rompe los píxeles): una luz recorre los 50 focos del aro,
 * cada vez más lento, y frena en la casilla que eligió el core. Mientras espera, los focos hacen
 * una "carrera" de luces, como en los casinos.
 *
 * Flujo: ¡GIRAR! → `core.spinWheel()` (el core decide y guarda la casilla) → la luz corre y frena →
 * ¡COBRAR! → `core.claimWheel()` (aplica el premio) → se cierra.
 */
import type { Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { WHEEL, wheelPoint } from '../../art/backgrounds/wheelLayout';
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

const BOX = { w: 452, h: 300 } as const;
const BOX_X = Math.round((SCREEN.width - BOX.w) / 2);
const BOX_Y = Math.round((SCREEN.height - BOX.h) / 2);
const WHEEL_X = BOX_X + 18;
const WHEEL_Y = BOX_Y + 40;
const LIST = { x: BOX_X + 206, y: BOX_Y + 50, w: 228, rowH: 17 } as const;
const BUTTON = { w: 104, h: 22 } as const;
/** Vueltas completas de la luz antes de empezar a frenar en la casilla. */
const LAPS = 3;
const SPIN_MS = 4200;
const IDLE_STEP_MS = 140;
const MIN_TICK_GAP_MS = 28;
const WIN_BLINKS = 6;

export interface WheelClaim {
  slice: number;
  prize: string;
  outcome: RewardOutcome;
  /** Centro del ícono del premio en la pantalla (de ahí salen las monedas). */
  at: { x: number; y: number };
}

export class WheelModal {
  private parts: Phaser.GameObjects.GameObject[] = [];
  private bulbs: Phaser.GameObjects.Image[] = [];
  private icons: Phaser.GameObjects.Image[] = [];
  private rows: Phaser.GameObjects.BitmapText[] = [];
  private button: Phaser.GameObjects.Container | null = null;
  private buttonText: Phaser.GameObjects.BitmapText | null = null;
  private result: Phaser.GameObjects.BitmapText | null = null;
  private resultDetail: Phaser.GameObjects.BitmapText | null = null;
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
    const box = s.add.container(0, 0).setDepth(this.depth + 1);
    this.parts = [dim, box];

    box.add(panel(s, BOX_X, BOX_Y, BOX.w, BOX.h));
    box.add(
      pixelText(s, SCREEN.width / 2, BOX_Y + 9, t('wheel.title'), 'gold_3', 2).setOrigin(0.5, 0),
    );
    box.add(s.add.image(WHEEL_X, WHEEL_Y, BACKGROUNDS.wheel.key).setOrigin(0, 0));

    // Focos del aro y los íconos de cada casilla.
    this.bulbs = [];
    for (let i = 0; i < WHEEL.bulbs; i++) {
      const p = wheelPoint((i + 0.5) / WHEEL.bulbs, WHEEL.bulbRadius);
      const bulb = s.add
        .image(
          WHEEL_X + Math.round(p.x) - 2,
          WHEEL_Y + Math.round(p.y) - 2,
          ATLAS.key,
          frameName('wheel_bulb', 'off', 0),
        )
        .setOrigin(0, 0);
      this.bulbs.push(bulb);
      box.add(bulb);
    }
    const layout = wheelLayout();
    this.icons = layout.map((slice, i) => {
      const p = wheelPoint((slice.start + slice.end) / 2, WHEEL.iconRadius);
      const icon = s.add.image(
        WHEEL_X + Math.round(p.x),
        WHEEL_Y + Math.round(p.y),
        ATLAS.key,
        frameName(WHEEL_SLICES[i]?.icon ?? 'reward_loot', 'default', 0),
      );
      box.add(icon);
      return icon;
    });

    // Lista de premios con su probabilidad real.
    const lang = getLang();
    box.add(pixelText(s, LIST.x, LIST.y - 13, t('wheel.prize'), 'grey_2'));
    box.add(
      pixelText(s, LIST.x + LIST.w, LIST.y - 13, t('wheel.chance'), 'grey_2').setOrigin(1, 0),
    );
    this.rows = [];
    layout.forEach((slice, i) => {
      const def = WHEEL_SLICES[i];
      if (!def) return;
      const y = LIST.y + i * LIST.rowH;
      const name = pixelText(s, LIST.x + 20, y + 3, rewardName(def.id), 'cream');
      box.add([
        s.add.image(LIST.x, y, ATLAS.key, frameName(def.icon, 'default', 0)).setOrigin(0, 0),
        name,
        pixelText(s, LIST.x + LIST.w, y + 3, formatPercent(slice.chance, lang), 'gold_3').setOrigin(
          1,
          0,
        ),
      ]);
      this.rows.push(name);
    });

    const resultY = LIST.y + layout.length * LIST.rowH + 6;
    this.result = pixelText(s, LIST.x + LIST.w / 2, resultY, '', 'gold_3').setOrigin(0.5, 0);
    this.resultDetail = pixelText(s, LIST.x + LIST.w / 2, resultY + 12, '', 'cream').setOrigin(
      0.5,
      0,
    );
    box.add([this.result, this.resultDetail]);

    this.makeSpinButton(box, LIST.x + LIST.w / 2, BOX_Y + BOX.h - 50);
    box.add(
      pixelText(s, SCREEN.width / 2, BOX_Y + BOX.h - 18, t('wheel.note'), 'grey_1').setOrigin(
        0.5,
        0,
      ),
    );

    // Al abrir: la carrera de luces.
    this.startIdle();
    sfx().play('ability_ready', { vary: false, volume: 0.6 });

    // Si se recargó a mitad de un giro, la casilla ya está decidida: se vuelve a mostrar igual.
    if (this.session.core.state.wheelResult !== null) this.setButton(t('wheel.spin'));
  }

  private makeSpinButton(box: Phaser.GameObjects.Container, cx: number, cy: number): void {
    const s = this.scene;
    const bg = panel(s, -BUTTON.w / 2, -BUTTON.h / 2, BUTTON.w, BUTTON.h);
    const text = pixelText(s, 0, -6, t('wheel.spin'), 'gold_3').setOrigin(0.5, 0);
    const button = s.add.container(Math.round(cx), Math.round(cy), [bg, text]);
    button.setSize(BUTTON.w, BUTTON.h);
    makeButton(button, () => this.press());
    box.add(button);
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
    registerSnapPoint('wheel_button', cx, cy);
  }

  private setButton(label: string): void {
    this.buttonText?.setText(label);
    this.button?.setVisible(label !== '');
  }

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
    const info = wheelLayout()[slice];
    if (!info) return;
    const first = Math.round(info.start * WHEEL.bulbs);
    const last = Math.max(first, Math.round(info.end * WHEEL.bulbs) - 1);
    const target = this.rng.int(first, last);
    const steps = LAPS * WHEEL.bulbs + ((target - this.lit + WHEEL.bulbs) % WHEEL.bulbs);
    const start = this.lit;
    let shown = -1;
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
        this.light((start + step) % WHEEL.bulbs, true);
        const now = this.scene.time.now;
        if (now - lastTick > MIN_TICK_GAP_MS) {
          lastTick = now;
          sfx().play('wheel_tick', { volume: 0.7 });
        }
      },
      onComplete: () => {
        this.lit = target;
        this.land(slice);
      },
    });
  }

  /** Prende un foco (y el anterior, más apagado, como estela). */
  private light(index: number, trail: boolean): void {
    this.bulbs.forEach((b, i) => {
      const on = i === index || (trail && i === (index + WHEEL.bulbs - 1) % WHEEL.bulbs);
      b.setFrame(frameName('wheel_bulb', on ? 'on' : 'off', 0));
    });
  }

  private land(slice: number): void {
    this.state = 'won';
    const def = WHEEL_SLICES[slice];
    const info = wheelLayout()[slice];
    const icon = this.icons[slice];
    if (!def || !info || !icon) return;
    sfx().play('wheel_win', { vary: false });
    this.particles.burst('sparkle', icon.x, icon.y, 14, {
      tint: [paletteInt('gold_4'), paletteInt('white')],
    });
    if (def.id === 'legendary_egg' || def.id === 'epic_egg') {
      this.particles.burst('confetti', icon.x, icon.y, 18, {
        tint: [paletteInt('gold_3'), paletteInt('rare_epic'), paletteInt('rare_mythic')],
      });
    }
    this.scene.tweens.add({
      targets: icon,
      scale: 1.8,
      duration: 160,
      yoyo: true,
      repeat: 1,
      ease: 'Quad.easeOut',
    });
    this.rows[slice]?.setTint(paletteInt('gold_3'));
    this.result?.setText(t('wheel.won', { prize: rewardName(def.id) }));
    this.resultDetail?.setText(rewardPromise(def.reward));

    // Todos los focos de la casilla parpadean juntos.
    const first = Math.round(info.start * WHEEL.bulbs);
    const last = Math.round(info.end * WHEEL.bulbs) - 1;
    let on = true;
    this.scene.time.addEvent({
      delay: 120,
      repeat: WIN_BLINKS * 2 - 1,
      callback: () => {
        this.bulbs.forEach((b, i) => {
          const inSlice = i >= first && i <= last;
          b.setFrame(frameName('wheel_bulb', inSlice && on ? 'on' : 'off', 0));
        });
        on = !on;
      },
    });
    this.setButton(t('wheel.claim'));
  }

  private claim(): void {
    const slice = this.winner;
    const icon = this.icons[slice];
    const outcome = this.session.core.claimWheel();
    const def = WHEEL_SLICES[slice];
    const at = icon ? { x: icon.x, y: icon.y } : { x: SCREEN.width / 2, y: SCREEN.height / 2 };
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

  close(): void {
    this.stopIdle();
    this.scene.tweens.killTweensOf([...this.icons, ...(this.buttonText ? [this.buttonText] : [])]);
    for (const p of this.parts) {
      this.scene.tweens.killTweensOf(p);
      p.destroy();
    }
    this.parts = [];
    this.bulbs = [];
    this.icons = [];
    this.rows = [];
    this.button = null;
    this.buttonText = null;
    this.result = null;
    this.resultDetail = null;
    removeSnapPoints('wheel_');
  }
}
