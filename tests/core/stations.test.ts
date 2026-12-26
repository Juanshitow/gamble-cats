import { describe, expect, it } from 'vitest';
import { createGame, type GameCore } from '../../src/core/game';
import { isLoungeOpen, isStationOwned, stationStatus } from '../../src/core/minigames/stations';
import { createRng } from '../../src/core/rng';
import { createInitialState } from '../../src/core/state';
import { LOUNGE_STATIONS, TABLES, isTableId } from '../../src/data/minigames';
import { getVip } from '../../src/data/vip';

function newGame(vip: Record<string, number> = {}): GameCore {
  const state = createInitialState('es');
  state.vip = vip;
  return createGame(state, createRng(1));
}

describe('Sala VIP', () => {
  it('todas las mesas del juego tienen su lugar', () => {
    for (const { id } of TABLES) expect(LOUNGE_STATIONS).toContain(id);
    expect(new Set(LOUNGE_STATIONS).size).toBe(LOUNGE_STATIONS.length);
  });

  it('está cerrada hasta la primera mesa; las que faltan muestran su precio en fichas', () => {
    const game = newGame();
    expect(isLoungeOpen(game)).toBe(false);
    expect(stationStatus(game, 'slots')).toEqual({
      kind: 'locked',
      cost: getVip('slots_table')!.baseCost,
    });
    expect(isLoungeOpen(newGame({ scratch_table: 1 }))).toBe(true);
  });

  it('las mesas que no llegaron se ven tapadas, aunque la sala esté abierta', () => {
    const game = newGame({ scratch_table: 1 });
    for (const id of LOUNGE_STATIONS) {
      if (isTableId(id)) continue;
      const status = stationStatus(game, id);
      expect(status).toEqual({ kind: 'soon' });
      expect(isStationOwned(status)).toBe(false);
    }
  });

  it('lista, esperando y con una jugada gratis (que se puede usar sin esperar)', () => {
    const game = newGame({ scratch_table: 1 });
    expect(stationStatus(game, 'scratch')).toEqual({ kind: 'ready', free: false });
    game.state.tables.scratch = { cooldownMs: 42_000, totalMs: 60_000 };
    expect(stationStatus(game, 'scratch')).toEqual({ kind: 'waiting', waitMs: 42_000 });
    expect(isStationOwned(stationStatus(game, 'scratch'))).toBe(true);
    game.state.freePlays.scratch = 1;
    expect(stationStatus(game, 'scratch')).toEqual({ kind: 'ready', free: true });
  });
});
