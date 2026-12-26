/**
 * La Sala VIP (docs/GDD.md §8): el salón con las cinco mesas del casino. Se dibuja dentro de UIScene,
 * encima del escenario y del HUD y debajo de las ventanas de las mesas; el juego sigue corriendo
 * atrás (la Patita clickea y los huevos se acumulan), pero la Ficha Dorada y el Crupier esperan.
 *
 * - Se entra y se sale con un telón: se cierra, cambia el decorado y se abre.
 * - Mesa lista: foco prendido, bombitas corriendo y su gato atendiendo. Click = jugar.
 * - Mesa esperando: luces apagadas, el gato descansa y un reloj cuenta lo que falta.
 * - Mesa que no es tuya: tapada con una tela, con candado y su precio en fichas (o "Próximamente").
 *   Al comprarla, la tela vuela la próxima vez que estés en la sala.
 */
import type { Scene } from 'phaser';
import { ATLAS, BACKGROUNDS, animKey, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import {
  CROUPIER,
  DOOR_SIGN,
  LOUNGE_LAMP_Y,
  LOUNGE_TITLE,
  SCRATCH_STATION,
  DICE_STATION,
  BLACKJACK_STATION,
  ROULETTE_STATION,
  SLOTS_STATION,
  STATION_COVERS,
  STATION_SPOTS,
  signDrop,
  type StationLayout,
} from '../../art/backgrounds/loungeLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { formatClock } from '../core/format';
import { isStationOwned, stationStatus, type StationStatus } from '../core/minigames/stations';
import type { Rng } from '../core/rng';
import { LOUNGE_STATIONS, TABLES, type StationId, type TableId } from '../data/minigames';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { effectsReduced } from '../fx/effects';
import type { Particles } from '../fx/particles';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { makeButton } from '../ui/button';
import { curvedText, panel, pixelText } from '../ui/pixel';

/** El dibujo de cada mesa que ya está en el juego. */
const LAYOUTS: Readonly<Record<TableId, StationLayout>> = {
  scratch: SCRATCH_STATION,
  slots: SLOTS_STATION,
  dice: DICE_STATION,
  roulette: ROULETTE_STATION,
  blackjack: BLACKJACK_STATION,
};

/** Capas, sumadas a la profundidad de la sala (las mesas de adelante tapan a las de atrás). */
const LAYER = { bg: 0, beam: 2, cat: 4, table: 6, cover: 14, label: 18, curtain: 40 } as const;
const BACK = { x: SCREEN.width - 44, y: 15, w: 80, h: 22 } as const;
const CURTAIN_MS = { close: 340, hold: 110, open: 460 } as const;
/** La tela de una mesa recién comprada vuela un rato después de que se abre el telón. */
const UNVEIL = { delayMs: 350, riseMs: 620 } as const;
/** El vendedor se agacha detrás del mostrador mientras la mesa espera. */
const DUCK = { px: 40, ms: 260 } as const;
const HOP = { px: 7, ms: 110 } as const;
const WOBBLE = { px: 2, ms: 50, times: 5 } as const;
/** Cada cuánto brilla algo en una mesa lista. */
const SPARKLE_MS = 520;

export interface LoungeDeps {
  scene: Scene;
  session: Session;
  depth: number;
  particles: Particles;
  rng: Rng;
  /** Se entra (al cerrarse el telón) y se sale de la sala. */
  onToggle(open: boolean): void;
  onPlay(table: TableId): void;
  /** Click en una mesa que se compra con fichas: al Árbol Cósmico. */
  onShop(): void;
  /** La mesa que te acaban de regalar: todavía tapada, su tela vuela la primera vez que entras. */
  newTable: TableId | null;
  /** Hay una ventana encima (una mesa, la Rueda, una tarjeta): la sala no responde. */
  covered(): boolean;
}

interface Station {
  id: TableId;
  layout: StationLayout;
  back: Phaser.GameObjects.Sprite | null;
  front: Phaser.GameObjects.Sprite;
  cat: Phaser.GameObjects.Sprite | null;
  catY: number;
  beam: Phaser.GameObjects.Image;
  texts: Phaser.GameObjects.BitmapText[];
  clock: Phaser.GameObjects.Container;
  clockText: Phaser.GameObjects.BitmapText;
  free: Phaser.GameObjects.Container;
  ready: boolean | null;
}

interface Cover {
  box: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Container;
}

type Phase = 'out' | 'entering' | 'in' | 'leaving';

export class Lounge {
  private phase: Phase = 'out';
  private parts: Phaser.GameObjects.GameObject[] = [];
  private curtains: Phaser.GameObjects.GameObject[] = [];
  private stations = new Map<TableId, Station>();
  private covers = new Map<StationId, Cover>();
  private back: Phaser.GameObjects.Container | null = null;
  /** Mesas cuya tela ya voló (las que tenías al cargar la partida nunca la tuvieron). */
  private readonly unveiled = new Set<StationId>();
  private nextSparkle = 0;
  private enteredAt = 0;
  private readonly onEsc = (): void => {
    if (!this.deps.covered() && !this.deps.scene.scene.isActive('Vip')) this.leave();
  };

  constructor(private readonly deps: LoungeDeps) {
    for (const { id } of TABLES) {
      if (this.owned(id) && id !== deps.newTable) this.unveiled.add(id);
    }
    // Si la escena se reinició con la sala abierta, el escenario vuelve a como estaba.
    this.coverStage(false);
    removeSnapPoints('lounge_ui_');
  }

  /**
   * Adentro de la sala el escenario no se ve: sigue corriendo pero no se dibuja (la mitad de trabajo
   * para la placa de video), y la Ficha Dorada y el Crupier esperan a que salgas.
   */
  private coverStage(covered: boolean): void {
    this.deps.session.core.holdVisits(covered);
    this.deps.scene.scene.setVisible(!covered, 'Casino');
  }

  get isOpen(): boolean {
    return this.phase !== 'out';
  }

  // ---- Entrar y salir ------------------------------------------------------------------------------

  enter(): void {
    if (this.phase !== 'out') return;
    this.phase = 'entering';
    this.deps.onToggle(true);
    this.swap(
      () => {
        this.build();
        this.coverStage(true);
      },
      () => {
        this.phase = 'in';
        this.enteredAt = this.deps.scene.time.now;
        this.registerPoints();
        this.deps.scene.input.keyboard?.on('keydown-ESC', this.onEsc);
      },
    );
  }

  leave(): void {
    if (this.phase !== 'in') return;
    this.phase = 'leaving';
    const { scene } = this.deps;
    scene.input.keyboard?.off('keydown-ESC', this.onEsc);
    removeSnapPoints('lounge_ui_');
    this.swap(
      () => {
        this.clear();
        this.coverStage(false);
      },
      () => {
        this.phase = 'out';
        this.deps.onToggle(false);
      },
    );
  }

  /** El telón: se cierra, cambia lo de atrás (`change`) y se abre. Con "Reducir efectos", de un corte. */
  private swap(change: () => void, done: () => void): void {
    const s = this.deps.scene;
    if (effectsReduced()) {
      change();
      done();
      return;
    }
    const depth = this.deps.depth + LAYER.curtain;
    // Mientras se mueve el telón, los clicks no llegan a nada.
    const block = s.add
      .zone(0, 0, SCREEN.width, SCREEN.height)
      .setOrigin(0, 0)
      .setDepth(depth)
      .setInteractive();
    const half = SCREEN.width / 2;
    const left = s.add.image(0, 0, BACKGROUNDS.loungeCurtain.key).setOrigin(1, 0).setDepth(depth);
    const right = s.add
      .image(SCREEN.width, 0, BACKGROUNDS.loungeCurtain.key)
      .setOrigin(0, 0)
      .setFlipX(true)
      .setDepth(depth);
    this.curtains = [block, left, right];
    const move = (
      closed: boolean,
      duration: number,
      delay: number,
      ease: string,
      then: () => void,
    ): void => {
      sfx().play('curtain', { pitch: closed ? 0.9 : 1.1, vary: false });
      s.tweens.add({
        targets: left,
        x: closed ? half : 0,
        duration,
        delay,
        ease,
        onUpdate: () => right.setX(SCREEN.width - left.x),
        onComplete: then,
      });
    };

    move(true, CURTAIN_MS.close, 0, 'Cubic.easeIn', () => {
      right.setX(half);
      change();
      move(false, CURTAIN_MS.open, CURTAIN_MS.hold, 'Cubic.easeInOut', () => {
        for (const obj of this.curtains) obj.destroy();
        this.curtains = [];
        done();
      });
    });
  }

  private clear(): void {
    const { tweens } = this.deps.scene;
    for (const obj of this.parts) {
      tweens.killTweensOf(obj);
      obj.destroy();
    }
    this.parts = [];
    this.stations.clear();
    this.covers.clear();
    this.back = null;
  }

  private own<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.parts.push(obj);
    return obj;
  }

  // ---- Decorado ------------------------------------------------------------------------------------

  private build(): void {
    const s = this.deps.scene;
    const { depth } = this.deps;
    this.own(
      s.add
        .image(0, 0, BACKGROUNDS.lounge.key)
        .setOrigin(0, 0)
        .setDepth(depth + LAYER.bg)
        .setInteractive(),
    );
    this.own(
      s.add
        .sprite(LOUNGE_TITLE.x, LOUNGE_TITLE.top, ATLAS.key)
        .setOrigin(0, 0)
        .setDepth(depth + LAYER.label)
        .play(animKey('lounge_title', 'on')),
    );
    this.own(
      curvedText(
        s,
        LOUNGE_TITLE.x + LOUNGE_TITLE.w / 2,
        LOUNGE_TITLE.top + LOUNGE_TITLE.y + DOOR_SIGN.textY,
        t('lounge.title'),
        'gold_4',
        2,
        signDrop,
      ).setDepth(depth + LAYER.label + 1),
    );
    this.buildCroupier();
    for (const id of LOUNGE_STATIONS) {
      const status = stationStatus(this.deps.session.core, id);
      if (isStationOwned(status)) this.addStation(id as TableId);
      if (!this.unveiled.has(id)) this.addCover(id, status);
    }
    this.buildBack();
    this.update();
  }

  /** El Crupier atiende el centro, con su propio foco. Tocarlo lo hace saltar. */
  private buildCroupier(): void {
    const s = this.deps.scene;
    const { depth, particles } = this.deps;
    this.own(this.beam(CROUPIER.x));
    const cat = this.own(
      s.add
        .sprite(CROUPIER.x, CROUPIER.y, ATLAS.key)
        .setOrigin(0.5, 1)
        .setDepth(depth + LAYER.cat)
        .play(animKey('cat_crupier', 'idle'))
        .setInteractive({ useHandCursor: true }),
    );
    cat.on('pointerdown', () => {
      if (this.deps.covered()) return;
      this.hop(cat, CROUPIER.y);
      sfx().play('click_pop', { pitch: 1.5 });
      particles.burst('heart', CROUPIER.x, CROUPIER.y - 44, 3);
    });
  }

  private beam(x: number): Phaser.GameObjects.Image {
    return this.deps.scene.add
      .image(x, LOUNGE_LAMP_Y, ATLAS.key, frameName('lounge_beam', 'default', 0))
      .setOrigin(0.5, 0)
      .setDepth(this.deps.depth + LAYER.beam);
  }

  private buildBack(): void {
    const s = this.deps.scene;
    const { x, y, w, h } = BACK;
    const text = pixelText(s, 0, 0, `< ${t('lounge.back')}`, 'gold_3').setOrigin(0.5, 0.5);
    const box = s.add
      .container(x, y, [panel(s, -w / 2, -h / 2, w, h), text])
      .setSize(w, h)
      .setDepth(this.deps.depth + LAYER.label + 2);
    makeButton(box, () => {
      if (!this.deps.covered()) this.leave();
    });
    this.back = this.own(box);
  }

  // ---- Mesas ---------------------------------------------------------------------------------------

  private addStation(id: TableId): void {
    const s = this.deps.scene;
    const { depth } = this.deps;
    const layout = LAYOUTS[id];
    const spot = STATION_SPOTS[id];
    const x = spot.x - layout.w / 2;
    const y = spot.y - layout.h;
    const beam = this.own(this.beam(spot.x));
    let back: Phaser.GameObjects.Sprite | null = null;
    let cat: Phaser.GameObjects.Sprite | null = null;
    const catY = layout.cat ? y + layout.cat.y : 0;
    if (layout.cat?.inside) {
      back = this.own(
        s.add
          .sprite(x, y, ATLAS.key)
          .setOrigin(0, 0)
          .setDepth(depth + LAYER.cat),
      );
    }
    if (layout.cat) {
      cat = this.own(
        s.add
          .sprite(x + layout.cat.x, catY, ATLAS.key)
          .setOrigin(0.5, 1)
          .setDepth(depth + LAYER.cat + 1)
          .play(animKey(layout.cat.sprite, 'idle')),
      );
    }
    const front = this.own(
      s.add
        .sprite(x, y, ATLAS.key)
        .setOrigin(0, 0)
        .setDepth(depth + LAYER.table),
    );
    const write = (at: { x: number; y: number }, text: string): Phaser.GameObjects.BitmapText =>
      this.own(
        pixelText(s, x + at.x, y + at.y, text, 'gold_4')
          .setOrigin(0.5, 0.5)
          .setDepth(depth + LAYER.table + 1),
      );
    const texts = [
      write(layout.sign, tKey(`lounge.table.${id}`)),
      write(layout.play, t('lounge.play')),
    ];

    const clockText = pixelText(s, 4, 0, '', 'cream').setOrigin(0.5, 0.5);
    const clock = this.own(
      s.add
        .container(spot.x, y - 12, [
          panel(s, -29, -10, 58, 20),
          s.add.image(-18, 0, ATLAS.key, frameName('lounge_lamp', 'waiting', 0)),
          clockText,
        ])
        .setDepth(depth + LAYER.label),
    );
    const freeText = pixelText(s, 0, 0, t('casino.free'), 'gold_4').setOrigin(0.5, 0.5);
    const fw = Math.ceil(freeText.width) + 14;
    const free = this.own(
      s.add
        .container(spot.x, y - 12, [panel(s, -Math.round(fw / 2), -9, fw, 18), freeText])
        .setDepth(depth + LAYER.label)
        .setVisible(false),
    );
    s.tweens.add({
      targets: free,
      y: free.y - 4,
      duration: 320,
      yoyo: true,
      repeat: -1,
      ease: 'Quad.easeOut',
    });

    const station: Station = {
      id,
      layout,
      back,
      front,
      cat,
      catY,
      beam,
      texts,
      clock,
      clockText,
      free,
      ready: null,
    };
    this.stations.set(id, station);
    front.setInteractive({ useHandCursor: true });
    front.on('pointerover', () => {
      if (cat && station.ready && !this.deps.covered()) this.hop(cat, catY);
    });
    front.on('pointerdown', () => {
      if (this.phase !== 'in' || this.deps.covered()) return;
      sfx().play('click_pop', { pitch: 1.4, vary: false });
      this.deps.onPlay(id);
    });
  }

  /** Foco, luces y vendedor según si la mesa está lista; el reloj y el cartel "¡GRATIS!". */
  private paintStation(station: Station, status: StationStatus): void {
    const ready = status.kind === 'ready';
    station.clock.setVisible(status.kind === 'waiting');
    if (status.kind === 'waiting') station.clockText.setText(formatClock(status.waitMs));
    station.free.setVisible(status.kind === 'ready' && status.free);
    if (ready === station.ready) return;
    const first = station.ready === null;
    station.ready = ready;
    const anim = ready ? 'open' : 'closed';
    station.front.play(animKey(`station_${station.id}`, anim));
    station.back?.play(animKey(`station_${station.id}_back`, anim));
    station.beam.setVisible(ready);
    for (const text of station.texts) text.setTint(paletteInt(ready ? 'gold_4' : 'grey_1'));
    const { cat, catY } = station;
    if (!cat) return;
    const y = ready ? catY : catY + DUCK.px;
    this.deps.scene.tweens.killTweensOf(cat);
    if (first || effectsReduced()) {
      cat.setY(y).setVisible(ready);
      return;
    }
    cat.setVisible(true);
    this.deps.scene.tweens.add({
      targets: cat,
      y,
      duration: DUCK.ms,
      ease: ready ? 'Back.easeOut' : 'Quad.easeIn',
      onComplete: () => cat.setVisible(ready),
    });
  }

  private hop(cat: Phaser.GameObjects.Sprite, restY: number): void {
    const { tweens } = this.deps.scene;
    tweens.killTweensOf(cat);
    cat.setY(restY);
    tweens.chain({
      targets: cat,
      tweens: [
        { y: restY - HOP.px, duration: HOP.ms, ease: 'Quad.easeOut' },
        { y: restY, duration: HOP.ms * 2, ease: 'Bounce.easeOut' },
      ],
    });
  }

  // ---- Telas ---------------------------------------------------------------------------------------

  private addCover(id: StationId, status: StationStatus): void {
    const s = this.deps.scene;
    const { depth } = this.deps;
    const { h, lock } = STATION_COVERS[id];
    const spot = STATION_SPOTS[id];
    const cloth = s.add.image(0, 0, ATLAS.key, frameName(`cover_${id}`, 'default', 0));
    const padlock = s.add
      .image(0, -lock, ATLAS.key, frameName('vip_lock', 'default', 0))
      .setScale(2);
    const box = this.own(
      s.add
        .container(spot.x, spot.y, [cloth.setOrigin(0.5, 1), padlock])
        .setDepth(depth + LAYER.cover),
    );
    if (status.kind === 'locked') {
      // Se puede comprar: el precio en fichas, debajo del candado.
      const price = pixelText(s, 0, 0, this.deps.session.number(status.cost), 'gold_3');
      const chip = s.add.image(0, 0, ATLAS.key, frameName('lucky_chip', 'spin', 0));
      const total = chip.width + 3 + price.width;
      chip.setOrigin(0, 0.5).setPosition(-Math.round(total / 2), -lock + 19);
      price.setOrigin(0, 0.5).setPosition(chip.x + chip.width + 3, -lock + 19);
      box.add([chip, price]);
    }

    // Al pasar el mouse, el nombre de lo que hay abajo.
    const name = tKey(`lounge.table.${id}`);
    const soon = status.kind === 'soon';
    const title = pixelText(s, 0, soon ? -6 : 0, name, 'cream').setOrigin(0.5, 0.5);
    const lines = [title];
    if (soon) lines.push(pixelText(s, 0, 7, t('lounge.soon'), 'grey_2').setOrigin(0.5, 0.5));
    const lw = Math.ceil(Math.max(...lines.map((l) => l.width))) + 16;
    const lh = soon ? 32 : 20;
    const label = this.own(
      s.add
        .container(Math.min(spot.x, SCREEN.width - lw / 2 - 4), spot.y - h - lh / 2 - 2, [
          panel(s, -Math.round(lw / 2), -lh / 2, lw, lh),
          ...lines,
        ])
        .setDepth(depth + LAYER.label + 1)
        .setVisible(false),
    );
    this.covers.set(id, { box, label });
    cloth.setInteractive({ useHandCursor: true, pixelPerfect: false });
    cloth.on('pointerover', () => label.setVisible(!this.unveiled.has(id)));
    cloth.on('pointerout', () => label.setVisible(false));
    cloth.on('pointerdown', () => {
      if (this.phase !== 'in' || this.deps.covered() || this.unveiled.has(id)) return;
      this.wobble(box, spot.x);
      const now = stationStatus(this.deps.session.core, id);
      if (now.kind === 'locked') this.deps.onShop();
      else sfx().play('cant_afford', { vary: false, volume: 0.6 });
    });
  }

  private wobble(box: Phaser.GameObjects.Container, restX: number): void {
    if (effectsReduced()) return;
    const { tweens } = this.deps.scene;
    tweens.killTweensOf(box);
    box.setX(restX);
    tweens.add({
      targets: box,
      x: restX + WOBBLE.px,
      duration: WOBBLE.ms,
      yoyo: true,
      repeat: WOBBLE.times - 1,
      onComplete: () => box.setX(restX),
    });
  }

  /** ¡Es tuya! La tela vuela hacia el techo y la mesa aparece entre confeti. */
  private unveil(id: StationId, cover: Cover): void {
    const { scene, particles } = this.deps;
    this.unveiled.add(id);
    this.covers.delete(id);
    cover.label.setVisible(false);
    const spot = STATION_SPOTS[id];
    const celebrate = (): void => {
      sfx().play('achievement', { vary: false, volume: 0.8 });
      const tint = [paletteInt('gold_3'), paletteInt('rare_mythic'), paletteInt('rare_special')];
      particles.burst('confetti', spot.x, spot.y - STATION_COVERS[id].h * 0.7, 28, { tint });
      particles.burst('puff', spot.x, spot.y - 4, 6);
    };
    if (effectsReduced()) {
      cover.box.setVisible(false);
      celebrate();
      return;
    }
    sfx().play('curtain', { pitch: 1.3, vary: false });
    scene.tweens.killTweensOf(cover.box);
    scene.tweens.add({
      targets: cover.box,
      y: -10,
      scaleX: 0.7,
      duration: UNVEIL.riseMs,
      ease: 'Back.easeIn',
      onComplete: () => cover.box.setVisible(false),
    });
    scene.time.delayedCall(UNVEIL.riseMs * 0.55, celebrate);
  }

  // ---- Cada frame ------------------------------------------------------------------------------------

  update(): void {
    if (this.phase === 'out' || this.parts.length === 0) return;
    const { core } = this.deps.session;
    const { scene } = this.deps;
    for (const [id, station] of this.stations) this.paintStation(station, stationStatus(core, id));
    // Con una mesa abierta manda su ✕ (está en el mismo rincón).
    this.back?.setVisible(!this.deps.covered());
    if (this.phase !== 'in' || scene.scene.isActive('Vip')) return;

    // Mesas compradas: aparecen debajo de su tela y la tela vuela.
    if (scene.time.now - this.enteredAt >= UNVEIL.delayMs) {
      for (const [id, cover] of this.covers) {
        if (!this.owned(id)) continue;
        if (!this.stations.has(id as TableId)) this.addStation(id as TableId);
        this.unveil(id, cover);
      }
    }
    this.sparkle();
  }

  /** Un destello suelto en alguna mesa lista. */
  private sparkle(): void {
    const { scene, rng, particles } = this.deps;
    if (scene.time.now < this.nextSparkle || this.deps.covered() || effectsReduced()) return;
    this.nextSparkle = scene.time.now + SPARKLE_MS;
    const ready = [...this.stations.values()].filter((s) => s.ready);
    if (ready.length === 0) return;
    const { front, layout } = rng.pick(ready);
    particles.burst(
      'sparkle',
      front.x + rng.next() * layout.w,
      front.y + rng.next() * layout.h * 0.75,
      1,
      { tint: paletteInt('gold_4') },
    );
  }

  private owned(id: StationId): boolean {
    return isStationOwned(stationStatus(this.deps.session.core, id));
  }

  private registerPoints(): void {
    registerSnapPoint('lounge_ui_back', BACK.x, BACK.y);
    for (const id of LOUNGE_STATIONS) {
      registerSnapPoint(`lounge_ui_${id}`, STATION_SPOTS[id].x, STATION_SPOTS[id].y - 30);
    }
  }
}
