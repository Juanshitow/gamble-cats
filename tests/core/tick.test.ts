import { describe, expect, it } from 'vitest';
import { MAX_TICK_MS } from '../../src/core/economy';
import type { AbilityState, Buff } from '../../src/core/state';
import {
  accrueAutoClicks,
  advanceBuffs,
  advanceCooldowns,
  clampTick,
  comboAfterClick,
  comboExpired,
} from '../../src/core/tick';

describe('el paso del tiempo', () => {
  it('un salto grande (volver a la pestaña) se recorta: no hay progreso offline', () => {
    expect(clampTick(16)).toBe(16);
    expect(clampTick(3_600_000)).toBe(MAX_TICK_MS);
    expect(clampTick(-5)).toBe(0);
    expect(clampTick(Number.NaN)).toBe(0);
  });
});

describe('combo (GDD §2.1)', () => {
  it('rápido sube, en el medio se mantiene, tarde vuelve a 0', () => {
    expect(comboAfterClick(0, Infinity)).toBe(0);
    expect(comboAfterClick(3, 200)).toBe(4);
    expect(comboAfterClick(3, 599)).toBe(4);
    expect(comboAfterClick(3, 600)).toBe(3);
    expect(comboAfterClick(3, 1500)).toBe(3);
    expect(comboAfterClick(3, 1501)).toBe(0);
  });

  it('se pierde si pasan más de 1,5 s sin clickear', () => {
    expect(comboExpired(5, 1500)).toBe(false);
    expect(comboExpired(5, 1501)).toBe(true);
    expect(comboExpired(0, 9999)).toBe(false);
  });
});

describe('buffs y esperas', () => {
  it('los buffs pierden tiempo y se quitan al terminar', () => {
    const buffs: Buff[] = [
      { source: 'a', stat: 'money', mult: 7, msLeft: 100, durationMs: 30_000 },
      { source: 'b', stat: 'clickPower', mult: 77, msLeft: 5000, durationMs: 10_000 },
    ];
    const ended = advanceBuffs(buffs, 150);
    expect(ended.map((b) => b.source)).toEqual(['a']);
    expect(ended[0]?.msLeft).toBe(0);
    expect(buffs).toHaveLength(1);
    expect(buffs[0]?.msLeft).toBe(4850);
  });

  it('las habilidades avisan una sola vez cuando quedan listas', () => {
    const abilities: Record<string, AbilityState> = {
      happy_hour: { cooldownMs: 100 },
      egg_rain: { cooldownMs: 0 },
    };
    expect(advanceCooldowns(abilities, 60)).toEqual([]);
    expect(advanceCooldowns(abilities, 60)).toEqual(['happy_hour']);
    expect(abilities.happy_hour?.cooldownMs).toBe(0);
    expect(advanceCooldowns(abilities, 60)).toEqual([]);
  });
});

describe('clicks automáticos', () => {
  it('reparte los clicks por segundo y guarda la fracción para el siguiente paso', () => {
    let carry = 0;
    let clicks = 0;
    // 1,5 clicks/s durante 2 s en pasos de 16 ms ≈ 3 clicks.
    for (let t = 0; t < 2000; t += 16) {
      const r = accrueAutoClicks(carry, 1.5, 16);
      carry = r.carry;
      clicks += r.clicks;
    }
    expect(clicks).toBe(3);
  });

  it('sin Patita Mecánica no hay clicks ni fracción guardada', () => {
    expect(accrueAutoClicks(0.7, 0, 1000)).toEqual({ clicks: 0, carry: 0 });
  });

  it('la coma flotante no se come un click (0,1 × 10 = 1)', () => {
    let carry = 0;
    let clicks = 0;
    for (let i = 0; i < 10; i++) {
      const r = accrueAutoClicks(carry, 1, 100);
      carry = r.carry;
      clicks += r.clicks;
    }
    expect(clicks).toBe(1);
  });
});
