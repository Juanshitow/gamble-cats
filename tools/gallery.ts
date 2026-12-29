/**
 * Galería de arte (tools/gallery.html). Lee lo que genera `npm run art` y lo muestra:
 * la música y los efectos de sonido (con botón para escucharlos), cada sprite animado a 1×/4×/8×, su tira de
 * frames, siluetas, fondos y fuentes.
 * `npm run snap` la abre y la captura (espera a `window.__galleryReady`).
 */
import { musicFile, SFX_MANIFEST, SFX_PACK } from '../art/assetKeys.ts';
import { PALETTE } from '../art/palette.ts';
import { unpackSounds } from '../src/audio/sfxPack.ts';
import { MUSIC, MUSIC_IDS } from '../src/data/music.ts';

const BASE = '/assets/generated/';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Manifest {
  atlas: { image: string; data: string };
  sprites: {
    id: string;
    group: string;
    size: [number, number];
    animations: {
      name: string;
      fps: number;
      loop: boolean;
      frames: { name: string; ms: number }[];
    }[];
    silhouette: string | null;
  }[];
  backgrounds: { id: string; image: string; size: [number, number] }[];
  fonts: { id: string; image: string; data: string; size: number; lineHeight: number }[];
}

interface SfxEntry {
  id: string;
  description: string;
  ms: number;
}

interface AtlasJson {
  frames: Record<string, { frame: Rect }>;
}

declare global {
  interface Window {
    __galleryReady?: boolean;
  }
}

/** Un preview animado: se redibuja solo cuando le toca cambiar de frame. */
interface Player {
  ctx: CanvasRenderingContext2D;
  frames: { rect: Rect; ms: number }[];
  scale: number;
  index: number;
  elapsed: number;
}

const players: Player[] = [];

/**
 * Solo se animan los previews que están en la pantalla (o por entrar): con más de 700, redibujarlos
 * todos en cada fotograma hacía lenta la página y sus capturas.
 */
const onScreen = new Set<Element>();
const watcher = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) onScreen.add(e.target);
      else onScreen.delete(e.target);
    }
  },
  { rootMargin: '200px' },
);

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  parent: HTMLElement,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  parent.appendChild(node);
  return node;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
}

async function fetchJson<T>(file: string): Promise<T> {
  const res = await fetch(BASE + file, { cache: 'no-store' });
  if (!res.ok) throw new Error(`No se pudo cargar ${file} (${res.status}). ¿Corriste npm run art?`);
  return (await res.json()) as T;
}

function makeCanvas(w: number, h: number, scale: number, parent: HTMLElement, caption: string) {
  const fig = el('figure', parent);
  const canvas = el('canvas', fig);
  canvas.width = w * scale;
  canvas.height = h * scale;
  el('figcaption', fig, caption);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function drawFrame(ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, r: Rect, scale: number) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(atlas, r.x, r.y, r.w, r.h, 0, 0, r.w * scale, r.h * scale);
}

/** Copia de una imagen blanca teñida de un color (como hace setTint en Phaser). */
function tinted(img: HTMLImageElement, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function renderSprites(
  manifest: Manifest,
  atlasJson: AtlasJson,
  atlas: HTMLImageElement,
  root: HTMLElement,
) {
  const rectOf = (name: string): Rect => {
    const f = atlasJson.frames[name];
    if (!f) throw new Error(`El atlas no tiene el frame ${name}`);
    return f.frame;
  };
  const groups = [...new Set(manifest.sprites.map((s) => s.group))];
  for (const group of groups) {
    el('h2', root, group);
    const cards = el('div', root);
    cards.className = 'cards';
    for (const sprite of manifest.sprites.filter((s) => s.group === group)) {
      const [w, h] = sprite.size;
      const card = el('div', cards);
      card.className = 'card';
      const title = el('h3', card, sprite.id + ' ');
      el('small', title, `${w}×${h}`);

      for (const anim of sprite.animations) {
        const box = el('div', card);
        box.className = 'anim';
        const loop = anim.loop ? 'en bucle' : 'una vez';
        el(
          'div',
          box,
          `${anim.name} · ${anim.frames.length} frames · ${anim.fps} fps · ${loop}`,
        ).className = 'anim-name';
        const row = el('div', box);
        row.className = 'row';
        const frames = anim.frames.map((f) => ({ rect: rectOf(f.name), ms: f.ms }));
        const scales = [1, 4, ...(w * 8 <= 520 ? [8] : [])];
        for (const scale of scales) {
          const { ctx } = makeCanvas(w, h, scale, row, `${scale}×`);
          const player: Player = { ctx, frames, scale, index: 0, elapsed: 0 };
          players.push(player);
          watcher.observe(ctx.canvas);
          const first = frames[0];
          if (first) drawFrame(ctx, atlas, first.rect, scale);
        }
        // Tira de frames estática (la que se ve en las capturas).
        const strip = el('div', box);
        strip.className = 'row';
        frames.forEach((f, i) => {
          const { ctx } = makeCanvas(w, h, 4, strip, `#${i} · ${f.ms} ms`);
          drawFrame(ctx, atlas, f.rect, 4);
        });
      }

      if (sprite.silhouette) {
        const box = el('div', card);
        box.className = 'anim';
        el('div', box, 'silueta (Catdex)').className = 'anim-name';
        const row = el('div', box);
        row.className = 'row';
        const r = rectOf(sprite.silhouette);
        const tint = tinted(atlas, PALETTE.night_3);
        for (const scale of [1, 4]) {
          const { ctx } = makeCanvas(w, h, scale, row, `${scale}×`);
          ctx.drawImage(tint, r.x, r.y, r.w, r.h, 0, 0, r.w * scale, r.h * scale);
        }
      }
    }
  }
}

async function renderBackgrounds(manifest: Manifest, root: HTMLElement) {
  if (manifest.backgrounds.length === 0) return;
  el('h2', root, 'fondos');
  for (const bg of manifest.backgrounds) {
    const img = await loadImage(BASE + bg.image);
    const card = el('div', root);
    card.className = 'card';
    el('h3', card, `${bg.id} `).appendChild(document.createElement('small')).textContent =
      `${bg.size[0]}×${bg.size[1]}`;
    const row = el('div', card);
    row.className = 'row';
    const { ctx } = makeCanvas(bg.size[0], bg.size[1], 2, row, '2×');
    ctx.drawImage(img, 0, 0, img.width * 2, img.height * 2);
  }
}

interface Glyph {
  x: number;
  y: number;
  w: number;
  h: number;
  adv: number;
}

async function renderFonts(manifest: Manifest, root: HTMLElement) {
  el('h2', root, 'fuentes');
  for (const font of manifest.fonts) {
    const [img, xmlText] = await Promise.all([
      loadImage(BASE + font.image),
      fetch(BASE + font.data, { cache: 'no-store' }).then((r) => r.text()),
    ]);
    const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
    const glyphs = new Map<number, Glyph>();
    for (const node of Array.from(xml.getElementsByTagName('char'))) {
      const n = (attr: string) => Number(node.getAttribute(attr));
      glyphs.set(n('id'), {
        x: n('x'),
        y: n('y'),
        w: n('width'),
        h: n('height'),
        adv: n('xadvance'),
      });
    }

    const card = el('div', root);
    card.className = 'card';
    el('h3', card, `${font.id} `).appendChild(document.createElement('small')).textContent =
      `${glyphs.size} letras · alto ${font.size} · interlineado ${font.lineHeight}`;

    const lines = [
      '¡Ñandú pidió más jugo! ¿Qué? — 1.234.567',
      'ÁÉÍÓÚÜÑ áéíóúüñ ¡¿ $1.234,56 +77 ×10 50%',
      'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789',
      'abcdefghijklmnopqrstuvwxyz .,:;!?()[]{}<>',
      'Michi Pan · Crupier · Rey del Póker · LEGENDARIO',
    ];
    const measure = (text: string) => {
      let w = 0;
      for (const ch of text) w += glyphs.get(ch.codePointAt(0) ?? 0)?.adv ?? 0;
      return w;
    };
    const width = Math.max(...lines.map(measure)) + 8;
    const height = lines.length * font.lineHeight + 8;

    const colors: [string, string, boolean][] = [
      ['cream', PALETTE.cream, false],
      ['gold_3', PALETTE.gold_3, false],
      ['ink', PALETTE.ink, true],
    ];
    for (const scale of [1, 2, 3]) {
      const row = el('div', card);
      row.className = 'row';
      for (const [name, color, light] of colors) {
        if (scale === 3 && name !== 'cream') continue;
        const { canvas, ctx } = makeCanvas(width, height, scale, row, `${scale}× · ${name}`);
        if (light) canvas.className = 'light';
        const tint = tinted(img, color);
        lines.forEach((line, li) => {
          let x = 4;
          for (const ch of line) {
            const gl = glyphs.get(ch.codePointAt(0) ?? 0);
            if (!gl) {
              // Letra que falta: un cuadro rosa para que salte a la vista.
              ctx.fillStyle = PALETTE.rare_mythic;
              ctx.fillRect(x * scale, (4 + li * font.lineHeight) * scale, 4 * scale, 8 * scale);
              x += 5;
              continue;
            }
            if (gl.w > 0) {
              ctx.drawImage(
                tint,
                gl.x,
                gl.y,
                gl.w,
                gl.h,
                x * scale,
                (4 + li * font.lineHeight) * scale,
                gl.w * scale,
                gl.h * scale,
              );
            }
            x += gl.adv;
          }
        });
      }
    }
  }
}

function tick(dt: number, atlas: HTMLImageElement) {
  for (const p of players) {
    if (p.frames.length < 2 || !onScreen.has(p.ctx.canvas)) continue;
    p.elapsed += dt;
    let changed = false;
    while (p.elapsed >= (p.frames[p.index]?.ms ?? 100)) {
      p.elapsed -= p.frames[p.index]?.ms ?? 100;
      p.index = (p.index + 1) % p.frames.length;
      changed = true;
    }
    const frame = p.frames[p.index];
    if (changed && frame) drawFrame(p.ctx, atlas, frame.rect, p.scale);
  }
}

/** Lee las muestras de un .wav PCM de 16 bits mono (lo que escribe `npm run sfx`). */
function wavSamples(buf: ArrayBuffer): Int16Array {
  return new Int16Array(buf.slice(44));
}

/** Forma de onda: el pico de cada columna, en dorado sobre fondo oscuro. */
function drawWave(samples: Int16Array, parent: HTMLElement): void {
  const w = 260;
  const h = 44;
  const canvas = el('canvas', parent);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = PALETTE.night_2;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.gold_3;
  const per = Math.max(1, Math.ceil(samples.length / w));
  for (let x = 0; x < w; x++) {
    let peak = 0;
    for (let i = x * per; i < Math.min(samples.length, (x + 1) * per); i++) {
      peak = Math.max(peak, Math.abs(samples[i] ?? 0));
    }
    const bar = Math.max(1, Math.round((peak / 32768) * (h - 4)));
    ctx.fillRect(x, Math.round((h - bar) / 2), 1, bar);
  }
}

function renderMusic(root: HTMLElement): void {
  el('h2', root, 'música');
  el('p', root, 'Generada con npm run music (tools/music/).').className = 'hint';
  const cards = el('div', root);
  cards.className = 'cards';
  for (const id of MUSIC_IDS) {
    const card = el('div', cards);
    card.className = 'card';
    el('small', el('h3', card, `${id} `), `${MUSIC[id].bpm} pulsos por minuto`);
    const player = el('audio', card) as HTMLAudioElement;
    player.controls = true;
    player.preload = 'none';
    player.src = BASE + musicFile(id);
  }
}

async function renderSounds(root: HTMLElement) {
  let list: SfxEntry[];
  try {
    list = await fetchJson<SfxEntry[]>(SFX_MANIFEST);
  } catch {
    return; // todavía no se corrió `npm run sfx`
  }
  el('h2', root, 'sonidos');
  el(
    'p',
    root,
    'Generados con npm run sfx (tools/sfx-presets.ts). Click en ▶ para escuchar, comprimido como en el ' +
      'juego; «original» es sin comprimir, para comparar. En el juego cada sonido repetido varía un poco de tono.',
  ).className = 'hint';
  const cards = el('div', root);
  cards.className = 'cards';
  const pack = await fetch(BASE + SFX_PACK, { cache: 'no-store' });
  const packed = unpackSounds(await pack.arrayBuffer());
  for (const sfx of list) {
    const card = el('div', cards);
    card.className = 'card';
    const title = el('h3', card, `${sfx.id} `);
    el('small', title, `${sfx.ms} ms`);
    const file = `${BASE}sfx/${sfx.id}.wav`;
    const res = await fetch(file, { cache: 'no-store' });
    drawWave(wavSamples(await res.arrayBuffer()), card);
    const row = el('div', card);
    row.className = 'row';
    const inGame = new Blob([packed.get(sfx.id) ?? ''], { type: 'audio/ogg' });
    for (const [label, src] of [
      ['▶', URL.createObjectURL(inGame)],
      ['original', file],
    ] as const) {
      const play = el('button', row, label);
      play.addEventListener('click', () => void new Audio(src).play());
    }
    el('span', row, sfx.description).className = 'hint';
  }
}

async function main() {
  const root = document.getElementById('gallery');
  if (!root) return;
  try {
    const manifest = await fetchJson<Manifest>('manifest.json');
    const [atlasJson, atlas] = await Promise.all([
      fetchJson<AtlasJson>(manifest.atlas.data),
      loadImage(BASE + manifest.atlas.image),
    ]);
    renderMusic(root);
    await renderSounds(root);
    renderSprites(manifest, atlasJson, atlas, root);
    await renderBackgrounds(manifest, root);
    await renderFonts(manifest, root);

    let last = performance.now();
    const loop = (now: number) => {
      tick(now - last, atlas);
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    window.__galleryReady = true;
  } catch (err) {
    el('p', root, String(err)).style.color = PALETTE.rare_mythic;
    console.error(err);
  }
}

void main();
