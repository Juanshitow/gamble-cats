/**
 * El Árbol Cósmico (GDD §7.4): las mejoras permanentes, en su propia escena encima de todo.
 *
 * Al abrirlo, el casino se oscurece con un tramado y se convierte en un cielo nocturno; Mamá se
 * queda en su lugar y detrás de ella crece una ruleta que gira despacio. Desde los medallones de los
 * palos del aro salen cuatro ramas de neón, una por palo (♦ dinero, ♠ clicks, ♥ huevos, ♣ suerte), y los
 * nodos aparecen uno tras otro. Click en un nodo: una ventanita con precio, descripción y Comprar.
 * Abajo, el Canje (la lista de fichas) y el botón RENACER.
 *
 * El juego sigue corriendo atrás, como con la Tienda; Mamá acá es decorativa (salta al comprar).
 * Al renacer, RebirthScene tapa todo de oro y esta escena se cierra cuando el estado se reemplaza.
 */
import { Geom, Scene, Scenes } from 'phaser';
import { ATLAS, BACKGROUNDS, animKey, frameName } from '../../art/assetKeys';
import { FRONT, SCREEN } from '../../art/backgrounds/casinoLayout';
import {
  VIP_BAR,
  VIP_CENTER,
  VIP_ROULETTE,
  suitBadgePoint,
  vipNodePoint,
  type Pt,
} from '../../art/backgrounds/vipLayout';
import { PALETTE, paletteInt, type PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import Decimal from 'break_eternity.js';
import { isLoungeOpen } from '../core/minigames/stations';
import { createRng, randomSeed } from '../core/rng';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import {
  VIP_COMING_SOON,
  VIP_UPGRADES,
  getVip,
  vipParent,
  type VipDef,
  type VipGroup,
} from '../data/vip';
import { CoinFlight } from '../fx/coinFlight';
import { ditherKeys, ditherTile } from '../fx/dither';
import { effectsReduced } from '../fx/effects';
import { Particles } from '../fx/particles';
import { RollingCounter } from '../fx/rollingCounter';
import { t } from '../i18n';
import { getSession, type Session } from '../session';
import { makeButton } from '../ui/button';
import { ExchangePanel } from '../ui/exchangePanel';
import { panel, pixelText } from '../ui/pixel';
import { RebirthConfirm } from '../ui/rebirthConfirm';
import { SUIT_TEXT, VipPopup } from '../ui/vipPopup';
import { provideTarget } from './guideLink';
import { listen } from './listen';
import { MomAccessoryView } from './momAccessory';

/** Hasta qué altura un nodo tiene lugar para su precio debajo, sin pisar el marco. */
const LABEL_BELOW_MAX_Y = 324;
const DEPTH = {
  blocker: 0,
  dark: 1,
  bg: 2,
  ribbons: 3,
  spin: 4,
  rim: 5,
  mom: 6,
  nodes: 7,
  hud: 8,
  coins: 9,
  particles: 10,
  popup: 11,
  exchange: 12,
  confirm: 13,
} as const;

/** Pasos del oscurecido (de 16 píxeles de cada baldosa de 4×4, cuántos se tapan). */
const DARK_LEVELS = [4, 8, 12] as const;
const STEP_MS = { normal: 140, reduced: 70 } as const;
/** Cuánto tarda cada nivel de cintas en llegar a sus nodos. */
const GROW_MS = { normal: 190, reduced: 90 } as const;
const RIBBON_POINTS = 16;
/**
 * El neón de cada rama (resplandor · tubo · núcleo), encendido cuando el camino está abierto. Apagada, es la línea de una
 * constelación, con una estrellita cada tantos puntos.
 */
const RIBBON_NEON: Record<VipGroup, readonly [PaletteName, PaletteName, PaletteName]> = {
  diamonds: ['gold_1', 'gold_3', 'gold_4'],
  spades: ['plum_2', 'rare_epic', 'pastel_lilac'],
  hearts: ['plum_2', 'rare_mythic', 'pink'],
  clubs: ['felt_1', 'felt_3', 'pastel_mint'],
  zero: ['felt_1', 'felt_3', 'pastel_mint'],
};
const RIBBON_STARS = 4;
/** Cuánto se curvan las cintas (fracción de su largo). */
const RIBBON_BEND = 0.14;
const NODE_SIZE = 26;
const HUD = { x: 12, y: 30, w: 76, h: 22 } as const;
const CLOSE = { x: SCREEN.width - 34, y: 30, size: 22 } as const;
const BAR_BUTTON = { w: 106, h: 24 } as const;
/** Fichas que vuelan del contador al nodo al comprar. */
const BUY_CHIPS = 5;

/** Lo que ilumina el Crupier: la ruleta y los primeros nodos de cada rama. */
const TREE_SPOT = {
  x: VIP_CENTER.x - 180,
  y: VIP_CENTER.y - 138,
  w: 360,
  h: 276,
  shape: 'round',
} as const;

interface NodeView {
  id: string;
  suit: VipGroup;
  def?: VipDef;
  soon: boolean;
  at: Pt;
  /** Nivel del árbol (la raíz es 0): cuándo le llega su cinta. */
  tier: number;
  container: Phaser.GameObjects.Container;
  chip: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Image;
  lock: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.BitmapText;
  breathe: Phaser.Tweens.Tween | null;
  wasLocked: boolean;
  shown: boolean;
}

interface Ribbon {
  /** Nodo de donde sale (`null`: el medallón del palo en el aro, siempre encendido). */
  fromId: string | null;
  suit: VipGroup;
  points: Pt[];
  tier: number;
}

export class VipScene extends Scene {
  private session!: Session;
  private reduced = false;
  private closing = false;
  /** Las ramas ya se desplegaron: el Crupier puede explicarlas. */
  private unfolded = false;
  private nodes = new Map<string, NodeView>();
  private ribbons: Ribbon[] = [];
  private ribbonGfx!: Phaser.GameObjects.Graphics;
  /** Avance de las cintas: el nivel `n` está completo cuando `grow ≥ n + 1`. */
  private grow = { value: 0 };
  private dark!: Phaser.GameObjects.TileSprite;
  private bg!: Phaser.GameObjects.Image;
  private spin!: Phaser.GameObjects.Image;
  private rim!: Phaser.GameObjects.Image;
  private mom!: Phaser.GameObjects.Sprite;
  private accessory!: MomAccessoryView;
  private ui!: Phaser.GameObjects.Container;
  private chipsCounter!: RollingCounter;
  private exchangeText!: Phaser.GameObjects.BitmapText;
  private rebirthText!: Phaser.GameObjects.BitmapText;
  private popup!: VipPopup;
  private exchange!: ExchangePanel;
  private confirm!: RebirthConfirm;
  private particles!: Particles;
  private chipFlight!: CoinFlight;

  constructor() {
    super('Vip');
  }

  create(): void {
    this.session = getSession();
    this.reduced = effectsReduced();
    this.closing = false;
    this.unfolded = false;
    this.nodes = new Map();
    this.ribbons = [];
    this.grow = { value: 0 };
    const rng = createRng(randomSeed());
    const core = this.session.core;

    // Atrapa los clicks (no se juega atrás) y cierra la ventanita al tocar el tapete.
    this.add
      .zone(0, 0, SCREEN.width, SCREEN.height)
      .setOrigin(0, 0)
      .setDepth(DEPTH.blocker)
      .setInteractive()
      .on('pointerdown', () => this.popup.hide());
    registerSnapPoint('vip_blank', VIP_CENTER.x, 70);

    this.dark = this.add
      .tileSprite(0, 0, SCREEN.width, SCREEN.height, this.darkKey(0))
      .setOrigin(0, 0)
      .setDepth(DEPTH.dark);
    this.bg = this.add.image(0, 0, ditherKeys(BACKGROUNDS.vip.key)[0] ?? BACKGROUNDS.vip.key);
    this.bg.setOrigin(0, 0).setDepth(DEPTH.bg).setVisible(false);
    this.ribbonGfx = this.add.graphics().setDepth(DEPTH.ribbons);
    this.spin = this.add
      .image(VIP_CENTER.x, VIP_CENTER.y, BACKGROUNDS.vipSpin.key, '0')
      .setDepth(DEPTH.spin)
      .setVisible(false);
    this.rim = this.add
      .image(VIP_CENTER.x, VIP_CENTER.y, BACKGROUNDS.vipRim.key)
      .setDepth(DEPTH.rim)
      .setVisible(false);

    // Mamá se queda donde estaba, con su cojín y su accesorio.
    this.particles = new Particles(this, rng, DEPTH.particles);
    this.add
      .image(FRONT.cushion.x, FRONT.cushion.y, ATLAS.key, frameName('mom_cushion', 'default', 0))
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.mom);
    this.mom = this.add
      .sprite(FRONT.mom.x, FRONT.mom.y, ATLAS.key)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.mom)
      .play(animKey('mom', 'idle'));
    this.accessory = new MomAccessoryView(this, this.mom, this.particles);
    this.accessory.wear(core.state.momLevel + 1);

    this.chipFlight = new CoinFlight(this, rng, DEPTH.coins, animKey('lucky_chip', 'spin'));
    this.popup = new VipPopup(this, this.session, DEPTH.popup, (id) => this.buy(id));
    this.confirm = new RebirthConfirm(this, DEPTH.confirm, (pay) => this.startRebirth(pay));
    this.exchange = new ExchangePanel(this, this.session, DEPTH.exchange, (summary) =>
      this.askRebirth(summary.total),
    );

    this.buildTree();
    this.buildUi();
    this.listenToCore();
    provideTarget(this, 'tree', () => (this.unfolded && !this.closing ? TREE_SPOT : null));
    this.input.keyboard?.on('keydown-ESC', () => this.close());
    this.events.once(Scenes.Events.SHUTDOWN, () => {
      removeSnapPoints('vip_');
      removeSnapPoints('exchange_');
      removeSnapPoints('rebirth_confirm');
    });
    this.open();
  }

  override update(): void {
    this.accessory.update();
  }

  // ---- Abrir y cerrar -------------------------------------------------------------------------

  private step(): number {
    return this.reduced ? STEP_MS.reduced : STEP_MS.normal;
  }

  private darkKey(i: number): string {
    return ditherTile(this.textures, PALETTE.ink, DARK_LEVELS[i] ?? 16);
  }

  /** Oscurece, aparece el tapete, crece la ruleta y se despliegan las ramas. */
  private open(): void {
    const step = this.step();
    const bgKeys = ditherKeys(BACKGROUNDS.vip.key);
    sfx().play('chip_appear', { vary: false });
    DARK_LEVELS.forEach((_, i) =>
      this.time.delayedCall(i * step, () => this.dark.setTexture(this.darkKey(i))),
    );
    bgKeys.forEach((key, i) =>
      this.time.delayedCall((DARK_LEVELS.length + i) * step, () => {
        this.bg.setTexture(key).setVisible(true);
        if (i === 0) this.showRoulette();
        if (i === bgKeys.length - 1) {
          this.dark.setVisible(false);
          this.unfold();
        }
      }),
    );
  }

  private showRoulette(): void {
    for (const part of [this.spin, this.rim]) {
      part.setVisible(true);
      if (this.reduced) continue;
      part.setScale(0.7);
      this.tweens.add({ targets: part, scale: 1, duration: 360, ease: 'Back.easeOut' });
    }
    // La ruleta gira: un fotograma nuevo cada tanto (pixel art limpio, sin rotar el sprite).
    let frame = 0;
    this.time.addEvent({
      delay: 1000 / VIP_ROULETTE.fps,
      loop: true,
      callback: () => {
        frame = (frame + 1) % VIP_ROULETTE.frames;
        this.spin.setFrame(String(frame));
      },
    });
  }

  /** Las cintas crecen nivel por nivel y cada nodo aparece cuando le llega la suya. */
  private unfold(): void {
    const tiers = Math.max(...[...this.nodes.values()].map((n) => n.tier)) + 1;
    const per = this.reduced ? GROW_MS.reduced : GROW_MS.normal;
    this.ui.setVisible(true);
    if (!this.reduced) {
      this.ui.setY(-12);
      this.tweens.add({ targets: this.ui, y: 0, duration: 240, ease: 'Back.easeOut' });
    }
    this.tweens.add({
      targets: this.grow,
      value: tiers,
      duration: tiers * per,
      onUpdate: () => {
        this.drawRibbons();
        for (const node of this.nodes.values()) {
          if (!node.shown && this.grow.value >= node.tier + 1) this.popIn(node);
        }
      },
      onComplete: () => {
        this.grow.value = tiers;
        this.drawRibbons();
        for (const node of this.nodes.values()) if (!node.shown) this.popIn(node);
        this.unfolded = true;
        this.registerPoints();
      },
    });
  }

  private popIn(node: NodeView): void {
    node.shown = true;
    node.container.setVisible(true);
    this.paintNode(node);
    if (this.reduced) return;
    node.container.setScale(0);
    this.tweens.add({ targets: node.container, scale: 1, duration: 220, ease: 'Back.easeOut' });
    sfx().play('click_pop', { pitch: 1.2 + node.tier * 0.15, volume: 0.35, vary: false });
  }

  /** Cierra al revés: se pliega el árbol, se va el tapete y vuelve el casino. */
  private close(): void {
    if (this.closing) return;
    this.closing = true;
    this.popup.hide();
    this.exchange.hide();
    this.confirm.hide();
    removeSnapPoints('vip_');
    sfx().play('chip_appear', { pitch: 0.7, vary: false });
    const step = this.step();
    this.ui.setVisible(false);
    this.ribbonGfx.clear();
    for (const node of this.nodes.values()) node.container.setVisible(false);
    if (!this.reduced) {
      this.tweens.add({ targets: [this.spin, this.rim], scale: 0.7, duration: step * 2 });
    }
    const bgKeys = ditherKeys(BACKGROUNDS.vip.key).slice(0, -1).reverse();
    bgKeys.forEach((key, i) => this.time.delayedCall(i * step, () => this.bg.setTexture(key)));
    const after = bgKeys.length * step;
    this.time.delayedCall(after, () => {
      this.bg.setVisible(false);
      this.spin.setVisible(false);
      this.rim.setVisible(false);
      this.dark.setVisible(true);
    });
    for (let i = DARK_LEVELS.length - 1; i >= 0; i--) {
      const at = after + (DARK_LEVELS.length - 1 - i) * step;
      this.time.delayedCall(at, () => this.dark.setTexture(this.darkKey(i)));
    }
    this.time.delayedCall(after + DARK_LEVELS.length * step, () => this.scene.stop());
  }

  private askRebirth(chips: number): void {
    const { core } = this.session;
    const gift = !isLoungeOpen(core);
    const debt = core.quoteSettle();
    this.confirm.show(
      this.session.number(chips),
      core.state.eggs.length,
      gift,
      debt.gte(1) ? this.session.money(debt) : null,
    );
  }

  /** Confirmado desde el Canje: el oro del renacer tapa el árbol (se cierra al reemplazarse). */
  private startRebirth(payDebt: boolean): void {
    this.closing = true;
    this.popup.hide();
    this.scene.launch('Rebirth', { payDebt });
  }

  // ---- Árbol ----------------------------------------------------------------------------------

  private buildTree(): void {
    const tierOf = (id: string): number => {
      const parent = vipParent(id);
      return parent ? tierOf(parent) + 1 : 0;
    };
    const add = (id: string, suit: VipGroup, soon: boolean, parent?: string): void => {
      const at = vipNodePoint(id, suit);
      const tier = parent ? tierOf(parent) + 1 : 0;
      this.nodes.set(id, this.createNode(id, suit, soon, at, tier));
      // El cero verde está en el aro mismo: no le sale ninguna cinta.
      if (suit === 'zero') return;
      const from = parent ? vipNodePoint(parent, suit) : suitBadgePoint(suit);
      this.ribbons.push({
        fromId: parent ?? null,
        suit,
        points: ribbonPoints(from, at, this.ribbons.length % 2 === 0 ? 1 : -1),
        tier,
      });
    };
    for (const def of VIP_UPGRADES) add(def.id, def.suit, false, def.parent);
    for (const soon of VIP_COMING_SOON) add(soon.id, soon.suit, true, soon.parent);
  }

  private createNode(id: string, suit: VipGroup, soon: boolean, at: Pt, tier: number): NodeView {
    const ring = this.add.image(0, 0, ATLAS.key, frameName('vip_node_ring', 'owned', 0));
    const chip = this.add.image(0, 0, ATLAS.key, frameName('vip_node', suit, 0));
    const icon = this.add.image(0, 0, ATLAS.key, frameName(`vip_${id}`, 'default', 0));
    const lock = this.add.image(8, 8, ATLAS.key, frameName('vip_lock', 'default', 0));
    const label = pixelText(this, 0, 15, '', 'gold_3').setOrigin(0.5, 0);
    if (suit === 'zero') {
      // Debajo está la ruleta: el precio va arriba.
      label.setPosition(0, -27);
    } else if (at.y > LABEL_BELOW_MAX_Y) {
      // Muy abajo, el precio caería sobre el marco: va al costado de afuera (adentro pasa la cinta).
      const left = at.x < VIP_CENTER.x;
      label.setPosition(left ? -18 : 18, -5).setOrigin(left ? 1 : 0, 0);
    }
    const container = this.add
      .container(at.x, at.y, [ring, chip, icon, lock, label])
      .setDepth(DEPTH.nodes)
      .setVisible(false);
    container.setSize(NODE_SIZE, NODE_SIZE);
    container.setInteractive({
      hitArea: new Geom.Circle(NODE_SIZE / 2, NODE_SIZE / 2, NODE_SIZE / 2),
      hitAreaCallback: Geom.Circle.Contains,
      useHandCursor: true,
    });
    const def = getVip(id);
    const node: NodeView = {
      id,
      suit,
      ...(def ? { def } : {}),
      soon,
      at,
      tier,
      container,
      chip,
      icon,
      lock,
      ring,
      label,
      breathe: null,
      wasLocked: true,
      shown: false,
    };
    container.on('pointerover', () => {
      if (this.reduced) return;
      this.tweens.add({ targets: container, scale: 1.12, duration: 90, ease: 'Quad.easeOut' });
    });
    container.on('pointerout', () => {
      this.tweens.add({ targets: container, scale: 1, duration: 90, ease: 'Quad.easeOut' });
    });
    container.on('pointerdown', () => {
      sfx().play('click_pop', { pitch: 1.6, volume: 0.5, vary: false });
      if (this.popup.openId === id) this.popup.hide();
      else this.popup.show({ id, suit, x: at.x, y: at.y, soon });
    });
    return node;
  }

  /** Ficha, candado, aro y lo que dice abajo según el nivel y si se puede comprar. */
  private paintNode(node: NodeView): void {
    const core = this.session.core;
    const def = node.def;
    const quote = def ? core.quoteVip(def.id) : null;
    const level = def ? core.vipLevel(def.id) : 0;
    const locked = node.soon || !quote || quote.locked;
    node.chip.setFrame(frameName('vip_node', locked ? 'locked' : node.suit, 0));
    node.lock.setVisible(locked);
    node.ring.setVisible(level > 0);
    if (quote?.maxed) node.ring.setFrame(frameName('vip_node_ring', 'maxed', 0));
    else node.ring.setFrame(frameName('vip_node_ring', 'owned', 0));

    if (locked || !def || !quote) node.label.setText('');
    else if (quote.maxed) node.label.setText(t('vip.max')).setTint(paletteInt('gold_3'));
    else if (level > 0) {
      const text = Number.isFinite(def.maxLevel)
        ? `${level}/${def.maxLevel}`
        : this.session.number(level);
      node.label.setText(text).setTint(paletteInt('rare_special'));
    } else {
      node.label
        .setText(this.session.number(quote.cost))
        .setTint(paletteInt(quote.affordable ? 'gold_3' : 'grey_2'));
    }

    // Lo que se puede comprar ya "respira" para llamar la atención.
    const wants = !!quote?.affordable && !this.reduced;
    if (wants && !node.breathe) {
      node.breathe = this.tweens.add({
        targets: node.icon,
        scale: 1.12,
        duration: 520,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else if (!wants && node.breathe) {
      node.breathe.stop();
      node.breathe = null;
      node.icon.setScale(1);
    }

    // Recién desbloqueado: el candado salta y se va.
    if (node.shown && node.wasLocked && !locked) this.unlockFx(node);
    node.wasLocked = locked;
  }

  private unlockFx(node: NodeView): void {
    sfx().play('ability_ready', { volume: 0.6, vary: false });
    if (this.reduced) return;
    const ghost = this.add
      .image(node.at.x + 8, node.at.y + 8, ATLAS.key, frameName('vip_lock', 'default', 0))
      .setDepth(DEPTH.nodes + 0.5);
    this.tweens.add({
      targets: ghost,
      y: ghost.y - 14,
      scale: 1.5,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => ghost.destroy(),
    });
    this.particles.burst('sparkle', node.at.x, node.at.y, 6, {
      tint: paletteInt(SUIT_TEXT[node.suit]),
    });
  }

  /** Las ramas: neón de su palo si el nodo de origen ya está comprado (camino abierto); si no, una constelación. */
  private drawRibbons(): void {
    const g = this.ribbonGfx;
    g.clear();
    const core = this.session.core;
    for (const r of this.ribbons) {
      const p = Math.min(1, Math.max(0, this.grow.value - r.tier));
      if (p <= 0) continue;
      const count = Math.max(2, Math.ceil(p * r.points.length));
      const pts = r.points.slice(0, count);
      const lit = r.fromId === null || core.vipLevel(r.fromId) > 0;
      if (lit) {
        const [glow, tube, core2] = RIBBON_NEON[r.suit];
        strokePath(g, pts, 5, glow);
        strokePath(g, pts, 3, tube);
        strokePath(g, pts, 1, core2);
        continue;
      }
      strokePath(g, pts, 3, 'ink');
      strokePath(g, pts, 1, 'grey_2');
      pts.forEach((at, i) => {
        if (i % RIBBON_STARS !== RIBBON_STARS / 2) return;
        g.fillStyle(paletteInt('pastel_lilac')).fillRect(at.x - 1, at.y, 3, 1);
        g.fillRect(at.x, at.y - 1, 1, 3);
        g.fillStyle(paletteInt('white')).fillRect(at.x, at.y, 1, 1);
      });
    }
  }

  // ---- Comprar ----------------------------------------------------------------------------------

  private buy(id: string): boolean {
    const node = this.nodes.get(id);
    if (!node || !this.session.core.buyVip(id)) return false;
    this.session.save();
    sfx().play('buy', { vary: false });
    // Las fichas salen del contador hacia el nodo; Mamá salta de contenta.
    this.chipFlight.fly({ x: HUD.x + 11, y: HUD.y + 11 }, node.at, BUY_CHIPS, (_i, last) => {
      sfx().play('chip_drop', { pitch: 1.3, volume: 0.5, vary: true });
      if (!last) return;
      this.particles.burst('sparkle', node.at.x, node.at.y, 10, {
        tint: paletteInt(SUIT_TEXT[node.suit]),
      });
    });
    if (!this.reduced) {
      this.tweens.add({
        targets: node.chip,
        scale: 1.35,
        duration: 90,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => node.chip.setScale(1),
      });
      this.tweens.add({
        targets: this.mom,
        y: FRONT.mom.y - 6,
        duration: 110,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => this.mom.setY(FRONT.mom.y),
      });
    }
    return true;
  }

  // ---- Arriba y abajo -----------------------------------------------------------------------------

  private buildUi(): void {
    const core = this.session.core;
    const parts: Phaser.GameObjects.GameObject[] = [];

    // Título con los cuatro palos.
    const title = pixelText(this, VIP_CENTER.x, 30, t('vip.title'), 'gold_3', 2).setOrigin(0.5, 0);
    parts.push(title);
    const half = Math.ceil(title.width / 2) + 12;
    (['diamonds', 'spades'] as const).forEach((suit, i) =>
      parts.push(
        this.add.image(
          VIP_CENTER.x - half - (1 - i) * 15,
          41,
          ATLAS.key,
          frameName('vip_suit', suit, 0),
        ),
      ),
    );
    (['hearts', 'clubs'] as const).forEach((suit, i) =>
      parts.push(
        this.add.image(VIP_CENTER.x + half + i * 15, 41, ATLAS.key, frameName('vip_suit', suit, 0)),
      ),
    );

    // Tus fichas.
    const chipsText = pixelText(this, 22, 7, '', 'gold_3');
    parts.push(
      this.add.container(HUD.x, HUD.y, [
        panel(this, 0, 0, HUD.w, HUD.h),
        this.add.image(11, 11, ATLAS.key, frameName('lucky_chip', 'spin', 0)),
        chipsText,
      ]),
    );
    this.chipsCounter = new RollingCounter(
      this,
      chipsText,
      (v) => this.session.number(v.floor()),
      new Decimal(core.state.chips),
    );

    // Cerrar.
    const close = this.add.container(CLOSE.x, CLOSE.y, [
      panel(this, 0, 0, CLOSE.size, CLOSE.size),
      this.add.image(
        CLOSE.size / 2,
        CLOSE.size / 2,
        ATLAS.key,
        frameName('icon_close', 'default', 0),
      ),
    ]);
    this.clickable(close, CLOSE.size, CLOSE.size, () => this.close());
    parts.push(close);

    // Abajo: el Canje y RENACER.
    const gap = VIP_BAR.w - BAR_BUTTON.w * 2;
    const exchange = this.add.container(VIP_BAR.x, VIP_BAR.y, [
      panel(this, 0, 0, BAR_BUTTON.w, BAR_BUTTON.h),
    ]);
    this.exchangeText = pixelText(this, BAR_BUTTON.w / 2, 8, '', 'cream').setOrigin(0.5, 0);
    exchange.add(this.exchangeText);
    this.clickable(exchange, BAR_BUTTON.w, BAR_BUTTON.h, () => this.exchange.show());
    const rebirth = this.add.container(VIP_BAR.x + BAR_BUTTON.w + gap, VIP_BAR.y, [
      panel(this, 0, 0, BAR_BUTTON.w, BAR_BUTTON.h),
    ]);
    this.rebirthText = pixelText(this, BAR_BUTTON.w / 2, 8, '', 'gold_3').setOrigin(0.5, 0);
    rebirth.add(this.rebirthText);
    this.clickable(rebirth, BAR_BUTTON.w, BAR_BUTTON.h, () => this.pressRebirth());
    parts.push(exchange, rebirth);

    this.ui = this.add.container(0, 0, parts).setDepth(DEPTH.hud).setVisible(false);
    this.paintBar();
  }

  private clickable(
    c: Phaser.GameObjects.Container,
    w: number,
    h: number,
    onPress: () => void,
  ): void {
    c.setSize(w, h);
    c.setInteractive({
      hitArea: new Geom.Rectangle(w / 2, h / 2, w, h),
      hitAreaCallback: Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    makeButton(c, onPress);
  }

  private paintBar(): void {
    const s = this.session.core.chips();
    this.exchangeText.setText(t('vip.exchange', { n: this.session.number(s.total) }));
    if (s.canRebirth) this.rebirthText.setText(t('vip.rebirth')).setTint(paletteInt('gold_3'));
    else
      this.rebirthText
        .setText(t('vip.missing', { n: 150 - Math.min(150, s.total) }))
        .setTint(paletteInt('grey_2'));
  }

  private pressRebirth(): void {
    const s = this.session.core.chips();
    if (!s.canRebirth) {
      // Sin el mínimo: se abre el Canje, que muestra cuánto falta.
      this.exchange.show();
      return;
    }
    this.popup.hide();
    this.askRebirth(s.total);
  }

  private refreshAll(): void {
    for (const node of this.nodes.values()) if (node.shown) this.paintNode(node);
    this.drawRibbons();
    this.chipsCounter.setValue(new Decimal(this.session.core.state.chips));
    this.paintBar();
    this.popup.refresh();
    this.exchange.refresh();
  }

  private listenToCore(): void {
    const bus = this.session.core.events;
    listen(this, bus, 'vip:bought', () => this.refreshAll());
    listen(this, bus, 'cat:revealed', () => {
      this.paintBar();
      this.exchange.refresh();
    });
    // Renació (o se importó un guardado): el árbol ya quedó tapado; se cierra.
    listen(this, bus, 'state:replaced', () => this.scene.stop());
  }

  private registerPoints(): void {
    registerSnapPoint('vip_close', CLOSE.x + CLOSE.size / 2, CLOSE.y + CLOSE.size / 2);
    registerSnapPoint('vip_exchange', VIP_BAR.x + BAR_BUTTON.w / 2, VIP_BAR.y + BAR_BUTTON.h / 2);
    registerSnapPoint(
      'vip_rebirth',
      VIP_BAR.x + VIP_BAR.w - BAR_BUTTON.w / 2,
      VIP_BAR.y + BAR_BUTTON.h / 2,
    );
    for (const node of this.nodes.values())
      registerSnapPoint(`vip_node_${node.id}`, node.at.x, node.at.y);
  }
}

/** Un trazo por los puntos `pts`. */
function strokePath(
  g: Phaser.GameObjects.Graphics,
  pts: readonly Pt[],
  width: number,
  color: PaletteName,
): void {
  const [first, ...rest] = pts;
  if (!first) return;
  g.lineStyle(width, paletteInt(color));
  g.beginPath();
  g.moveTo(first.x, first.y);
  for (const p of rest) g.lineTo(p.x, p.y);
  g.strokePath();
}

/** Una cinta curva de `a` a `b` (curva de Bézier), en puntos enteros. */
function ribbonPoints(a: Pt, b: Pt, bend: number): Pt[] {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const cx = mx - dy * RIBBON_BEND * bend;
  const cy = my + dx * RIBBON_BEND * bend;
  const pts: Pt[] = [];
  for (let i = 0; i <= RIBBON_POINTS; i++) {
    const u = i / RIBBON_POINTS;
    const v = 1 - u;
    pts.push({
      x: Math.round(v * v * a.x + 2 * v * u * cx + u * u * b.x),
      y: Math.round(v * v * a.y + 2 * v * u * cy + u * u * b.y),
    });
  }
  return pts;
}
