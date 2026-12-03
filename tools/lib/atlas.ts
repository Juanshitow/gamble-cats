/**
 * Construcción del atlas de texturas: un atlas es UNA imagen con todos los sprites pegados,
 * más un JSON que dice en qué rectángulo está cada frame. La GPU dibuja mucho más rápido así
 * que con una imagen por sprite. Lógica pura (sin disco).
 */
import { animKey, frameName, silhouetteName } from '../../art/assetKeys.ts';
import { frameMs, frameRows, type SpriteDef } from '../../art/sprites/dsl.ts';
import {
  blit,
  createImage,
  imageKey,
  renderRows,
  sameImage,
  silhouette,
  type RgbaImage,
} from './image.ts';

export interface SourceFrame {
  image: RgbaImage;
  ms?: number;
}

export interface SourceAnim {
  name: string;
  fps: number;
  loop: boolean;
  frames: SourceFrame[];
}

/** Sprite listo para empaquetar, venga del DSL de texto o de un PNG dibujado a mano. */
export interface SpriteSource {
  id: string;
  group: string;
  width: number;
  height: number;
  animations: SourceAnim[];
  silhouette: boolean;
}

export function spriteSourceFromDef(def: SpriteDef): SpriteSource {
  return {
    id: def.id,
    group: def.group,
    width: def.size[0],
    height: def.size[1],
    silhouette: def.silhouette ?? false,
    animations: Object.entries(def.animations).map(([name, anim]) => ({
      name,
      fps: anim.fps,
      loop: anim.loop,
      frames: anim.frames.map((f) => {
        const ms = frameMs(f);
        return ms === undefined
          ? { image: renderRows(frameRows(f), def.legend) }
          : { image: renderRows(frameRows(f), def.legend), ms };
      }),
    })),
  };
}

// ---------------------------------------------------------------------------------------------
// Empaquetado en estantes
// ---------------------------------------------------------------------------------------------

export interface PackResult {
  width: number;
  height: number;
  /** Posición de cada rectángulo, en el mismo orden de entrada. */
  positions: { x: number; y: number }[];
}

/**
 * Empaquetado por "estantes": ordena por alto y llena filas de izquierda a derecha.
 * Simple y determinista (mismo arte → mismo atlas byte a byte). `padding` deja píxeles
 * transparentes entre frames para que nunca se "cuele" el borde del vecino.
 */
export function packShelves(
  sizes: readonly { w: number; h: number }[],
  maxWidth: number,
  padding: number,
): PackResult {
  const order = sizes
    .map((s, i) => ({ ...s, i }))
    .sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);

  const positions: { x: number; y: number }[] = sizes.map(() => ({ x: 0, y: 0 }));
  let x = padding;
  let y = padding;
  let shelfH = 0;
  let usedW = 0;

  for (const item of order) {
    if (item.w + padding * 2 > maxWidth) {
      throw new Error(`Un frame de ${item.w}px no cabe en un atlas de ${maxWidth}px de ancho`);
    }
    if (x + item.w + padding > maxWidth) {
      x = padding;
      y += shelfH + padding;
      shelfH = 0;
    }
    positions[item.i] = { x, y };
    x += item.w + padding;
    shelfH = Math.max(shelfH, item.h);
    usedW = Math.max(usedW, x);
  }

  return { width: roundUp(usedW, 4), height: roundUp(y + shelfH + padding, 4), positions };
}

function roundUp(n: number, step: number): number {
  return Math.ceil(n / step) * step;
}

// ---------------------------------------------------------------------------------------------
// Atlas + animaciones + manifiesto
// ---------------------------------------------------------------------------------------------

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Formato "JSON Hash" de TexturePacker, que Phaser entiende con `this.load.atlas`. */
export interface PhaserAtlasJson {
  frames: Record<
    string,
    {
      frame: Rect;
      rotated: false;
      trimmed: false;
      spriteSourceSize: Rect;
      sourceSize: { w: number; h: number };
    }
  >;
  meta: {
    app: string;
    image: string;
    format: 'RGBA8888';
    size: { w: number; h: number };
    scale: '1';
  };
}

/** Formato de `this.anims.fromJSON` / `this.load.animation`. */
export interface PhaserAnimsJson {
  anims: {
    key: string;
    type: 'frame';
    frames: { key: string; frame: string; duration?: number }[];
    frameRate: number;
    repeat: number;
  }[];
}

export interface ManifestSprite {
  id: string;
  group: string;
  size: [number, number];
  animations: {
    name: string;
    key: string;
    fps: number;
    loop: boolean;
    frames: { name: string; ms: number }[];
  }[];
  silhouette: string | null;
}

export interface AtlasBuild {
  image: RgbaImage;
  atlas: PhaserAtlasJson;
  anims: PhaserAnimsJson;
  sprites: ManifestSprite[];
  stats: { frames: number; unique: number };
}

export interface AtlasOptions {
  textureKey: string;
  imageFile: string;
  maxWidth: number;
  padding: number;
}

export function buildAtlas(sources: readonly SpriteSource[], opts: AtlasOptions): AtlasBuild {
  const seenIds = new Set<string>();
  for (const s of sources) {
    if (seenIds.has(s.id)) throw new Error(`Hay dos sprites con el id "${s.id}"`);
    seenIds.add(s.id);
  }

  // 1. Frames únicos (dos frames idénticos ocupan un solo lugar en el atlas).
  const unique: { image: RgbaImage; names: string[] }[] = [];
  const byKey = new Map<string, number[]>();
  let frameCount = 0;

  const addFrame = (name: string, image: RgbaImage): void => {
    frameCount++;
    const key = imageKey(image);
    const candidates = byKey.get(key) ?? [];
    const match = candidates.find((i) => {
      const u = unique[i];
      return u !== undefined && sameImage(u.image, image);
    });
    if (match !== undefined) {
      unique[match]?.names.push(name);
      return;
    }
    unique.push({ image, names: [name] });
    byKey.set(key, [...candidates, unique.length - 1]);
  };

  for (const s of sources) {
    for (const anim of s.animations) {
      anim.frames.forEach((f, i) => addFrame(frameName(s.id, anim.name, i), f.image));
    }
    const first = s.animations[0]?.frames[0];
    if (s.silhouette && first) addFrame(silhouetteName(s.id), silhouette(first.image));
  }

  // 2. Empaquetar y pegar.
  const packed = packShelves(
    unique.map((u) => ({ w: u.image.width, h: u.image.height })),
    opts.maxWidth,
    opts.padding,
  );
  const image = createImage(packed.width, packed.height);
  const frames: PhaserAtlasJson['frames'] = {};
  unique.forEach((u, i) => {
    const pos = packed.positions[i] ?? { x: 0, y: 0 };
    blit(image, u.image, pos.x, pos.y);
    const w = u.image.width;
    const h = u.image.height;
    for (const name of u.names) {
      frames[name] = {
        frame: { x: pos.x, y: pos.y, w, h },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w, h },
        sourceSize: { w, h },
      };
    }
  });

  // 3. Animaciones de Phaser y manifiesto para la galería.
  const anims: PhaserAnimsJson = { anims: [] };
  const sprites: ManifestSprite[] = [];
  for (const s of sources) {
    const entry: ManifestSprite = {
      id: s.id,
      group: s.group,
      size: [s.width, s.height],
      animations: [],
      silhouette: s.silhouette ? silhouetteName(s.id) : null,
    };
    for (const anim of s.animations) {
      const baseMs = Math.round(1000 / anim.fps);
      const names = anim.frames.map((_, i) => frameName(s.id, anim.name, i));
      anims.anims.push({
        key: animKey(s.id, anim.name),
        type: 'frame',
        frames: anim.frames.map((f, i) => {
          const frame = { key: opts.textureKey, frame: names[i] ?? '' };
          return f.ms === undefined ? frame : { ...frame, duration: f.ms };
        }),
        frameRate: anim.fps,
        repeat: anim.loop ? -1 : 0,
      });
      entry.animations.push({
        name: anim.name,
        key: animKey(s.id, anim.name),
        fps: anim.fps,
        loop: anim.loop,
        frames: anim.frames.map((f, i) => ({ name: names[i] ?? '', ms: f.ms ?? baseMs })),
      });
    }
    sprites.push(entry);
  }

  return {
    image,
    atlas: {
      frames,
      meta: {
        app: 'gamble-cats tools/build-sprites.ts',
        image: opts.imageFile,
        format: 'RGBA8888',
        size: { w: packed.width, h: packed.height },
        scale: '1',
      },
    },
    anims,
    sprites,
    stats: { frames: frameCount, unique: unique.length },
  };
}
