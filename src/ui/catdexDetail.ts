/**
 * Ficha de un gato en el Catdex: el gato en grande (con su variante, si ya la viste), nombre,
 * rareza, descripción y cuántas copias tienes; abajo, los sellos de las variantes para verlo en
 * dorado u holo. Sin descubrir: su silueta con "?" y solo la rareza como pista.
 * El gato secreto del final tiene una ficha más corta: ni rareza, ni copias, ni variantes.
 * Tapa la grilla (atrapa los clicks) y se cierra con ✕.
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey, frameName, silhouetteName } from '../../art/assetKeys';
import { paletteInt, type PaletteName } from '../../art/palette';
import { catdexCard, secretCats, type StampVariant } from '../core/catdex';
import { getCat } from '../data/cats';
import type { SecretCat } from '../data/cats/secret';
import { getRarity } from '../data/rarities';
import type { VariantId } from '../data/variants';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { makeButton } from './button';
import { panel, pixelText } from './pixel';

const CHIP_W = 62;
const LAYOUT = { sprite: 54, name: 106, rarity: 118, desc: 132, owned: 168, chips: 192 } as const;

type Point = { x: number; y: number };

export class CatdexDetail {
  readonly container: Phaser.GameObjects.Container;
  private variant: VariantId = 'normal';
  private readonly pointsMap = new Map<string, Point>();

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly catId: string,
    private readonly area: { x: number; y: number; w: number; h: number },
    private readonly onClose: () => void,
  ) {
    this.container = scene.add.container(area.x, area.y);
    this.build();
  }

  /** Puntos de `npm run snap`, relativos al panel del cajón. */
  points(): ReadonlyMap<string, Point> {
    return this.pointsMap;
  }

  refresh(): void {
    this.container.removeAll(true);
    this.build();
  }

  destroy(): void {
    this.container.destroy();
  }

  private point(name: string, x: number, y: number): void {
    this.pointsMap.set(name, { x: this.area.x + x, y: this.area.y + y });
  }

  private build(): void {
    const s = this.scene;
    const { w, h } = this.area;
    this.pointsMap.clear();

    const background = panel(s, -4, -4, w + 8, h + 8);
    background.setInteractive();
    this.container.add(background);
    const close = s.add.image(w - 8, 8, ATLAS.key, frameName('icon_close', 'default', 0));
    makeButton(close, this.onClose);
    this.container.add(close);
    this.point('detail_close', w - 8, 8);

    const { state } = this.session.core;
    const secret = secretCats(state).find((c) => c.id === this.catId);
    if (secret) return this.buildSecret(secret);
    const cat = getCat(this.catId);
    if (!cat) return;
    const card = catdexCard(state, cat);
    const rarity = getRarity(cat.rarity);
    const cx = Math.round(w / 2);
    const icon = `${cat.sprite ?? 'cat_unknown'}_icon`;
    if (!card.discovered) {
      this.container.add([
        s.add
          .image(cx, LAYOUT.sprite, ATLAS.key, silhouetteName(icon))
          .setScale(3)
          .setTint(paletteInt('night_3')),
        pixelText(s, cx, LAYOUT.sprite - 12, '?', rarity.color, 2).setOrigin(0.5, 0),
        pixelText(s, cx, LAYOUT.name, t('catdex.unknownName'), 'cream').setOrigin(0.5, 0),
        pixelText(s, cx, LAYOUT.rarity, t(`rarity.${cat.rarity}`), rarity.color).setOrigin(0.5, 0),
        pixelText(s, cx, LAYOUT.desc, t('catdex.undiscovered'), 'grey_2')
          .setMaxWidth(w - 16)
          .setCenterAlign()
          .setOrigin(0.5, 0),
      ]);
      return;
    }

    const anim = this.variant === 'normal' ? 'idle' : this.variant;
    this.container.add([
      s.add
        .sprite(cx, LAYOUT.sprite, ATLAS.key)
        .setScale(2)
        .play(animKey(cat.sprite ?? 'cat_unknown', anim)),
      pixelText(s, cx, LAYOUT.name, tKey(cat.nameKey), 'cream').setOrigin(0.5, 0),
      pixelText(s, cx, LAYOUT.rarity, t(`rarity.${cat.rarity}`), rarity.color).setOrigin(0.5, 0),
      pixelText(s, cx, LAYOUT.desc, tKey(cat.descKey), 'grey_2')
        .setMaxWidth(w - 16)
        .setCenterAlign()
        .setOrigin(0.5, 0),
      pixelText(s, cx, LAYOUT.owned, t('catdex.owned', { n: card.owned }), 'cream').setOrigin(
        0.5,
        0,
      ),
    ]);

    // Selector de variante: normal siempre; dorado y holo solo si ya los viste (si no, el sello
    // aparece apagado).
    const variants: VariantId[] = ['normal', 'golden', 'holo'];
    const left = cx - Math.round((CHIP_W * variants.length) / 2);
    variants.forEach((v, i) => {
      const seen = v === 'normal' || card.seen[v as StampVariant];
      const x = left + i * CHIP_W;
      const chip = s.add.container(x, LAYOUT.chips);
      let labelX = 0;
      if (v !== 'normal') {
        const stamp = s.add
          .image(
            0,
            -2,
            ATLAS.key,
            seen ? frameName(`stamp_${v}`, 'default', 0) : silhouetteName(`stamp_${v}`),
          )
          .setOrigin(0, 0);
        if (!seen) stamp.setTint(paletteInt('night_3'));
        chip.add(stamp);
        labelX = 14;
      }
      const color: PaletteName = !seen ? 'grey_1' : v === this.variant ? 'gold_3' : 'cream';
      const label = pixelText(s, labelX, 0, t(`catdex.${v}`), color);
      chip.add(label);
      if (v === this.variant) {
        chip.add(
          s.add
            .rectangle(labelX, 10, Math.ceil(label.width), 1, paletteInt('gold_3'))
            .setOrigin(0, 0),
        );
      }
      this.container.add(chip);
      if (!seen) return;
      const hitW = labelX + Math.ceil(label.width);
      const hit = s.add.zone(x, LAYOUT.chips - 3, hitW, 14).setOrigin(0, 0);
      this.container.add(hit);
      makeButton(hit, () => {
        if (this.variant === v) return;
        this.variant = v;
        // Después del click: reconstruir dentro del propio evento destruiría el botón apretado.
        this.scene.time.delayedCall(0, () => {
          if (this.container.active) this.refresh();
        });
      });
      this.point(`variant_${v}`, x + Math.round(hitW / 2), LAYOUT.chips + 4);
    });
  }

  private buildSecret(cat: SecretCat): void {
    const s = this.scene;
    const { w } = this.area;
    const cx = Math.round(w / 2);
    const text = (y: number, label: string, color: PaletteName) =>
      pixelText(s, cx, y, label, color)
        .setMaxWidth(w - 16)
        .setCenterAlign()
        .setOrigin(0.5, 0);
    this.container.add([
      s.add.sprite(cx, LAYOUT.sprite, ATLAS.key).setScale(2).play(animKey(cat.sprite, 'idle')),
      text(LAYOUT.name, tKey(cat.nameKey), 'cream'),
      text(LAYOUT.rarity, t('catdex.secret'), 'gold_4'),
      text(LAYOUT.desc, tKey(cat.descKey), 'grey_2'),
      text(LAYOUT.owned, t('catdex.secretNote'), 'grey_1'),
    ]);
  }
}
