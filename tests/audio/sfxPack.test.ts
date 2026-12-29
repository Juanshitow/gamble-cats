import { describe, expect, it, vi } from 'vitest';
import { loadSounds, packSounds, unpackSounds } from '../../src/audio/sfxPack';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const text = (data: ArrayBuffer): string => new TextDecoder().decode(data);
const buffer = (data: Uint8Array): ArrayBuffer => new Uint8Array(data).buffer;

/** Un paquete donde cada sonido dice "opus:" y su nombre. */
const packOf = (...ids: string[]): ArrayBuffer =>
  buffer(packSounds(new Map(ids.map((id) => [id, bytes(`opus:${id}`)]))));

/** `understands`: si el navegador entiende el formato comprimido. */
async function load(
  pack: () => Promise<ArrayBuffer>,
  { understands = true, broken = '' } = {},
): Promise<{ sounds: Record<string, string>; alone: string[] }> {
  const sounds: Record<string, string> = {};
  const single = vi.fn((id: string) =>
    id === broken ? Promise.reject(new Error('404')) : Promise.resolve(buffer(bytes(`wav:${id}`))),
  );
  const decode = (data: ArrayBuffer): Promise<string> => {
    const what = text(data);
    return what.startsWith('wav:') || understands
      ? Promise.resolve(what)
      : Promise.reject(new Error('formato'));
  };
  await loadSounds(['coin', 'purr'], { pack, single, decode }, (id, s) => (sounds[id] = s));
  return { sounds, alone: single.mock.calls.map(([id]) => id) };
}

describe('el paquete de sonidos', () => {
  it('lo que se guarda es lo que se lee, en orden', () => {
    const sounds = unpackSounds(packOf('coin', 'purr'));
    expect([...sounds.keys()]).toEqual(['coin', 'purr']);
    expect([...sounds.values()].map(text)).toEqual(['opus:coin', 'opus:purr']);
  });

  it('un archivo que no es un paquete, o que llegó cortado, da error', () => {
    expect(() => unpackSounds(buffer(bytes('<!doctype html><title>404</title>')))).toThrow();
    expect(() => unpackSounds(buffer(bytes('')))).toThrow();
    expect(() => unpackSounds(packOf('coin', 'purr').slice(0, -1))).toThrow('incompleto');
  });
});

describe('cargar los sonidos', () => {
  it('salen todos del paquete, sin pedir nada más', async () => {
    const { sounds, alone } = await load(() => Promise.resolve(packOf('coin', 'purr')));
    expect(sounds).toEqual({ coin: 'opus:coin', purr: 'opus:purr' });
    expect(alone).toEqual([]);
  });

  it('un navegador que no entiende el formato los baja sueltos', async () => {
    const pack = (): Promise<ArrayBuffer> => Promise.resolve(packOf('coin', 'purr'));
    const { sounds } = await load(pack, { understands: false });
    expect(sounds).toEqual({ coin: 'wav:coin', purr: 'wav:purr' });
  });

  it('sin paquete, también', async () => {
    const { sounds } = await load(() => Promise.reject(new Error('sin conexión')));
    expect(sounds).toEqual({ coin: 'wav:coin', purr: 'wav:purr' });
  });

  it('de un paquete viejo, solo baja suelto el que falta', async () => {
    const { sounds, alone } = await load(() => Promise.resolve(packOf('coin')));
    expect(sounds).toEqual({ coin: 'opus:coin', purr: 'wav:purr' });
    expect(alone).toEqual(['purr']);
  });

  it('si uno no se puede bajar de ninguna manera, los demás suenan igual', async () => {
    const { sounds } = await load(() => Promise.resolve(packOf('coin')), { broken: 'purr' });
    expect(sounds).toEqual({ coin: 'opus:coin' });
  });
});
