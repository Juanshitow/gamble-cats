/**
 * Medidas de la Tragamonedas grande. Las comparten el dibujo (art/backgrounds/slotsMachine.ts), sus
 * piezas (art/sprites/slots.ts) y la ventana que la anima (src/minigames/slotsModal.ts).
 * Coordenadas dentro de la máquina.
 */
import type { Point } from './casinoLayout.ts';

export const SLOTS_MACHINE = { w: 176, h: 202 } as const;
/** La marquesina de arriba, con las bombitas alrededor. */
export const SLOTS_MARQUEE = { x: 10, y: 0, w: 156, h: 36 } as const;

/**
 * La ventana: tres rodillos de `reelW` separados por `gap`. Los símbolos van cada `pitch` px y el
 * que paga queda en el medio. La máquina se dibuja con estos huecos transparentes: los rodillos
 * giran por detrás, y lo que se sale de la ventana lo tapa el gabinete.
 */
export const SLOTS_WINDOW = { x: 18, y: 46, reelW: 44, gap: 4, h: 100, pitch: 37 } as const;
/** Altura del centro de la línea que paga. */
export const SLOTS_LINE_Y = SLOTS_WINDOW.y + SLOTS_WINDOW.h / 2;
/** Centro x del rodillo `i`. */
export function slotsReelX(i: number): number {
  return SLOTS_WINDOW.x + i * (SLOTS_WINDOW.reelW + SLOTS_WINDOW.gap) + SLOTS_WINDOW.reelW / 2;
}

/** La pantallita de abajo: la pista, o lo que salió. */
export const SLOTS_DISPLAY = { x: 18, y: 156, w: 140, h: 17 } as const;

/** La palanca: sprite `slots_lever`, pegado al costado derecho. */
export const SLOTS_LEVER = { x: SLOTS_MACHINE.w - 3, y: 52, w: 26, h: 84 } as const;

export const SLOTS_BULB = 4;
/** Las bombitas de la marquesina (esquina de cada una), en orden alrededor: así "corren". */
export const SLOTS_BULBS: readonly Point[] = (() => {
  const { x, y, w, h } = SLOTS_MARQUEE;
  const out: Point[] = [];
  const cols = 17;
  const rows = 2;
  const x0 = x + 4;
  const x1 = x + w - 4 - SLOTS_BULB;
  const y0 = y + 3;
  const y1 = y + h - 3 - SLOTS_BULB;
  const at = (a: number, b: number, i: number, n: number): number =>
    Math.round(a + ((b - a) * i) / n);
  for (let i = 0; i <= cols; i++) out.push({ x: at(x0, x1, i, cols), y: y0 });
  for (let i = 1; i <= rows; i++) out.push({ x: x1, y: at(y0, y1, i, rows + 1) });
  for (let i = cols; i >= 0; i--) out.push({ x: at(x0, x1, i, cols), y: y1 });
  for (let i = rows; i >= 1; i--) out.push({ x: x0, y: at(y0, y1, i, rows + 1) });
  return out;
})();
