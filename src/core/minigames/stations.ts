/**
 * Cómo está cada mesa de la Sala VIP (docs/GDD.md §8). Lo usan la puerta del escenario (sus cinco
 * luces) y la sala (focos, relojes, candados), para que siempre digan lo mismo.
 */
import { getTable, isTableId, LOUNGE_STATIONS, type StationId } from '../../data/minigames';
import { getVip } from '../../data/vip';
import type { GameCore } from '../game';

export type StationStatus =
  /** Todavía no está en el juego (llega en otra actualización). */
  | { kind: 'soon' }
  /** Se compra con fichas en el Árbol Cósmico. */
  | { kind: 'locked'; cost: number }
  /** Se puede jugar ya. `free`: la casa te regala la jugada. */
  | { kind: 'ready'; free: boolean }
  | { kind: 'waiting'; waitMs: number };

type TableView = Pick<GameCore, 'tableStatus'>;

export function stationStatus(core: TableView, id: StationId): StationStatus {
  if (!isTableId(id)) return { kind: 'soon' };
  const status = core.tableStatus(id);
  if (!status.unlocked) return { kind: 'locked', cost: getVip(getTable(id).vip)?.baseCost ?? 0 };
  if (status.freePlays > 0) return { kind: 'ready', free: true };
  if (status.waitMs > 0) return { kind: 'waiting', waitMs: status.waitMs };
  return { kind: 'ready', free: false };
}

export function isStationOwned(status: StationStatus): boolean {
  return status.kind === 'ready' || status.kind === 'waiting';
}

/** La Sala VIP abre sus cortinas con la primera mesa comprada. */
export function isLoungeOpen(core: TableView): boolean {
  return LOUNGE_STATIONS.some((id) => isStationOwned(stationStatus(core, id)));
}
