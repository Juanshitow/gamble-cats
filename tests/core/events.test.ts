import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';

interface TestEvents {
  ping: { n: number };
  pong: { s: string };
}

describe('EventBus', () => {
  it('entrega el payload a quien escucha ese evento y a nadie más', () => {
    const bus = new EventBus<TestEvents>();
    const ping = vi.fn();
    const pong = vi.fn();
    bus.on('ping', ping);
    bus.on('pong', pong);
    bus.emit('ping', { n: 3 });
    expect(ping).toHaveBeenCalledWith({ n: 3 });
    expect(pong).not.toHaveBeenCalled();
  });

  it('on() devuelve una función para dejar de escuchar', () => {
    const bus = new EventBus<TestEvents>();
    const fn = vi.fn();
    const off = bus.on('ping', fn);
    off();
    bus.emit('ping', { n: 1 });
    expect(fn).not.toHaveBeenCalled();
  });

  it('un handler puede desuscribirse mientras se emite sin saltarse a los demás', () => {
    const bus = new EventBus<TestEvents>();
    const second = vi.fn();
    const off = bus.on('ping', () => off());
    bus.on('ping', second);
    bus.emit('ping', { n: 1 });
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('clear() quita todo', () => {
    const bus = new EventBus<TestEvents>();
    const fn = vi.fn();
    bus.on('ping', fn);
    bus.clear();
    bus.emit('ping', { n: 1 });
    expect(fn).not.toHaveBeenCalled();
  });
});
