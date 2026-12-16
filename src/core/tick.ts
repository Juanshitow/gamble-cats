/**
 * El paso del tiempo (docs/GDD.md §2.1 y §5.1), en funciones puras que usa `GameCore.tick`:
 * combo, buffs, esperas de las habilidades y clicks automáticos.
 *
 * "Tick": el juego avanza en pasitos. En cada frame la escena le dice al core cuánto tiempo pasó
 * (`dt`, en milisegundos) y el core actualiza todo lo que depende del tiempo.
 */
import { COMBO_TIMEOUT_MS, COMBO_WINDOW_MS, MAX_TICK_MS } from './economy.ts';
import type { AbilityState, Buff } from './state.ts';

/**
 * Recorta el paso: nunca negativo y nunca más de MAX_TICK_MS. Volver a una pestaña que estuvo
 * oculta no calcula nada de lo que pasó afuera (regla de arquitectura #8).
 */
export function clampTick(dtMs: number): number {
  if (!Number.isFinite(dtMs)) return 0;
  return Math.min(MAX_TICK_MS, Math.max(0, dtMs));
}

/**
 * Combo después de un click que llega `gapMs` después del anterior (Infinity si es el primero):
 * rápido (< 0,6 s) sube 1; tarde (> 1,5 s) vuelve a 0; en el medio se mantiene.
 */
export function comboAfterClick(combo: number, gapMs: number): number {
  if (gapMs < COMBO_WINDOW_MS) return combo + 1;
  if (gapMs > COMBO_TIMEOUT_MS) return 0;
  return combo;
}

/** ¿Se perdió el combo? (pasó demasiado desde el último click). */
export function comboExpired(combo: number, sinceLastClickMs: number): boolean {
  return combo > 0 && sinceLastClickMs > COMBO_TIMEOUT_MS;
}

/** Descuenta el tiempo a los buffs; quita y devuelve los que terminaron. */
export function advanceBuffs(buffs: Buff[], dtMs: number): Buff[] {
  const ended: Buff[] = [];
  for (let i = buffs.length - 1; i >= 0; i--) {
    const buff = buffs[i] as Buff;
    buff.msLeft -= dtMs;
    if (buff.msLeft <= 0) {
      buff.msLeft = 0;
      ended.unshift(buff);
      buffs.splice(i, 1);
    }
  }
  return ended;
}

/** Descuenta la espera de las habilidades; devuelve las que acaban de quedar listas. */
export function advanceCooldowns(abilities: Record<string, AbilityState>, dtMs: number): string[] {
  const ready: string[] = [];
  for (const [id, ability] of Object.entries(abilities)) {
    if (ability.cooldownMs <= 0) continue;
    ability.cooldownMs = Math.max(0, ability.cooldownMs - dtMs);
    if (ability.cooldownMs === 0) ready.push(id);
  }
  return ready;
}

/**
 * Clicks automáticos que tocan en este paso. `carry` es la fracción de click que sobró del paso
 * anterior (con 1,5 clicks/s, un paso de 1 s da 1 click y guarda 0,5 para el siguiente).
 */
export function accrueAutoClicks(
  carry: number,
  perSecond: number,
  dtMs: number,
): { clicks: number; carry: number } {
  if (perSecond <= 0) return { clicks: 0, carry: 0 };
  const total = carry + (perSecond * dtMs) / 1000;
  // El redondeo evita que 0,9999999 por coma flotante se coma un click.
  const clicks = Math.floor(Number(total.toFixed(9)));
  return { clicks, carry: Math.max(0, total - clicks) };
}
