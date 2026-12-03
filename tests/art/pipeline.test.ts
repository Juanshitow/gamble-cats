import { describe, expect, it } from 'vitest';
import { defineSprite } from '../../art/sprites/dsl';
import { buildAtlas, packShelves, spriteSourceFromDef } from '../../tools/lib/atlas';
import { buildFont } from '../../tools/lib/font';
import { createImage, paletteErrors, paletteRgb, renderRows } from '../../tools/lib/image';
import gcSmall from '../../art/fonts/gc_small';

describe('packShelves', () => {
  const sizes = [
    { w: 10, h: 5 },
    { w: 30, h: 20 },
    { w: 8, h: 8 },
    { w: 25, h: 20 },
    { w: 12, h: 3 },
  ];
  const packed = packShelves(sizes, 64, 2);

  it('no superpone rectángulos y respeta el relleno entre ellos', () => {
    const rects = sizes.map((s, i) => ({ ...s, ...packed.positions[i]! }));
    for (const a of rects) {
      expect(a.x).toBeGreaterThanOrEqual(2);
      expect(a.y).toBeGreaterThanOrEqual(2);
      expect(a.x + a.w).toBeLessThanOrEqual(packed.width);
      expect(a.y + a.h).toBeLessThanOrEqual(packed.height);
      for (const b of rects) {
        if (a === b) continue;
        const apart =
          a.x + a.w + 2 <= b.x ||
          b.x + b.w + 2 <= a.x ||
          a.y + a.h + 2 <= b.y ||
          b.y + b.h + 2 <= a.y;
        expect(apart).toBe(true);
      }
    }
  });

  it('es determinista', () => {
    expect(packShelves(sizes, 64, 2)).toEqual(packed);
  });

  it('falla si un frame no cabe a lo ancho', () => {
    expect(() => packShelves([{ w: 70, h: 1 }], 64, 2)).toThrow();
  });
});

describe('renderRows y paletteErrors', () => {
  it('convierte caracteres a los colores exactos de la paleta', () => {
    const legend = defineSprite({
      id: 'x',
      group: 'x',
      size: [2, 1],
      animations: { a: { fps: 1, loop: false, frames: [['k.']] } },
    }).legend;
    const img = renderRows(['k.'], legend);
    expect([...img.data.slice(0, 4)]).toEqual([...paletteRgb('ink'), 255]);
    expect(img.data[7]).toBe(0);
  });

  it('detecta colores fuera de paleta y semitransparencias', () => {
    const img = createImage(3, 1);
    img.data.set([...paletteRgb('gold_3'), 255], 0);
    img.data.set([1, 2, 3, 255], 4);
    img.data.set([...paletteRgb('gold_3'), 128], 8);
    const errors = paletteErrors(img, 'test.png');
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain('#010203 no está en la paleta');
    expect(errors[1]).toContain('semitransparente');
  });
});

describe('buildAtlas', () => {
  const frame = ['.k', 'kc'];
  const other = ['kk', 'kk'];
  const sprite = defineSprite({
    id: 'blinky',
    group: 'test',
    size: [2, 2],
    silhouette: true,
    animations: {
      idle: { fps: 4, loop: true, frames: [frame, { rows: other, ms: 120 }, frame] },
      once: { fps: 10, loop: false, frames: [other] },
    },
  });
  const built = buildAtlas([spriteSourceFromDef(sprite)], {
    textureKey: 'sprites',
    imageFile: 'atlas.png',
    maxWidth: 64,
    padding: 1,
  });

  it('guarda una sola vez los frames idénticos', () => {
    expect(built.stats).toEqual({ frames: 5, unique: 3 });
    expect(built.atlas.frames['blinky/idle/0']?.frame).toEqual(
      built.atlas.frames['blinky/idle/2']?.frame,
    );
    expect(built.atlas.frames['blinky/idle/1']?.frame).toEqual(
      built.atlas.frames['blinky/once/0']?.frame,
    );
  });

  it('genera animaciones de Phaser con bucle, fps y duración por frame', () => {
    const idle = built.anims.anims.find((a) => a.key === 'blinky/idle');
    expect(idle).toMatchObject({ type: 'frame', frameRate: 4, repeat: -1 });
    expect(idle?.frames[1]).toEqual({ key: 'sprites', frame: 'blinky/idle/1', duration: 120 });
    expect(idle?.frames[0]).toEqual({ key: 'sprites', frame: 'blinky/idle/0' });
    expect(built.anims.anims.find((a) => a.key === 'blinky/once')?.repeat).toBe(0);
  });

  it('genera la silueta blanca del primer frame', () => {
    const r = built.atlas.frames['blinky/silhouette']?.frame;
    expect(r).toBeDefined();
    const px = (x: number, y: number) => {
      const i = ((r!.y + y) * built.image.width + r!.x + x) * 4;
      return [...built.image.data.slice(i, i + 4)];
    };
    expect(px(0, 0)).toEqual([0, 0, 0, 0]);
    expect(px(1, 0)).toEqual([255, 255, 255, 255]);
  });

  it('rechaza ids repetidos', () => {
    const src = spriteSourceFromDef(sprite);
    expect(() =>
      buildAtlas([src, src], { textureKey: 's', imageFile: 'a.png', maxWidth: 64, padding: 1 }),
    ).toThrow('blinky');
  });
});

describe('buildFont (gc_small)', () => {
  const built = buildFont(gcSmall, 'gc_small.png');

  it('escribe un <char> por letra más el espacio', () => {
    const count = Object.keys(gcSmall.glyphs).length;
    expect(built.glyphCount).toBe(count);
    expect(built.xml.match(/<char /g)).toHaveLength(count + 1);
    expect(built.xml).toContain(`<char id="32" `);
    expect(built.xml).toContain(`<char id="${'ñ'.codePointAt(0)}" `);
    expect(built.xml).toContain(`lineHeight="${gcSmall.lineHeight}"`);
  });

  it('la imagen solo tiene tinta blanca o transparencia', () => {
    for (let i = 0; i < built.image.data.length; i += 4) {
      const a = built.image.data[i + 3];
      expect(a === 0 || a === 255).toBe(true);
      if (a === 255) expect(built.image.data[i]).toBe(255);
    }
  });
});
