import { describe, expect, it } from 'vitest';
import { buildZip, crc32 } from '../../tools/lib/zip';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const DATE = new Date(2026, 11, 29, 13, 45, 10);
/** Como si no se pudiera comprimir nada. */
const noDeflate = (data: Uint8Array): Uint8Array => data;

/** Lee el ZIP como lo hace un descompresor: desde el índice del final. */
function readZip(
  zip: Uint8Array,
): { path: string; method: number; crc: number; body: Uint8Array }[] {
  const view = new DataView(zip.buffer);
  const end = zip.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  let at = view.getUint32(end + 16, true);
  return Array.from({ length: view.getUint16(end + 10, true) }, () => {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    expect(view.getUint32(local, true)).toBe(0x04034b50);
    const start = local + 30 + view.getUint16(local + 26, true);
    const entry = {
      path: new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength)),
      method: view.getUint16(at + 10, true),
      crc: view.getUint32(at + 16, true),
      body: zip.slice(start, start + view.getUint32(at + 20, true)),
    };
    at += 46 + nameLength;
    return entry;
  });
}

describe('zip', () => {
  it('calcula el CRC-32 estándar', () => {
    expect(crc32(bytes('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('guarda cada archivo con su ruta, su contenido y su CRC', () => {
    const files = [
      { path: 'index.html', data: bytes('<!doctype html>') },
      { path: 'assets/ñandú/vacío.txt', data: new Uint8Array() },
      { path: 'assets/a.bin', data: Uint8Array.from({ length: 300 }, (_, i) => i % 256) },
    ];
    const read = readZip(buildZip(files, noDeflate, DATE));
    expect(read.map(({ path }) => path)).toEqual(files.map(({ path }) => path));
    for (const [i, { data }] of files.entries()) {
      expect(read[i]).toMatchObject({ method: 0, crc: crc32(data) });
      expect(read[i]?.body).toEqual(data);
    }
  });

  it('comprime solo cuando así pesa menos', () => {
    const files = [
      { path: 'largo', data: bytes('aaaaaaaa') },
      { path: 'corto', data: bytes('a') },
    ];
    const read = readZip(buildZip(files, () => bytes('8a'), DATE));
    expect(read.map(({ method }) => method)).toEqual([8, 0]);
    expect(read[0]?.body).toEqual(bytes('8a'));
    expect(read[1]?.body).toEqual(bytes('a'));
  });
});
