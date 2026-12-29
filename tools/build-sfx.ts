/**
 * `npm run sfx` — genera los efectos de sonido de `tools/sfx-presets.ts` con jsfxr.
 *
 * Escribe en `public/assets/generated/` tres cosas: `sfx/pack.bin` (todos juntos y comprimidos en Opus: lo que baja el
 * juego), cada `sfx/<id>.wav` (16 bits, mono: el respaldo para el navegador que no entienda Opus) y `sfx/manifest.json`
 * (para la galería). La salida es **reproducible**: jsfxr usa Math.random para el ruido, así que mientras
 * genera se reemplaza por un PRNG con semilla fija por sonido. Regenerar no cambia los archivos
 * (Git no ve cambios falsos) salvo que cambie una receta.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { sfxr } from 'jsfxr';
import { SFX_IDS, SFX_MANIFEST, SFX_PACK, sfxFile } from '../art/assetKeys.ts';
import { packSounds } from '../src/audio/sfxPack.ts';
import { createRng } from '../src/core/rng.ts';
import { openEncoder } from './lib/opus.ts';
import { encodeWav, finish, mixLayers, seedFromText, type RenderedLayer } from './lib/sfx.ts';
import { BASE_PARAMS, SAMPLE_RATE, SFX_PRESETS } from './sfx-presets.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public', 'assets', 'generated');
const SFX_DIR = path.join(OUT, 'sfx');
/** Caída al final de cada sonido (5 ms), para que no termine con un clic. */
const FADE_SAMPLES = Math.round(SAMPLE_RATE * 0.005);
/** Un efecto de sonido más largo que esto casi seguro es una receta mal escrita. */
const MAX_MS = 2000;
/** Son mono: esto equivale a 192 kbps en estéreo, para que no se note la diferencia con el original. */
const BITRATE = 96_000;

/** Ejecuta `fn` con Math.random reemplazado por un PRNG con semilla. */
function withSeed<T>(seed: number, fn: () => T): T {
  const original = Math.random;
  const rng = createRng(seed);
  Math.random = () => rng.next();
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

interface ManifestEntry {
  id: string;
  description: string;
  ms: number;
}

async function main(): Promise<void> {
  const errors: string[] = [];
  const rendered = new Map<string, Uint8Array>();
  const manifest: ManifestEntry[] = [];

  for (const id of SFX_IDS) {
    const preset = SFX_PRESETS[id];
    const layers: RenderedLayer[] = preset.layers.map((layer, i) => ({
      samples: withSeed(
        seedFromText(`${id}#${i}`),
        () => sfxr.toWave({ ...BASE_PARAMS, ...layer.params }).buffer,
      ),
      offset: Math.round((layer.at * SAMPLE_RATE) / 1000),
      gain: layer.gain ?? 1,
    }));
    const samples = finish(mixLayers(layers), preset.peak, FADE_SAMPLES);
    const durationMs = Math.round((samples.length / SAMPLE_RATE) * 1000);
    if (samples.length === 0) errors.push(`${id}: salió vacío (¿volumen o duración en 0?)`);
    if (durationMs > MAX_MS) errors.push(`${id}: dura ${durationMs} ms (máximo ${MAX_MS})`);
    rendered.set(id, encodeWav(samples, SAMPLE_RATE));
    manifest.push({ id, description: preset.description, ms: durationMs });
  }

  if (errors.length > 0) {
    console.error('✗ Errores en los sonidos (no se escribió nada):');
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  await mkdir(SFX_DIR, { recursive: true });
  // Borra los .wav de sonidos que ya no existen.
  for (const file of await readdir(SFX_DIR)) {
    if (file.endsWith('.wav') && !rendered.has(file.slice(0, -4)))
      await rm(path.join(SFX_DIR, file));
  }
  let bytes = 0;
  for (const [id, wav] of rendered) {
    await writeFile(path.join(OUT, sfxFile(id as (typeof SFX_IDS)[number])), wav);
    bytes += wav.length;
  }
  const packed = new Map<string, Uint8Array>();
  const encoder = await openEncoder();
  try {
    for (const [id, wav] of rendered) packed.set(id, await encoder.encode({ wav }, BITRATE));
  } finally {
    await encoder.close();
  }
  const pack = packSounds(packed);
  await writeFile(path.join(OUT, SFX_PACK), pack);
  await writeFile(path.join(OUT, SFX_MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);

  for (const m of manifest) console.log(`  ✓ ${m.id.padEnd(14)} ${String(m.ms).padStart(5)} ms`);
  console.log(
    `Listo → ${rendered.size} sonidos en public/assets/generated/sfx: ${Math.round(pack.length / 1024)} KB juntos y ` +
      `comprimidos, ${Math.round(bytes / 1024)} KB sueltos`,
  );
}

await main();
