/**
 * Bus de eventos tipado: el core avisa lo que pasó ("cayó un huevo", "salió un gato") y la
 * presentación (las escenas de Phaser) escucha y anima. La lógica nunca espera a las animaciones.
 */
import type Decimal from 'break_eternity.js';
import type { RarityId } from '../data/rarities.ts';
import type { VariantId } from '../data/variants.ts';
import type { Buff, Egg } from './state.ts';

export interface GameEvents {
  /**
   * Click a Mamá. `gained` = progreso sumado a la barra (0 si la canasta está llena), con el
   * combo y el crítico ya aplicados. `combo` = combo después del click.
   */
  'mom:clicked': { gained: number; crit: boolean; combo: number };
  /** Click de la Patita Mecánica (no usa ni mueve el combo). */
  'mom:autoClicked': { gained: number; crit: boolean };
  /** El combo subió, se perdió (`lost`) o cambió su máximo (al comprar Racha Gatuna). */
  'combo:changed': { count: number; mult: number; max: number; lost: boolean };
  'bar:changed': { progress: number; required: number; blocked: boolean };
  'egg:dropped': { egg: Egg };
  'egg:cracked': { egg: Egg };
  'cat:revealed': {
    egg: Egg;
    catId: string;
    rarity: RarityId;
    variant: VariantId;
    money: Decimal;
    /** Primera vez que se descubre este gato (banner "¡NUEVO!"). */
    isNew: boolean;
    /** Primera vez que se ve este gato en esta variante (dorado/holo). */
    isNewVariant: boolean;
  };
  'money:changed': { money: Decimal; delta: Decimal };
  'mom:levelUp': { level: number };
  /** Se compraron `count` niveles de una mejora; `level` es el nivel nuevo. */
  'upgrade:bought': { id: string; level: number; count: number };
  'ability:bought': { id: string };
  'ability:used': { id: string };
  /** Terminó la espera de una habilidad: se puede volver a usar. */
  'ability:ready': { id: string };
  'buff:started': { buff: Buff };
  'buff:ended': { buff: Buff };
  /** Se cargó o importó otra partida: la presentación debe reconstruirse desde el estado. */
  'state:replaced': Record<string, never>;
}

type Handler<P> = (payload: P) => void;

export class EventBus<Events extends object> {
  private handlers = new Map<keyof Events, Set<Handler<never>>>();

  /** Escucha un evento. Devuelve una función para dejar de escuchar. */
  on<K extends keyof Events>(type: K, handler: Handler<Events[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(handler as Handler<never>);
    return () => this.off(type, handler);
  }

  off<K extends keyof Events>(type: K, handler: Handler<Events[K]>): void {
    this.handlers.get(type)?.delete(handler as Handler<never>);
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    const set = this.handlers.get(type);
    if (!set) return;
    // Copia: un handler puede desuscribirse mientras se recorre la lista.
    for (const handler of [...set]) (handler as Handler<Events[K]>)(payload);
  }

  /** Quita todos los handlers (útil al reiniciar escenas o en tests). */
  clear(): void {
    this.handlers.clear();
  }
}
