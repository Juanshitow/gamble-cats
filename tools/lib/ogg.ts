/**
 * Arma un archivo `.ogg` con paquetes de Opus (el formato de audio que mejor comprime en el navegador). El navegador sabe
 * comprimir, pero entrega los paquetes sueltos: falta ponerles la caja. El formato es RFC 3533 (Ogg) y RFC 7845 (Opus).
 */

/** Opus trabaja siempre a 48 kHz, y el navegador le da paquetes de 20 ms. */
export const OPUS_RATE = 48000;
export const PACKET_SAMPLES = 960;
/** Un segundo por página. */
const PACKETS_PER_PAGE = 50;

const CRC = Uint32Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});

function checksum(page: Buffer): number {
  let crc = 0;
  for (const byte of page) crc = ((crc << 8) ^ (CRC[((crc >>> 24) ^ byte) & 255] ?? 0)) >>> 0;
  return crc;
}

function page(packets: readonly Uint8Array[], seq: number, granule: number, flags: number): Buffer {
  // Cada paquete se anota en tramos de 255; el último tramo es menor, y así se sabe dónde termina.
  const lacing = packets.flatMap((p) => [
    ...Array.from({ length: Math.floor(p.length / 255) }, () => 255),
    p.length % 255,
  ]);
  if (lacing.length > 255) throw new Error('No entran tantos paquetes en una página');
  const head = Buffer.alloc(27);
  head.write('OggS', 0);
  head.writeUInt8(flags, 5);
  head.writeBigInt64LE(BigInt(granule), 6);
  head.writeUInt32LE(0x47434154, 14);
  head.writeUInt32LE(seq, 18);
  head.writeUInt8(lacing.length, 26);
  const out = Buffer.concat([head, Buffer.from(lacing), ...packets]);
  out.writeUInt32LE(checksum(out), 22);
  return out;
}

/** `head`: la cabecera que entrega el compresor. `samples`: cuántas muestras tiene la canción; lo que sobre se descarta. */
export function oggOpus(head: Uint8Array, packets: readonly Uint8Array[], samples: number): Buffer {
  const skip = Buffer.from(head).readUInt16LE(10);
  if (packets.length * PACKET_SAMPLES < skip + samples) throw new Error('Faltan paquetes de audio');
  const vendor = Buffer.from('gamble-cats');
  const tags = Buffer.alloc(16 + vendor.length);
  tags.write('OpusTags', 0);
  tags.writeUInt32LE(vendor.length, 8);
  vendor.copy(tags, 12);
  const pages = [page([head], 0, 0, 2), page([tags], 1, 0, 0)];
  for (let i = 0; i < packets.length; i += PACKETS_PER_PAGE) {
    const group = packets.slice(i, i + PACKETS_PER_PAGE);
    const last = i + PACKETS_PER_PAGE >= packets.length;
    const granule = last ? skip + samples : (i + group.length) * PACKET_SAMPLES;
    pages.push(page(group, pages.length, granule, last ? 4 : 0));
  }
  return Buffer.concat(pages);
}
