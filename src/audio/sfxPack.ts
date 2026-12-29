/**
 * Todos los efectos de sonido en un solo archivo (docs/ARTE_Y_SONIDO.md §7.1). Pedir 69 archivos sueltos era lo que más
 * demoraba la carga; así es un solo pedido, y cada sonido va comprimido.
 *
 * El archivo es un índice y los sonidos uno detrás de otro: 4 bytes con el largo del índice, el índice en JSON
 * (`[["click_pop", 1234], …]`: nombre y bytes, en orden) y los datos. Lo escribe `npm run sfx` y lo abre el juego.
 *
 * No importa Phaser: recibe de dónde bajar y cómo descomprimir (así se prueba sin navegador).
 */

export function packSounds(sounds: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const index = new TextEncoder().encode(
    JSON.stringify([...sounds].map(([id, data]) => [id, data.length])),
  );
  const size = [...sounds.values()].reduce((sum, data) => sum + data.length, 4 + index.length);
  const out = new Uint8Array(size);
  new DataView(out.buffer).setUint32(0, index.length, true);
  out.set(index, 4);
  let at = 4 + index.length;
  for (const data of sounds.values()) {
    out.set(data, at);
    at += data.length;
  }
  return out;
}

/** Falla si el archivo no es un paquete (por ejemplo, la página de error del servidor) o si llegó cortado. */
export function unpackSounds(file: ArrayBuffer): Map<string, ArrayBuffer> {
  const start = 4 + new DataView(file).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, start - 4))) as [
    string,
    number,
  ][];
  const sounds = new Map<string, ArrayBuffer>();
  let at = start;
  for (const [id, bytes] of index) {
    if (at + bytes > file.byteLength) throw new Error('El paquete de sonidos está incompleto');
    sounds.set(id, file.slice(at, at + bytes));
    at += bytes;
  }
  return sounds;
}

export interface SoundSource<Sound> {
  /** El archivo con todos, comprimido. */
  pack(): Promise<ArrayBuffer>;
  /** Uno solo, sin comprimir. */
  single(id: string): Promise<ArrayBuffer>;
  decode(data: ArrayBuffer): Promise<Sound>;
}

/**
 * Baja todos los sonidos y avisa a medida que quedan listos. Lo que no salga del paquete (un navegador que no entiende el
 * formato, un paquete viejo en caché) se baja suelto y sin comprimir; si eso también falla, ese sonido no suena y ya.
 */
export async function loadSounds<Id extends string, Sound>(
  ids: readonly Id[],
  source: SoundSource<Sound>,
  ready: (id: Id, sound: Sound) => void,
): Promise<void> {
  const packed = await source
    .pack()
    .then(unpackSounds)
    .catch(() => new Map<string, ArrayBuffer>());
  const alone = (id: Id): Promise<Sound> => source.single(id).then((data) => source.decode(data));
  await Promise.all(
    ids.map(async (id) => {
      const data = packed.get(id);
      const sound = await (data ? source.decode(data).catch(() => alone(id)) : alone(id)).catch(
        () => null,
      );
      if (sound) ready(id, sound);
    }),
  );
}
