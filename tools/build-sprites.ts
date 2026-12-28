/**
 * `npm run art` — convierte el arte de `art/` en archivos que el juego carga.
 *
 * 1. Valida todos los sprites del DSL (tamaños, caracteres, colores de la paleta) y los PNG de
 *    `art/png/` (solo colores de la paleta, sin semitransparencias). Si hay errores, no escribe nada.
 * 2. Genera en `public/assets/generated/`:
 *    - atlas.png + atlas.json  (todos los sprites + siluetas del Catdex + variantes dorada y
 *                               holográfica de cada gato, generadas desde su `idle`)
 *    - anims.json              (animaciones listas para Phaser)
 *    - bg_*.png                (fondos)
 *    - fonts/*.png + *.xml     (fuentes bitmap)
 *    - manifest.json           (índice para tools/gallery.html)
 * Avisa (sin fallar) de píxeles sueltos, que casi siempre son un error de dibujo.
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ANIMS, ATLAS, FONT_SMALL, MANIFEST } from '../art/assetKeys.ts';
import { validateFont } from '../art/fonts/dsl.ts';
import { ALL_BACKGROUNDS, ALL_FONTS, ALL_SPRITES } from '../art/index.ts';
import { CAT_SPRITES } from '../art/sprites/cats/index.ts';
import { PixelCanvas } from '../art/sprites/canvas.ts';
import { findOrphans, frameRows, validateSprite } from '../art/sprites/dsl.ts';
import { buildAtlas, spriteSourceFromDef, type SpriteSource } from './lib/atlas.ts';
import { buildFont } from './lib/font.ts';
import { cropImage, paletteErrors, renderCanvas } from './lib/image.ts';
import { decodePng, encodePng } from './lib/png.ts';
import { withVariants } from './lib/variants.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public', 'assets', 'generated');
const HAND_DRAWN = path.join(ROOT, 'art', 'png');
/** Con las variantes de los gatos, 2048 de ancho deja el atlas en ~2048×1320 (cabe en cualquier GPU). */
const ATLAS_MAX_WIDTH = 2048;
const ATLAS_PADDING = 2;

interface PngSidecar {
  group?: string;
  frameWidth?: number;
  frameHeight?: number;
  silhouette?: boolean;
  animations?: Record<string, { fps: number; loop: boolean; frames: number[]; ms?: number[] }>;
}

async function loadHandDrawn(errors: string[]): Promise<SpriteSource[]> {
  if (!existsSync(HAND_DRAWN)) return [];
  const files = (await readdir(HAND_DRAWN)).filter((f) => f.endsWith('.png')).sort();
  const sources: SpriteSource[] = [];
  for (const file of files) {
    const id = file.slice(0, -4);
    const at = `art/png/${file}`;
    const img = decodePng(await readFile(path.join(HAND_DRAWN, file)));
    errors.push(...paletteErrors(img, at));

    const sidecarPath = path.join(HAND_DRAWN, `${id}.json`);
    const meta: PngSidecar = existsSync(sidecarPath)
      ? (JSON.parse(await readFile(sidecarPath, 'utf8')) as PngSidecar)
      : {};
    const fw = meta.frameWidth ?? img.width;
    const fh = meta.frameHeight ?? img.height;
    if (img.width % fw !== 0 || img.height % fh !== 0) {
      errors.push(`${at}: ${img.width}×${img.height} no se divide en frames de ${fw}×${fh}`);
      continue;
    }
    const cols = img.width / fw;
    const total = cols * (img.height / fh);
    const frameAt = (i: number) =>
      cropImage(img, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh);
    const anims = meta.animations ?? { default: { fps: 1, loop: false, frames: [0] } };

    sources.push({
      id,
      group: meta.group ?? 'dibujados a mano',
      width: fw,
      height: fh,
      silhouette: meta.silhouette ?? false,
      animations: Object.entries(anims).map(([name, a]) => ({
        name,
        fps: a.fps,
        loop: a.loop,
        frames: a.frames.map((index, k) => {
          if (index < 0 || index >= total)
            errors.push(`${at} › ${name}: no existe el frame ${index}`);
          const ms = a.ms?.[k];
          return ms === undefined ? { image: frameAt(index) } : { image: frameAt(index), ms };
        }),
      })),
    });
  }
  return sources;
}

async function main(): Promise<void> {
  const errors: string[] = [];
  const warnings: string[] = [];

  // --- Validación -------------------------------------------------------------------------
  for (const def of ALL_SPRITES) {
    const spriteErrors = validateSprite(def);
    errors.push(...spriteErrors);
    if (spriteErrors.length > 0 || def.allowOrphans) continue;
    for (const [name, anim] of Object.entries(def.animations)) {
      anim.frames.forEach((frame, i) => {
        for (const o of findOrphans(frameRows(frame), def.legend)) {
          warnings.push(`${def.id} › ${name} › frame ${i}: píxel suelto en (${o.x},${o.y})`);
        }
      });
    }
  }
  for (const font of ALL_FONTS) errors.push(...validateFont(font));
  const handDrawn = await loadHandDrawn(errors);

  const backgrounds = ALL_BACKGROUNDS.map((bg) => {
    const canvas = new PixelCanvas(bg.size[0], bg.size[1]);
    try {
      bg.draw(canvas);
    } catch (err) {
      errors.push(`${bg.id}: ${(err as Error).message}`);
    }
    return { def: bg, image: renderCanvas(canvas, bg.scale) };
  });

  if (errors.length > 0) {
    console.error(`✗ ${errors.length} error(es) en el arte (no se generó nada):`);
    for (const e of errors.slice(0, 60)) console.error(`  ✗ ${e}`);
    if (errors.length > 60) console.error(`  … y ${errors.length - 60} más`);
    process.exit(1);
  }

  // --- Generación ---------------------------------------------------------------------------
  const catIds = new Set(CAT_SPRITES.map((def) => def.id));
  const sources = ALL_SPRITES.map(spriteSourceFromDef).map((s) =>
    catIds.has(s.id) ? withVariants(s) : s,
  );
  const atlas = buildAtlas([...sources, ...handDrawn], {
    textureKey: ATLAS.key,
    imageFile: ATLAS.image,
    maxWidth: ATLAS_MAX_WIDTH,
    padding: ATLAS_PADDING,
  });

  await mkdir(OUT, { recursive: true });
  await removeStale();
  await writeFile(path.join(OUT, ATLAS.image), encodePng(atlas.image));
  await writeJson(ATLAS.data, atlas.atlas);
  await writeJson(ANIMS.data, atlas.anims);

  for (const bg of backgrounds) {
    await writeFile(path.join(OUT, `${bg.def.id}.png`), encodePng(bg.image));
  }

  const fonts = [];
  await mkdir(path.join(OUT, 'fonts'), { recursive: true });
  for (const font of ALL_FONTS) {
    const image = `fonts/${font.id}.png`;
    const data = `fonts/${font.id}.xml`;
    const built = buildFont(font, path.basename(image));
    await writeFile(path.join(OUT, image), encodePng(built.image));
    await writeFile(path.join(OUT, data), built.xml);
    fonts.push({ id: font.id, image, data, size: font.cellHeight, lineHeight: font.lineHeight });
    console.log(`  ✓ fuente ${font.id}: ${built.glyphCount} letras`);
  }
  if (!fonts.some((f) => f.id === FONT_SMALL.key)) {
    console.error(`✗ Falta la fuente "${FONT_SMALL.key}" que usa el juego`);
    process.exit(1);
  }

  await writeJson(MANIFEST, {
    note: 'Generado por tools/build-sprites.ts. No editar a mano.',
    atlas: ATLAS,
    sprites: atlas.sprites,
    backgrounds: backgrounds.map((bg) => ({
      id: bg.def.id,
      image: `${bg.def.id}.png`,
      size: bg.def.size,
    })),
    fonts,
  });

  const { w, h } = atlas.atlas.meta.size;
  console.log(
    `  ✓ ${atlas.sprites.length} sprites, ${atlas.stats.frames} frames (${atlas.stats.unique} únicos) → atlas ${w}×${h}`,
  );
  console.log(`  ✓ ${backgrounds.length} fondo(s), ${atlas.anims.anims.length} animaciones`);
  if (warnings.length > 0) {
    console.warn(`⚠ ${warnings.length} aviso(s):`);
    for (const wmsg of warnings.slice(0, 30)) console.warn(`  ⚠ ${wmsg}`);
    if (warnings.length > 30) console.warn(`  … y ${warnings.length - 30} más`);
  }
  console.log(`Listo → ${path.relative(ROOT, OUT)}`);
}

/** Borra lo que generó una corrida anterior (sin tocar otras carpetas, como sfx/). */
async function removeStale(): Promise<void> {
  await rm(path.join(OUT, 'fonts'), { recursive: true, force: true });
  for (const file of await readdir(OUT)) {
    if (file.startsWith('bg_') && file.endsWith('.png')) await rm(path.join(OUT, file));
  }
}

async function writeJson(file: string, data: unknown): Promise<void> {
  await writeFile(path.join(OUT, file), `${JSON.stringify(data, null, 2)}\n`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
