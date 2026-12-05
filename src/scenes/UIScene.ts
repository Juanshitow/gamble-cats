import { Scene } from 'phaser';
import { ATLAS, animKey, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import type { GameEvents } from '../core/events';
import { LANGS, type Lang } from '../core/state';
import { getCat } from '../data/cats';
import { getRarity } from '../data/rarities';
import { variantMoneyMult } from '../data/variants';
import { markSceneReady, registerSnapPoint, removeSnapPoint } from '../debug/snapHooks';
import { RollingCounter } from '../fx/rollingCounter';
import { getLang, t, tKey } from '../i18n';
import { getSession, type Session } from '../session';
import { panel, pixelText } from '../ui/pixel';
import { showToast } from '../ui/toast';
import { listen, restartOnLangChange } from './listen';

/**
 * HUD superpuesto: dinero, nivel de Mamá, selector de idioma y la tarjeta de revelación.
 * Corre encima de CasinoScene al mismo tiempo; como está arriba, cuando la tarjeta está abierta su
 * fondo oscurecido recibe los clicks y el escenario de abajo no.
 */

const DEPTH = { hud: 100, modal: 2000 } as const;
const MONEY_PANEL = { x: 4, y: 4, w: 112, h: 22 } as const;
const LANG_PANEL = { w: 50, h: 22, y: 4 } as const;
const CARD = { w: 184, h: 216 } as const;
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

/** Avisos que se muestran una sola vez por sesión, aunque la escena se reinicie. */
let loadProblemShown = false;
let saveFailHooked = false;

export class UIScene extends Scene {
  private session!: Session;
  private counter!: RollingCounter;
  private moneyText!: Phaser.GameObjects.BitmapText;
  private levelText!: Phaser.GameObjects.BitmapText;
  private queue: Reveal[] = [];
  private card: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('UI');
  }

  create(): void {
    this.session = getSession();
    this.queue = [];
    this.card = [];

    this.createMoneyHud();
    this.createLangToggle();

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
    this.add
      .sprite(x + 8, y + 7, ATLAS.key)
      .setOrigin(0, 0)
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

  private onMoneyChanged({ money, delta }: GameEvents['money:changed']): void {
    const before = this.counter.value;
    this.counter.setValue(money);
    // Un salto grande (más de la mitad de lo que tenías) se nota: el contador da un saltito.
    if (delta.gt(before.mul(0.5))) this.pop(this.moneyText);
  }

  private onLevelUp({ level }: GameEvents['mom:levelUp']): void {
    this.setLevel(level);
    this.levelText.setTint(paletteInt('gold_3'));
    this.pop(this.levelText, () => this.levelText.setTint(paletteInt('cream')));
  }

  private pop(obj: Phaser.GameObjects.BitmapText, then?: () => void): void {
    this.tweens.killTweensOf(obj);
    obj.setScale(1);
    this.tweens.add({
      targets: obj,
      scale: 1.25,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        obj.setScale(1);
        then?.();
      },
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
    this.queue.push(reveal);
    if (this.card.length === 0 && this.queue.length === 1) {
      this.time.delayedCall(REVEAL_DELAY_MS, () => this.showNextCard());
    }
  }

  private showNextCard(): void {
    const reveal = this.queue.shift();
    if (!reveal || this.card.length > 0) return;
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

    if (reveal.isNew) box.add(this.newRibbon(-w / 2 + 4, top - 6));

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
      removeSnapPoint('card');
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
