/**
 * Fuente bitmap: empaqueta las letras del DSL en una imagen (tinta blanca) y escribe el XML en
 * formato BMFont (AngelCode), que es el que lee `this.load.bitmapFont` de Phaser. Lógica pura.
 */
import { INK, type FontDef } from '../../art/fonts/dsl.ts';
import { packShelves } from './atlas.ts';
import { createImage, type RgbaImage } from './image.ts';

export interface FontBuild {
  image: RgbaImage;
  xml: string;
  glyphCount: number;
}

export function buildFont(def: FontDef, imageFile: string, maxWidth = 256): FontBuild {
  // Orden por código de carácter: mismo arte → mismo PNG.
  const chars = Object.keys(def.glyphs).sort((a, b) => cp(a) - cp(b));
  const sizes = chars.map((ch) => {
    const rows = def.glyphs[ch] ?? [];
    return { w: rows[0]?.length ?? 0, h: rows.length };
  });
  const packed = packShelves(sizes, maxWidth, 1);
  const image = createImage(packed.width, packed.height);

  const charLines: string[] = [];
  chars.forEach((ch, i) => {
    const rows = def.glyphs[ch] ?? [];
    const pos = packed.positions[i] ?? { x: 0, y: 0 };
    const w = sizes[i]?.w ?? 0;
    rows.forEach((row, y) => {
      [...row].forEach((px, x) => {
        if (px !== INK) return;
        const o = ((pos.y + y) * image.width + pos.x + x) * 4;
        image.data[o] = image.data[o + 1] = image.data[o + 2] = image.data[o + 3] = 255;
      });
    });
    charLines.push(charLine(cp(ch), pos.x, pos.y, w, def.cellHeight, w + def.letterSpacing));
  });
  // Espacio: sin dibujo, solo avance.
  charLines.unshift(charLine(32, 0, 0, 0, 0, def.spaceWidth));

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- Generado por tools/build-sprites.ts desde art/fonts/. No editar a mano. -->',
    '<font>',
    `  <info face="${def.id}" size="${def.cellHeight}" bold="0" italic="0" charset="" unicode="1" stretchH="100" smooth="0" aa="0" padding="0,0,0,0" spacing="1,1"/>`,
    `  <common lineHeight="${def.lineHeight}" base="${def.baseline}" scaleW="${image.width}" scaleH="${image.height}" pages="1" packed="0"/>`,
    '  <pages>',
    `    <page id="0" file="${imageFile}"/>`,
    '  </pages>',
    `  <chars count="${charLines.length}">`,
    ...charLines.map((l) => `    ${l}`),
    '  </chars>',
    '</font>',
    '',
  ].join('\n');

  return { image, xml, glyphCount: chars.length };
}

function charLine(id: number, x: number, y: number, w: number, h: number, adv: number): string {
  return `<char id="${id}" x="${x}" y="${y}" width="${w}" height="${h}" xoffset="0" yoffset="0" xadvance="${adv}" page="0" chnl="15"/>`;
}

function cp(ch: string): number {
  return ch.codePointAt(0) ?? 0;
}
