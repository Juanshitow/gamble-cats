import Decimal from 'break_eternity.js';
import { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import { FRONT, SCREEN, STAGE_X } from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import type { GameEvents } from '../core/events';
import { createRng, randomSeed, type Rng } from '../core/rng';
import { LANGS, type Lang } from '../core/state';
import { getCat } from '../data/cats';
import { getRarity } from '../data/rarities';
import { variantMoneyMult } from '../data/variants';
import { markSceneReady, registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { CoinFlight } from '../fx/coinFlight';
import { flash } from '../fx/effects';
import { coinsForReveal } from '../fx/math';
import { Particles } from '../fx/particles';
import { RollingCounter } from '../fx/rollingCounter';
import { getLang, t, tKey } from '../i18n';
import { getSession, type Session } from '../session';
import { panel, pixelText } from '../ui/pixel';
import { showToast } from '../ui/toast';
import { FX_EVENTS } from './fxEvents';
import { listen, restartOnLangChange } from './listen';

/**
 * HUD superpuesto: dinero, nivel de Mamá, selector de idioma y la tarjeta de revelación.
 * Corre encima de CasinoScene al mismo tiempo; como está arriba, cuando la tarjeta está abierta su
 * fondo oscurecido recibe los clicks y el escenario de abajo no.
 *
 * El dinero de un gato se "cobra" al cerrar su tarjeta: las monedas vuelan al contador y este sube
 * a medida que llegan. El core ya sumó el dinero al revelarse el gato; el contador muestra
 * `dinero − pendiente` (lo que todavía no llegó volando). Es solo presentación.
 */

const DEPTH = { hud: 100, modal: 2000, particles: 2100, coins: 2200 } as const;
const MONEY_PANEL = { x: 4, y: 4, w: 112, h: 22 } as const;
const LANG_PANEL = { w: 50, h: 22, y: 4 } as const;
const CARD = { w: 184, h: 216 } as const;
/** Dónde está el "+$X" dentro de la tarjeta (de ahí salen las monedas) y dónde llegan. */
const CARD_MONEY_Y = 81;
const COIN_TARGET = { x: MONEY_PANEL.x + 12, y: MONEY_PANEL.y + 11 } as const;
/** Desde cuántas monedas suena la "lluvia de monedas" en vez de solo los cling sueltos. */
const COINS_MANY = 10;
/** Cada moneda que llega suena un poco más aguda (hasta un tope). */
const COIN_PITCH_STEP = 0.04;
const COIN_PITCH_STEPS = 10;
/** Colores del confeti de la subida de nivel. */
const CONFETTI: readonly PaletteName[] = [
  'gold_3',
  'rare_mythic',
  'rare_special',
  'rare_uncommon',
  'neon_orange',
  'cream',
];
/** Espera antes de abrir la tarjeta, para que se vea al huevo romperse. */
const REVEAL_DELAY_MS = 160;
/**
 * La tarjeta se queda hasta que hagas click (decidido 2026-12-05). Durante este rato los clicks no
 * la cierran: así, si venías clickeando rápido, no la cierras sin haberla visto.
 */
const CARD_CLOSE_GUARD_MS = 350;
/** Los colores que recorre el Cósmico y el holográfico. */
const RAINBOW: readonly PaletteName[] = [
  'rare_mythic',
  'neon_orange',
  'gold_3',
  'rare_uncommon',
  'rare_special',
  'rare_epic',
];
const RAINBOW_STEP_MS = 120;

type Reveal = GameEvents['cat:revealed'];

/** Una tarjeta por mostrar; si ese gato hizo subir de nivel a Mamá, se festeja al cobrarlo. */
interface CardItem {
  reveal: Reveal;
  levelUp: number | null;
}

/** Avisos que se muestran una sola vez por sesión, aunque la escena se reinicie. */
let loadProblemShown = false;
let saveFailHooked = false;

export class UIScene extends Scene {
  private session!: Session;
  private counter!: RollingCounter;
  private moneyText!: Phaser.GameObjects.BitmapText;
  private levelText!: Phaser.GameObjects.BitmapText;
  private fxRng!: Rng;
  private particles!: Particles;
  private coins!: CoinFlight;
  private coinIcon!: Phaser.GameObjects.Sprite;
  private queue: CardItem[] = [];
  private current: CardItem | null = null;
  private card: Phaser.GameObjects.GameObject[] = [];
  /** Dinero de gatos ya revelados cuyas monedas todavía no llegaron al contador. */
  private pending = new Decimal(0);

  constructor() {
    super('UI');
  }

  create(): void {
    this.session = getSession();
    this.fxRng = createRng(randomSeed());
    this.queue = [];
    this.current = null;
    this.card = [];
    this.pending = new Decimal(0);

    this.createMoneyHud();
    this.createLangToggle();
    this.particles = new Particles(this, this.fxRng, DEPTH.particles);
    this.coins = new CoinFlight(this, this.fxRng, DEPTH.coins);

    const bus = this.session.core.events;
    listen(this, bus, 'money:changed', (e) => this.onMoneyChanged(e));
    listen(this, bus, 'mom:levelUp', (e) => this.onLevelUp(e));
    listen(this, bus, 'cat:revealed', (e) => this.onCatRevealed(e));
    listen(this, bus, 'state:replaced', () => this.scene.restart());
    restartOnLangChange(this);

    this.showStartupWarnings();
    markSceneReady(this.scene.key);
  }

  // ---- Dinero y nivel -------------------------------------------------------------------------

  private createMoneyHud(): void {
    const { x, y, w, h } = MONEY_PANEL;
    panel(this, x, y, w, h).setDepth(DEPTH.hud);
    this.coinIcon = this.add
      .sprite(x + 12, y + 11, ATLAS.key)
      .setDepth(DEPTH.hud)
      .play(animKey('coin', 'spin'));
    this.moneyText = pixelText(this, x + 20, y + 5, '', 'gold_3').setDepth(DEPTH.hud);
    const state = this.session.core.state;
    this.counter = new RollingCounter(
      this,
      this.moneyText,
      (v) => this.session.money(v),
      state.money,
    );

    this.levelText = pixelText(this, x + 4, y + h + 3, '', 'cream').setDepth(DEPTH.hud);
    this.setLevel(state.momLevel);
  }

  /** En el core el nivel empieza en 0 (así lo usan las fórmulas); al jugador se le muestra desde 1. */
  private setLevel(level: number): void {
    this.levelText.setText(t('hud.momLevel', { level: this.session.number(level + 1) }));
  }

  /** Lo que muestra el contador: el dinero menos lo que todavía viene volando. */
  private shownMoney(): Decimal {
    return this.session.core.state.money.sub(this.pending);
  }

  private onMoneyChanged(_: GameEvents['money:changed']): void {
    this.counter.setValue(this.shownMoney());
  }

  /** La subida de nivel se festeja al cobrar el gato que la causó (no debajo de la tarjeta). */
  private onLevelUp({ level }: GameEvents['mom:levelUp']): void {
    const owner = this.queue[this.queue.length - 1] ?? this.current;
    if (owner) owner.levelUp = level;
    else this.celebrateLevel(level);
  }

  private celebrateLevel(level: number): void {
    this.setLevel(level);
    this.levelText.setTint(paletteInt('gold_3'));
    this.pop(this.levelText, 1.4, () => this.levelText.setTint(paletteInt('cream')));
    sfx().play('level_up', { vary: false });
    flash(this, 160, 'gold_4');
    this.particles.burst('confetti', STAGE_X, FRONT.mom.y - 90, 24, {
      tint: CONFETTI.map((c) => paletteInt(c)),
    });
    this.game.events.emit(FX_EVENTS.momLevelUp);
  }

  private pop(
    obj: Phaser.GameObjects.BitmapText | Phaser.GameObjects.Sprite,
    scale = 1.25,
    then?: () => void,
  ): void {
    this.tweens.killTweensOf(obj);
    obj.setScale(1);
    this.tweens.add({
      targets: obj,
      scale,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        obj.setScale(1);
        then?.();
      },
    });
  }

  /**
   * Cobrar: las monedas vuelan de la tarjeta al contador. Cada una suma su parte y suena "cling"
   * (un poco más agudo cada vez); la última suma lo que falte.
   */
  private collect(item: CardItem): void {
    const { money, rarity, variant } = item.reveal;
    const before = this.shownMoney();
    const n = coinsForReveal(rarity, variant);
    const share = money.div(n);
    let released = new Decimal(0);
    if (n >= COINS_MANY) sfx().play('coins_many');
    const from = { x: SCREEN.width / 2, y: SCREEN.height / 2 + CARD_MONEY_Y };
    this.coins.fly(from, COIN_TARGET, n, (i, last) => {
      const part = last ? money.sub(released) : share;
      released = released.add(part);
      this.pending = Decimal.max(0, this.pending.sub(part));
      this.counter.setValue(this.shownMoney());
      sfx().play('coin', {
        pitch: 1 + Math.min(i, COIN_PITCH_STEPS) * COIN_PITCH_STEP,
        volume: 0.8,
      });
      this.pop(this.coinIcon, 1.3);
      if (!last) return;
      // Un salto grande (más de la mitad de lo que tenías) se nota: escala y brillo.
      if (money.gt(before.mul(0.5))) {
        this.moneyText.setTint(paletteInt('gold_4'));
        this.pop(this.moneyText, 1.35, () => this.moneyText.setTint(paletteInt('gold_3')));
        this.particles.burst('sparkle', COIN_TARGET.x, COIN_TARGET.y, 5, {
          tint: paletteInt('gold_4'),
        });
      }
      if (item.levelUp !== null) this.celebrateLevel(item.levelUp);
    });
  }

  // ---- Selector de idioma (temporal: pasa a Ajustes en el Hito 9) -----------------------------

  private createLangToggle(): void {
    const x = SCREEN.width - 4 - LANG_PANEL.w;
    const y = LANG_PANEL.y;
    panel(this, x, y, LANG_PANEL.w, LANG_PANEL.h).setDepth(DEPTH.hud);
    const current = getLang();
    LANGS.forEach((lang: Lang, i) => {
      const cx = x + 14 + i * 22;
      const label = pixelText(
        this,
        cx,
        y + 5,
        t(`lang.${lang}`),
        lang === current ? 'gold_3' : 'grey_1',
      )
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.hud);
      if (lang !== current) {
        label.setInteractive({ useHandCursor: true });
        label.on('pointerover', () => label.setTint(paletteInt('cream')));
        label.on('pointerout', () => label.setTint(paletteInt('grey_1')));
        label.on('pointerdown', () => this.session.changeLang(lang));
      }
      registerSnapPoint(`lang_${lang}`, cx, y + 10);
    });
  }

  // ---- Tarjeta de revelación ------------------------------------------------------------------

  private onCatRevealed(reveal: Reveal): void {
    this.pending = this.pending.add(reveal.money);
    this.queue.push({ reveal, levelUp: null });
    if (this.card.length === 0 && this.queue.length === 1) {
      this.time.delayedCall(REVEAL_DELAY_MS, () => this.showNextCard());
    }
  }

  private showNextCard(): void {
    if (this.card.length > 0) return;
    const item = this.queue.shift();
    if (!item) return;
    this.current = item;
    const { reveal } = item;
    const rarity = getRarity(reveal.rarity);
    const cat = getCat(reveal.catId);
    const cx = SCREEN.width / 2;
    const cy = SCREEN.height / 2;
    const { w, h } = CARD;
    const top = -h / 2;

    const dim = this.add
      .tileSprite(0, 0, SCREEN.width, SCREEN.height, ATLAS.key, frameName('ui_dim', 'default', 0))
      .setOrigin(0, 0)
      .setDepth(DEPTH.modal)
      .setInteractive();

    const box = this.add.container(cx, cy).setDepth(DEPTH.modal + 1);
    const title = pixelText(
      this,
      0,
      top + 8,
      t(`rarityShout.${reveal.rarity}`),
      rarity.color,
      2,
    ).setOrigin(0.5, 0);
    box.add([panel(this, -w / 2, top, w, h), title]);

    // Línea bajo el título: la variante (si salió dorado u holo).
    if (reveal.variant !== 'normal') {
      const mult = variantMoneyMult(reveal.variant);
      const color: PaletteName = reveal.variant === 'golden' ? 'gold_3' : 'rare_special';
      box.add(
        pixelText(this, 0, top + 34, t(`variant.${reveal.variant}`, { mult }), color).setOrigin(
          0.5,
          0,
        ),
      );
    }

    // El gato, a 2× como "zoom" de premio. Sin dibujo todavía: la silueta "?" del color de su rareza.
    const sprite = this.add.sprite(0, -20, ATLAS.key).setScale(2);
    if (cat?.sprite) {
      sprite.play(animKey(cat.sprite, 'idle'));
    } else {
      sprite.play(animKey('cat_unknown', 'idle')).setTint(paletteInt(rarity.color));
    }
    if (reveal.variant === 'golden') sprite.setTint(paletteInt('gold_3'));
    box.add(sprite);

    const name = pixelText(this, 0, 30, cat ? tKey(cat.nameKey) : reveal.catId, 'cream').setOrigin(
      0.5,
      0,
    );
    const desc = pixelText(this, 0, 45, cat ? tKey(cat.descKey) : '', 'grey_2')
      .setMaxWidth(w - 24)
      .setCenterAlign()
      .setOrigin(0.5, 0);
    box.add([name, desc]);

    // "+$X" con la moneda, centrados juntos.
    const money = pixelText(this, 0, 75, `+${this.session.money(reveal.money)}`, 'gold_3');
    const coinW = 8;
    const left = -Math.round((coinW + 3 + money.width) / 2);
    money.setX(left + coinW + 3);
    const coin = this.add.sprite(left, 77, ATLAS.key).setOrigin(0, 0).play(animKey('coin', 'spin'));
    box.add([coin, money]);

    // Dentro de la tarjeta: debajo quedaría encima del texto de la barra.
    box.add(pixelText(this, 0, h / 2 - 18, t('reveal.close'), 'grey_1').setOrigin(0.5, 0));

    if (reveal.isNew) {
      // La cinta entra de golpe un instante después, con destellos.
      const ribbon = this.newRibbon(-w / 2 + 4, top - 6).setScale(0);
      box.add(ribbon);
      this.tweens.add({
        targets: ribbon,
        scale: 1,
        delay: 220,
        duration: 240,
        ease: 'Back.easeOut',
        onStart: () =>
          this.particles.burst('sparkle', cx - w / 2 + 24, cy + top + 2, 6, {
            tint: [paletteInt('gold_4'), paletteInt('white')],
          }),
      });
    }
    sfx().play(reveal.isNew ? 'reveal_new' : 'reveal_common', { vary: false });
    this.particles.burst('sparkle', cx, cy - 20, 8, {
      tint: [paletteInt(rarity.color), paletteInt('white')],
    });

    // Colores que ciclan: título del Cósmico y gato holográfico.
    const cycling: Phaser.GameObjects.Components.Tint[] = [];
    if (rarity.rainbow) cycling.push(title);
    if (reveal.variant === 'holo') cycling.push(sprite);
    let step = 0;
    const rainbow =
      cycling.length > 0
        ? this.time.addEvent({
            delay: RAINBOW_STEP_MS,
            loop: true,
            callback: () => {
              step++;
              for (const obj of cycling)
                obj.setTint(paletteInt(RAINBOW[step % RAINBOW.length] as PaletteName));
            },
          })
        : null;

    // "Pop": la tarjeta aparece desde chica con un rebote.
    box.setScale(0.5);
    this.tweens.add({ targets: box, scale: 1, duration: 260, ease: 'Back.easeOut' });

    this.card = [dim, box];
    const openedAt = this.time.now;
    dim.on('pointerdown', () => {
      if (this.time.now - openedAt < CARD_CLOSE_GUARD_MS) return;
      rainbow?.remove();
      for (const obj of this.card) obj.destroy();
      this.card = [];
      this.current = null;
      removeSnapPoint('card');
      this.collect(item);
      if (this.queue.length > 0) this.showNextCard();
    });
    registerSnapPoint('card', cx, cy);
  }

  /** Cinta de terciopelo con "¡NUEVO!" en la esquina de la tarjeta. */
  private newRibbon(x: number, y: number): Phaser.GameObjects.Container {
    const text = pixelText(this, 6, 3, t('reveal.new'), 'gold_4');
    const w = Math.round(text.width) + 12;
    const bg = this.add
      .rectangle(0, 0, w, 16, paletteInt('velvet_2'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('ink'));
    return this.add.container(x, y, [bg, text]);
  }

  // ---- Avisos ---------------------------------------------------------------------------------

  private showStartupWarnings(): void {
    const problem = this.session.loadProblem;
    if (problem && !loadProblemShown) {
      loadProblemShown = true;
      const key = problem === 'mainCorrupt' ? 'save.backupLoaded' : 'save.allCorrupt';
      this.time.delayedCall(600, () => showToast(this, t(key), 'gold_3', 6000));
    }
    if (!saveFailHooked) {
      saveFailHooked = true;
      // La escena se reinicia pero es siempre la misma instancia: `this` sigue sirviendo.
      this.session.onSaveFailed(() => showToast(this, t('save.writeFailed'), 'velvet_3', 6000));
    }
  }
}
