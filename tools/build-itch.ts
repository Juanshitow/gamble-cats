/**
 * El juego listo para subir a itch.io: lo compila y lo mete en un ZIP, en `release/`.
 *   npm run itch
 * Antes de escribirlo revisa lo que pide itch.io (https://itch.io/docs/creators/html5).
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { build } from 'vite';
import { buildZip, type ZipFile } from './lib/zip.ts';

const DIST = 'dist';
const OUT = 'release';
const MB = 1024 * 1024;
const LIMITS = { files: 1000, path: 240, file: 200 * MB, total: 500 * MB };

function check(files: readonly ZipFile[]): string[] {
  const errors: string[] = [];
  const total = files.reduce((sum, { data }) => sum + data.length, 0);
  if (files.length > LIMITS.files)
    errors.push(`son ${files.length} archivos (máx. ${LIMITS.files})`);
  if (total > LIMITS.total) errors.push(`pesa ${(total / MB).toFixed(0)} MB sin comprimir`);
  for (const { path, data } of files) {
    if (path.length > LIMITS.path) errors.push(`la ruta es muy larga: ${path}`);
    if (data.length > LIMITS.file) errors.push(`el archivo es muy pesado: ${path}`);
  }
  const index = files.find(({ path }) => path === 'index.html');
  if (!index) errors.push('falta index.html');
  // En itch.io el juego vive en una carpeta: lo que empieza con "/" no se encuentra.
  const absolute = new TextDecoder().decode(index?.data).match(/(?:src|href)="\/[^"]*"/g);
  if (absolute) errors.push(`index.html usa rutas absolutas: ${absolute.join(', ')}`);
  return errors;
}

await build({ logLevel: 'warn' });

const files = readdirSync(DIST, { recursive: true, encoding: 'utf8' })
  .map((name) => join(DIST, name))
  .filter((file) => statSync(file).isFile() && !file.endsWith('.gitkeep'))
  .sort()
  .map((file): ZipFile => ({
    path: relative(DIST, file).split(sep).join('/'),
    data: readFileSync(file),
  }));

const errors = check(files);
if (errors.length > 0) {
  console.error(`No se armó el ZIP:\n${errors.map((error) => `  ✗ ${error}`).join('\n')}`);
  process.exit(1);
}

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const zip = buildZip(files, (data) => deflateRawSync(data, { level: 9 }), new Date());
const out = `${OUT}/gamble-cats-${version}.zip`;
mkdirSync(OUT, { recursive: true });
writeFileSync(out, zip);
console.log(`  ✓ ${out} · ${files.length} archivos · ${(zip.length / MB).toFixed(1)} MB`);
