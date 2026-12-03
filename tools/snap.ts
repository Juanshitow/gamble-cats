/**
 * `npm run snap` — capturas automáticas del juego con Playwright (Chromium sin ventana).
 *
 * 1. Levanta el servidor de Vite en memoria.
 * 2. Abre el juego, espera a que la escena avise que está lista (window.__gc.ready).
 * 3. Guarda capturas en screenshots/ (1× = tamaño real, 2× = como se ve en una pantalla 720p).
 * 4. Hace clicks de prueba usando los puntos que publica la escena (registerSnapPoint).
 * Falla (código de salida 1) si la página tiene errores en consola.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Page } from 'playwright';
import { createServer } from 'vite';

const OUT_DIR = 'screenshots';
const GAME = { width: 640, height: 360 };

interface SnapHooks {
  ready: boolean;
  scene: string;
  points: Record<string, { x: number; y: number }>;
}

const errors: string[] = [];

function watchErrors(page: Page): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[consola] ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`[excepción] ${err.message}`));
}

async function waitForScene(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __gc?: SnapHooks }).__gc?.ready === true,
    undefined,
    { timeout: 15_000 },
  );
  // Deja pasar unos frames para que lo creado en create() ya esté dibujado.
  await page.waitForTimeout(300);
}

/** Convierte coordenadas del juego (640×360) a coordenadas de la página, según el escalado. */
async function clickGamePoint(page: Page, pointName: string): Promise<void> {
  const target = await page.evaluate((name) => {
    const hooks = (window as unknown as { __gc?: SnapHooks }).__gc;
    const point = hooks?.points[name];
    const canvas = document.querySelector('canvas');
    if (!point || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + (point.x * rect.width) / canvas.width,
      y: rect.top + (point.y * rect.height) / canvas.height,
    };
  }, pointName);
  if (!target) throw new Error(`No existe el punto de snap "${pointName}"`);
  await page.mouse.click(target.x, target.y);
}

async function shot(page: Page, name: string): Promise<void> {
  const file = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: file });
  console.log(`  ✓ ${file}`);
}

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });

  const server = await createServer({
    logLevel: 'error',
    server: { port: 8181, strictPort: false, open: false },
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error('Vite no devolvió una URL local');

  // SwiftShader: WebGL por software, para que funcione sin GPU (CI, máquinas virtuales).
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

  try {
    console.log(`Capturando ${url}`);

    // 1× — exactamente la resolución base del juego, píxel por píxel.
    const page1x = await browser.newPage({ viewport: GAME });
    watchErrors(page1x);
    await page1x.goto(url);
    await waitForScene(page1x);
    await shot(page1x, 'game-1x');
    await page1x.close();

    // 2× — escala entera, como se vería en una pantalla 1280×720.
    const open = async (query = ''): Promise<Page> => {
      const p = await browser.newPage({
        viewport: { width: GAME.width * 2, height: GAME.height * 2 },
      });
      watchErrors(p);
      await p.goto(url + query);
      await waitForScene(p);
      return p;
    };

    const page = await open();
    await shot(page, 'game');

    // Interacción: 3 clicks a Mamá y captura en pleno "juice" (squash + textos flotantes).
    for (let i = 0; i < 3; i++) {
      await clickGamePoint(page, 'mom');
      await page.waitForTimeout(90);
    }
    await shot(page, 'game-click');

    // Menú desplegable de la tienda.
    await clickGamePoint(page, 'shopButton');
    await page.waitForTimeout(350);
    await shot(page, 'game-tienda');
    await page.close();

    // Vista cenital (la alternativa): escena, Catdex abierto y tarjeta de un huevo legendario.
    const top = await open('?vista=cenital');
    await shot(top, 'game-cenital');
    await clickGamePoint(top, 'catdexButton');
    await top.waitForTimeout(350);
    await shot(top, 'game-cenital-catdex');
    await clickGamePoint(top, 'catdexButton');
    await top.waitForTimeout(300);
    await clickGamePoint(top, 'eggLegendary');
    await top.waitForTimeout(700);
    await shot(top, 'game-revelacion');
    await top.close();

    // Galería de arte (tools/gallery.html): todos los sprites a 1×/4×/8×, página completa.
    const gallery = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    watchErrors(gallery);
    await gallery.goto(new URL('tools/gallery.html', url).href);
    await gallery.waitForFunction(
      () => (window as unknown as { __galleryReady?: boolean }).__galleryReady === true,
      undefined,
      { timeout: 15_000 },
    );
    await gallery.waitForTimeout(200);
    const galleryFile = path.join(OUT_DIR, 'gallery.png');
    await gallery.screenshot({ path: galleryFile, fullPage: true });
    console.log(`  ✓ ${galleryFile}`);
  } finally {
    await browser.close();
    await server.close();
  }

  if (errors.length > 0) {
    console.error('\nErrores en la página:');
    for (const e of errors) console.error(`  ✗ ${e}`);
    process.exit(1);
  }
  console.log('Listo, sin errores en consola.');
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
