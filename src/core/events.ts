/**
 * Bus de eventos tipado: el core avisa lo que pasó ("cayó un huevo", "salió un gato") y la
 * presentación (las escenas de Phaser) escucha y anima. La lógica nunca espera a las animaciones.
 */
import type Decimal from 'break_eternity.js';
import type { DealerOffer } from '../data/events.ts';
import type { TableId } from '../data/minigames.ts';
import type { RarityId } from '../data/rarities.ts';
import type { VariantId } from '../data/variants.ts';
import type { RewardOutcome } from './rewards.ts';
import type { Buff, Egg } from './state.ts';

/** Lo que pagó una jugada en una mesa del casino. */
export interface TableResult {
  table: TableId;
  stake: Decimal;
  /** La puso la casa (jugada gratis del Crupier). */
  free: boolean;
  payout: Decimal;
}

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
  /** Empezó un buff. `refreshed`: ya había uno de la misma fuente y se reinició su duración. */
  'buff:started': { buff: Buff; refreshed: boolean };
  'buff:ended': { buff: Buff };
  /** Apareció una Ficha Dorada: hay que clickearla antes de `lifetimeMs`. */
  'chip:spawned': { id: number; lifetimeMs: number };
  /** La Ficha se fue sin que la clickearan. */
  'chip:expired': { id: number };
  /** Se clickeó la Ficha: `prize` es el id del premio (CHIP_PRIZES) y `outcome`, lo que dio. */
  'chip:collected': { id: number; prize: string; outcome: RewardOutcome };
  /**
   * El crupier empieza a cruzar el escenario: se lo puede clickear durante `visitMs`. `offer`: lo que
   * regala (un giro de la Rueda o una jugada en una de tus mesas).
   */
  'dealer:arrived': { id: number; visitMs: number; offer: DealerOffer };
  /** El crupier se fue: `accepted` si se aceptó su regalo. */
  'dealer:left': { id: number; accepted: boolean };
  /**
   * Van a caer `count` huevos de golpe (la presentación los escalona): el premio de un evento o el
   * regalo de Mamá al subir de nivel (que llega justo antes de su 'mom:levelUp').
   */
  'eggs:incoming': { count: number; source: 'event' | 'level' };
  /** Se ganó un giro gratis de la Rueda. */
  'wheel:spinGranted': { freeSpins: number };
  /** Se tiró la Rueda: salió la casilla `slice` (todavía sin cobrar: la rueda está girando). */
  'wheel:spun': { slice: number };
  /** Se cobró el premio de la casilla. */
  'wheel:claimed': { slice: number; prize: string; outcome: RewardOutcome };
  /** Se ganó una jugada gratis en una mesa del casino. */
  'table:freePlay': { table: TableId; freePlays: number };
  /** Se apostó en una mesa (el resultado ya está decidido: falta mostrarlo y cobrarlo). */
  'table:played': { table: TableId; stake: Decimal; free: boolean };
  /** Se cobró una jugada (`payout` 0 = no ganó nada). */
  'table:paid': TableResult;
  /** Terminó la espera de una mesa: se puede volver a jugar. */
  'table:ready': { table: TableId };
  /** Se renació: el canje dio `chips` fichas. Llega justo antes de 'state:replaced'. */
  'rebirth:done': { chips: number; rebirths: number };
  /** Se abonó `spent` a la deuda. `completed`: los pagarés que terminó (1–5) y sus fichas. */
  'debt:paid': { spent: Decimal; completed: readonly { note: number; chips: number }[] };
  /** Se vio el final por primera vez: la salida queda abierta y el Barón entra al Catdex. */
  'ending:seen': Record<string, never>;
  /** Se compró un nivel de una mejora VIP por `cost` fichas; `level` es el nivel nuevo. */
  'vip:bought': { id: string; level: number; cost: number };
  /** Logro nuevo. */
  'achievement:unlocked': { id: string };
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
