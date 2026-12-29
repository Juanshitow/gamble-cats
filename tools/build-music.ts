/**
 * `npm run music` (`-- lounge dawn` para algunas): toca la partitura de `tools/music/`, la mezcla y la guarda comprimida en
 * `public/assets/generated/music/`. Con `--wav` deja además una copia sin comprimir en `bocetos/musica/`, que git ignora.
 * Cada canción se toca en su propio proceso; el navegador de Playwright solo la comprime (tools/lib/opus.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { GENERATED_DIR, musicFile } from '../art/assetKeys.ts';
import { createRng } from '../src/core/rng.ts';
import { loopSeconds, MUSIC, MUSIC_IDS, type MusicId } from '../src/data/music.ts';
import { OPUS_RATE } from './lib/ogg.ts';
import { openEncoder } from './lib/opus.ts';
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
  const encoder = await openEncoder();
  try {
    for (const [i, id] of ids.entries()) {
      const song = (await songs[i]) as Track;
      const ogg = await encoder.encode([song.left, song.right], BITRATE);
      writeFileSync(`${out}/${musicFile(id)}`, ogg);
      if (args.includes('--wav')) {
        mkdirSync('bocetos/musica', { recursive: true });
        writeFileSync(`bocetos/musica/${id}.wav`, toWav(song));
      }
      const seconds = (song.left.length / OPUS_RATE).toFixed(1);
      console.log(`  ${id}: ${seconds} s · ${Math.round(ogg.length / 1024)} KB`);
    }
  } finally {
    await encoder.close();
  }
} else {
  parentPort?.postMessage(render(workerData as MusicId));
}
