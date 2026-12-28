/**
 * `npm run music` (`-- lounge dawn` para algunas): toca la partitura de `tools/music/`, la mezcla y la guarda comprimida en
 * `public/assets/generated/music/`. Con `--wav` deja además una copia sin comprimir en `bocetos/musica/`, que git ignora.
 * Cada canción se toca en su propio proceso; el navegador de Playwright solo la comprime (Node no sabe hacer Opus).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { chromium, type Page } from 'playwright';
import { GENERATED_DIR, musicFile } from '../art/assetKeys.ts';
import { createRng } from '../src/core/rng.ts';
import { loopSeconds, MUSIC, MUSIC_IDS, type MusicId } from '../src/data/music.ts';
import { oggOpus, OPUS_RATE, PACKET_SAMPLES } from './lib/ogg.ts';
import { baron, chase, dawn, lounge, type Part } from './music/band.ts';
import { add, loudness, master, reverb, toWav } from './music/mix.ts';
import { track, type Random, type Track } from './music/synth.ts';

const BITRATE = 96_000;
/** Quién toca cada una, y qué tan fuerte se oye (en LUFS): el Frenesí tiene que sentirse más. */
const SONGS: Record<MusicId, { play: (random: Random) => Part; level: number }> = {
  lounge: { play: lounge, level: -18 },
  chase: { play: chase, level: -14.5 },
  baron: { play: baron, level: -18.5 },
  dawn: { play: dawn, level: -18 },
};

function render(id: MusicId): Track {
  const rng = createRng(20261228);
  const { play, level } = SONGS[id];
  const { stems, seconds } = play(() => rng.next());
  if (seconds <= MUSIC[id].leadIn + loopSeconds(id))
    throw new Error(`${id}: es más corta que su vuelta`);
  const [dry, room] = [track(seconds), track(seconds)];
  for (const stem of Object.values(stems)) {
    const gain = 10 ** ((stem.level - loudness(stem.track)) / 20);
    add(dry, stem.track, gain);
    add(room, stem.track, gain * stem.room);
  }
  add(dry, reverb(room, 0.8, 0.35), 1);
  return master(dry, level);
}

/** Comprime en el navegador. El audio viaja como si fuera la descarga de una página: es mucho más rápido que como texto. */
async function toOgg(page: Page, song: Track): Promise<Buffer> {
  const samples = song.left.length;
  const planar = Buffer.concat([
    Buffer.from(song.left.buffer, song.left.byteOffset, samples * 4),
    Buffer.from(song.right.buffer, song.right.byteOffset, samples * 4),
  ]);
  await page.route('**/pcm', (route) => route.fulfill({ body: planar }));
  const { head, packets } = await page.evaluate(
    async ([rate, bitrate, frame]) => {
      const pcm = new Float32Array(await (await fetch('/pcm')).arrayBuffer());
      const n = pcm.length / 2;
      const base64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
      const packets: string[] = [];
      let head = '';
      let failed: unknown = null;
      const encoder = new AudioEncoder({
        output: (chunk, meta) => {
          const bytes = new Uint8Array(chunk.byteLength);
          chunk.copyTo(bytes);
          packets.push(base64(bytes));
          const description = meta?.decoderConfig?.description;
          if (description && !head) head = base64(new Uint8Array(description as ArrayBuffer));
        },
        error: (e) => (failed = e),
      });
      encoder.configure({ codec: 'opus', sampleRate: rate, numberOfChannels: 2, bitrate });
      // Dos paquetes de silencio de más: el compresor se demora un poco y así entrega hasta la última muestra.
      for (let at = 0; at < n + frame * 2; at += frame) {
        const data = new Float32Array(frame * 2);
        data.set(pcm.subarray(Math.min(at, n), Math.min(at + frame, n)), 0);
        data.set(pcm.subarray(n + Math.min(at, n), n + Math.min(at + frame, n)), frame);
        const audio = new AudioData({
          format: 'f32-planar',
          sampleRate: rate,
          numberOfFrames: frame,
          numberOfChannels: 2,
          timestamp: (at / rate) * 1e6,
          data,
        });
        encoder.encode(audio);
        audio.close();
      }
      await encoder.flush();
      if (failed) throw failed;
      return { head, packets };
    },
    [OPUS_RATE, BITRATE, PACKET_SAMPLES] as const,
  );
  await page.unroute('**/pcm');
  return oggOpus(
    Buffer.from(head, 'base64'),
    packets.map((p) => Buffer.from(p, 'base64')),
    samples,
  );
}

if (isMainThread) {
  const args = process.argv.slice(2);
  const wanted = args.filter((a) => !a.startsWith('--'));
  const ids = MUSIC_IDS.filter((id) => wanted.length === 0 || wanted.includes(id));
  const out = `public/${GENERATED_DIR}`;
  mkdirSync(`${out}/music`, { recursive: true });
  const songs = ids.map(
    (id) =>
      new Promise<Track>((done, fail) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: id });
        worker.once('message', done);
        worker.once('error', fail);
      }),
  );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    // El compresor solo existe en páginas seguras: esta no sale de la compu.
    await page.route('https://musica.test/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
    );
    await page.goto('https://musica.test/');
    for (const [i, id] of ids.entries()) {
      const song = (await songs[i]) as Track;
      const ogg = await toOgg(page, song);
      writeFileSync(`${out}/${musicFile(id)}`, ogg);
      if (args.includes('--wav')) {
        mkdirSync('bocetos/musica', { recursive: true });
        writeFileSync(`bocetos/musica/${id}.wav`, toWav(song));
      }
      const seconds = (song.left.length / OPUS_RATE).toFixed(1);
      console.log(`  ${id}: ${seconds} s · ${Math.round(ogg.length / 1024)} KB`);
    }
  } finally {
    await browser.close();
  }
} else {
  parentPort?.postMessage(render(workerData as MusicId));
}
