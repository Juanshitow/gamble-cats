/**
 * La cerradura del final y su llave, vistas de frente. En las ilustraciones la llave solo aparece tirada en la alfombra y
 * la puerta no tiene dónde meterla, así que se dibujan acá, con el oro y el contorno de los candados.
 */
import type { Page } from 'playwright';
import type { Layer } from '../lib/layers.ts';
import { drawSvg } from './kit.ts';

/** Las piezas se hacen así de grandes, porque la cámara se acerca mucho a la cerradura. */
const DETAIL = 3;
const INK = 'rgb(38 14 20)';

const GOLD = `<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f7d777"/><stop offset=".45" stop-color="#dca544"/><stop offset="1" stop-color="#9c6424"/>
  </linearGradient>
  <linearGradient id="velvet" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#5c1226"/><stop offset="1" stop-color="#a52a3f"/>
  </linearGradient>
  <linearGradient id="rod" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#b47a2e"/><stop offset=".28" stop-color="#f9de86"/><stop offset=".55" stop-color="#dda746"/>
    <stop offset="1" stop-color="#86521f"/>
  </linearGradient>`;
const LINE = `stroke="${INK}" stroke-linejoin="round" stroke-linecap="round"`;

async function piece(page: Page, w: number, h: number, body: string): Promise<Layer> {
  const [pw, ph] = [w * DETAIL, h * DETAIL];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}" viewBox="0 0 ${w} ${h}"><defs>${GOLD}</defs>${body}</svg>`;
  return { x: 0, y: 0, w: pw, h: ph, image: await drawSvg(page, svg, pw, ph) };
}

/**
 * La chapa: una cabeza de gato, como los candados, con el centro de terciopelo para que la llave se despegue. El agujero
 * queda en (36, 42).
 */
function plate(page: Page, inside = ''): Promise<Layer> {
  const shape =
    'M8 20 L10 5 Q11 3 13 4 L27 12 Q36 10 45 12 L59 4 Q61 3 62 5 L64 20 Q69 36 63 54 Q55 72 36 82 Q17 72 9 54 Q3 36 8 20 Z';
  const rivet = (x: number, y: number): string =>
    `<circle cx="${x}" cy="${y}" r="2.6" fill="url(#gold)" ${LINE} stroke-width="1.2"/><circle cx="${x - 0.7}" cy="${y - 0.8}" r=".8" fill="#fff0b8"/>`;
  return piece(
    page,
    72,
    88,
    `<path d="${shape}" transform="translate(1.6 3)" fill="rgb(16 6 22)" opacity=".5"/>
    <path d="${shape}" fill="url(#gold)" ${LINE} stroke-width="2.6"/>
    <path d="M10.5 20 L12.5 7.5 L26 14.5 Q36 12.5 46 14.5 L57 8.5" fill="none" stroke="#fff0b0" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>
    <path d="M14 18 L15.5 11 L22 14.6 Z M58 18 L56.5 11 L50 14.6 Z" fill="#8e5320"/>
    <path d="M14 26 Q36 17 58 26 Q62 38 57 52 Q50 66 36 74 Q22 66 15 52 Q10 38 14 26 Z" fill="url(#velvet)" stroke="${INK}" stroke-width="1.6"/>
    <path d="M57.5 30 Q60.5 40 56 51.5 Q49 65 36 72.3" fill="none" stroke="#ffe79a" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>
    <g stroke="#e9bb58" stroke-width="1.5" stroke-linecap="round"><path d="M17.5 40 L25 41.5 M18 47 L25.5 46.5 M54.5 40 L47 41.5 M54 47 L46.5 46.5"/></g>
    ${rivet(36, 26)}${rivet(36, 67)}
    <path d="M36 30.5 a10.5 10.5 0 0 1 7.6 17.7 L46.5 62 H25.5 L28.4 48.2 A10.5 10.5 0 0 1 36 30.5 Z" fill="url(#gold)" ${LINE} stroke-width="1.4"/>
    <path d="M36 33.5 a7.5 7.5 0 0 1 4.3 13.6 L43 59 H29 L31.7 47.1 A7.5 7.5 0 0 1 36 33.5 Z" fill="#160a16" ${LINE} stroke-width="1.2"/>${inside}`,
  );
}

/** La cabeza de la llave: el gato que guiña, con su canto. El centro queda en (34, 32). */
function keyHead(): string {
  const shape =
    'M10 24 L8.5 6 Q9 3 11.5 4.5 L25 12.5 Q34 10.5 43 12.5 L56.5 4.5 Q59 3 59.5 6 L58 24 Q64 35 57 45 Q49 55 34 55 Q19 55 11 45 Q4 35 10 24 Z';
  return `<path d="${shape}" transform="translate(1.5 5.5)" fill="#8a5420" ${LINE} stroke-width="2.6"/>
    <path d="${shape}" fill="url(#gold)" ${LINE} stroke-width="2.4"/>
    <path d="M14.5 18 L13 9.5 L22.5 15 Z M53.5 18 L55 9.5 L45.5 15 Z" fill="#a8692a" stroke="#7c4a1c" stroke-width="1" stroke-linejoin="round"/>
    <path d="M12.5 25 L11 7.5 L25 15.5 Q34 13.3 43 15.5 L54 8.8" fill="none" stroke="#fff0b0" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>
    <path d="M26 15.5 L34 24 L42 15.5 Q34 13.5 26 15.5 Z" fill="#c98f38" opacity=".75"/>
    <path d="M13.5 31 Q21 23.5 29 31.5 Q21 37.5 13.5 31 Z" fill="#fff3c4" stroke="#7c4a1c" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M21.3 27.6 Q23.5 31 21.3 34.2 Q19.2 31 21.3 27.6 Z" fill="#7c4a1c"/>
    <path d="M39 31.5 Q46.5 36.5 54.5 30.5" fill="none" stroke="#7c4a1c" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M39.5 33.8 Q46.8 38.6 54.5 32.8" fill="none" stroke="#ffe79a" stroke-width="1" stroke-linecap="round" opacity=".8"/>
    <path d="M31 38 H37 L34 41 Z" fill="#7c4a1c" stroke="#7c4a1c" stroke-width="1" stroke-linejoin="round"/>
    <path d="M23.5 42 Q29 48.5 34 42.5 Q39 48.5 44.5 42" fill="none" stroke="#7c4a1c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M58.5 30 Q61 38 55 44.5 Q47.5 52.5 34 52.5" fill="none" stroke="#ffe08a" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>`;
}

/** El tallo parado de punta, con los dientes hacia quien mira. El collar, arriba. */
function stem(page: Page): Promise<Layer> {
  return piece(
    page,
    28,
    96,
    `<rect x="7.5" y="8" width="13" height="85" rx="4" fill="url(#rod)" ${LINE} stroke-width="2"/>
    <path d="M10 62 H18 V88 H10 Z" fill="#c58a36" ${LINE} stroke-width="1.4"/><path d="M10 71 H18 M10 78 H18" ${LINE} stroke-width="2.6"/>
    <rect x="4" y="4" width="20" height="9" rx="4" fill="url(#rod)" ${LINE} stroke-width="2"/>`,
  );
}

/** Las piezas para animar, y la chapa con la llave ya girada: así queda en la puerta abierta. */
export async function lockPieces(
  page: Page,
): Promise<{ moving: { lock: Layer; key_head: Layer; key_stem: Layer }; used: Layer }> {
  const turned = `<g transform="translate(36 42) scale(0.68) rotate(90) translate(-34 -32)">${keyHead()}</g>`;
  return {
    moving: {
      lock: await plate(page),
      key_head: await piece(page, 68, 66, keyHead()),
      key_stem: await stem(page),
    },
    used: await plate(page, turned),
  };
}
