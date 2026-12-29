/**
 * Comprime audio en Opus con el navegador de Playwright, porque Node no sabe hacerlo. Lo usan `npm run music` y `npm run sfx`.
 */
import { chromium } from 'playwright';
import { oggOpus, OPUS_RATE, PACKET_SAMPLES } from './ogg.ts';

/** Muestras a 48 kHz, un arreglo por canal; o un `.wav`, que el navegador pasa a 48 kHz igual que lo haría en el juego. */
export type AudioSource = readonly Float32Array[] | { wav: Uint8Array };

export interface OpusEncoder {
  encode(source: AudioSource, bitrate: number): Promise<Buffer>;
  close(): Promise<void>;
}

export async function openEncoder(): Promise<OpusEncoder> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // El compresor solo existe en páginas seguras: esta no sale de la compu.
  await page.route('https://audio.test/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  );
  await page.goto('https://audio.test/');

  const encode = async (source: AudioSource, bitrate: number): Promise<Buffer> => {
    const isWav = 'wav' in source;
    const body = isWav
      ? Buffer.from(source.wav)
      : Buffer.concat(source.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
    // El audio viaja como si fuera la descarga de una página: es mucho más rápido que como texto.
    await page.route('**/audio', (route) => route.fulfill({ body }));
    const { head, packets, samples } = await page.evaluate(
      async ([rate, bitrate, frame, planes]) => {
        const data = await (await fetch('/audio')).arrayBuffer();
        const channels: Float32Array[] = [];
        if (planes === 0) {
          const audio = await new OfflineAudioContext(1, 1, rate).decodeAudioData(data);
          for (let c = 0; c < audio.numberOfChannels; c++) channels.push(audio.getChannelData(c));
        } else {
          const pcm = new Float32Array(data);
          const each = pcm.length / planes;
          for (let c = 0; c < planes; c++) channels.push(pcm.subarray(c * each, (c + 1) * each));
        }
        const n = channels[0]?.length ?? 0;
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
        const numberOfChannels = channels.length;
        encoder.configure({ codec: 'opus', sampleRate: rate, numberOfChannels, bitrate });
        // Dos paquetes de silencio de más: el compresor se demora un poco y así entrega hasta la última muestra.
        for (let at = 0; at < n + frame * 2; at += frame) {
          const data = new Float32Array(frame * numberOfChannels);
          channels.forEach((channel, c) =>
            data.set(channel.subarray(Math.min(at, n), Math.min(at + frame, n)), c * frame),
          );
          const audio = new AudioData({
            format: 'f32-planar',
            sampleRate: rate,
            numberOfFrames: frame,
            numberOfChannels,
            timestamp: (at / rate) * 1e6,
            data,
          });
          encoder.encode(audio);
          audio.close();
        }
        await encoder.flush();
        if (failed) throw failed;
        return { head, packets, samples: n };
      },
      [OPUS_RATE, bitrate, PACKET_SAMPLES, isWav ? 0 : source.length] as const,
    );
    await page.unroute('**/audio');
    return oggOpus(
      Buffer.from(head, 'base64'),
      packets.map((p) => Buffer.from(p, 'base64')),
      samples,
    );
  };
  return { encode, close: () => browser.close() };
}
