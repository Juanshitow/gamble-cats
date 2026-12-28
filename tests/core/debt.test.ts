import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { applyPayment, debtStatus, quotePayment } from '../../src/core/debt';
import { createGame } from '../../src/core/game';
import { rebirthState } from '../../src/core/rebirth';
import { createRng } from '../../src/core/rng';
import { deserializeState, erasedState, serializeState } from '../../src/core/save';
import { createInitialState, type GameState } from '../../src/core/state';
import { nextLesson } from '../../src/core/tutorial';
import { CATS } from '../../src/data/cats';
import { NOTES } from '../../src/data/debt';
import { DEBT_LESSON_EGGS, LESSON_IDS, NOTE_LESSONS } from '../../src/data/tutorial';

const amount = (i: number): Decimal => new Decimal(NOTES[i]?.amount ?? 0);
const game = (state: GameState = createInitialState('es')) => createGame(state, createRng(7));
const withMoney = (money: Decimal | number): GameState => {
  const s = createInitialState('es');
  s.money = new Decimal(money);
  return s;
};

describe('la deuda con el Barón', () => {
  it('cinco pagarés, cada uno al menos 5 veces más grande que el anterior; el último sin fichas', () => {
    expect(NOTES).toHaveLength(5);
    for (let i = 1; i < NOTES.length; i++) expect(amount(i).gte(amount(i - 1).mul(5))).toBe(true);
    expect(NOTES.map((n) => n.chips > 0)).toEqual([true, true, true, true, false]);
  });

  it('se abona de a partes, y lo abonado queda', () => {
    const core = game(withMoney(1000));
    expect(core.quotePayment(0.5).toNumber()).toBe(500);
    expect(core.payDebt(0.5)?.spent.toNumber()).toBe(500);
    expect(core.state.money.toNumber()).toBe(500);
    expect(core.debt()).toMatchObject({ notes: 0, clear: false });
    expect(core.debt().left.eq(amount(0).sub(500))).toBe(true);
  });

  it('el botón nunca cobra más de lo que falta del pagaré', () => {
    const s = withMoney(amount(0).mul(3));
    s.debt.paid = amount(0).sub(100);
    expect(quotePayment(s, 1).toNumber()).toBe(100);
    expect(quotePayment(s, 0.1).toNumber()).toBe(100);
  });

  it('terminar un pagaré paga sus fichas, avisa y pasa al siguiente', () => {
    const core = game(withMoney(amount(0).add(7)));
    const seen: unknown[] = [];
    core.events.on('debt:paid', (e) => seen.push(e.completed));
    core.payDebt(1);
    expect(seen).toEqual([[{ note: 1, chips: NOTES[0]?.chips }]]);
    expect(core.state.money.toNumber()).toBe(7);
    expect(core.state.chips).toBe(NOTES[0]?.chips);
    expect(core.state.stats.chipsEarned).toBe(NOTES[0]?.chips);
    expect(core.debt()).toMatchObject({ notes: 1, progress: 0 });
    expect(core.debt().amount.eq(amount(1))).toBe(true);
  });

  it('sin dinero no pasa nada', () => {
    const core = game();
    expect(core.payDebt(1)).toBeNull();
    expect(core.settleDebt()).toBeNull();
    expect(applyPayment(core.state.debt, new Decimal(-5)).spent.eq(0)).toBe(true);
  });

  it('antes de renacer se abona todo, aunque termine varios; al renacer no se pierde', () => {
    const s = withMoney(amount(0).add(amount(1)).add(1234));
    for (const cat of CATS) s.cats[cat.id] = 60;
    const core = game(s);
    expect(core.settleDebt()?.completed.map((c) => c.note)).toEqual([1, 2]);
    expect(core.state.money.toNumber()).toBe(0);
    expect(core.state.debt.paid.toNumber()).toBe(1234);
    const reborn = rebirthState(core.state)?.state;
    expect(reborn?.debt).toMatchObject({ notes: 2 });
    expect(reborn?.debt.paid.toNumber()).toBe(1234);
  });

  it('pagada entera: no queda nada que cobrar y lo que sobra es tuyo', () => {
    const s = withMoney(1e20);
    s.debt = { notes: 4, paid: new Decimal(0) };
    const core = game(s);
    core.settleDebt();
    expect(core.state.money.eq(new Decimal(1e20).sub(amount(4)))).toBe(true);
    expect(core.debt()).toMatchObject({ notes: 5, clear: true, progress: 1 });
    expect(debtStatus(core.state).left.toNumber()).toBe(0);
    expect(core.payDebt(1)).toBeNull();
  });
});

describe('la deuda en el guardado', () => {
  const load = (debt: unknown): GameState => {
    const file = JSON.parse(serializeState(createInitialState('es'), 0));
    file.state.debt = debt;
    return deserializeState(JSON.stringify(file));
  };

  it('va y vuelve', () => {
    const s = createInitialState('es');
    s.debt = { notes: 3, paid: new Decimal('123456789') };
    const back = deserializeState(serializeState(s, 0)).debt;
    expect(back.notes).toBe(3);
    expect(back.paid.toNumber()).toBe(123456789);
  });

  it('una partida de antes (v16) empieza debiendo todo', () => {
    const file = JSON.parse(serializeState(createInitialState('es'), 0));
    file.version = 16;
    delete file.state.debt;
    expect(deserializeState(JSON.stringify(file)).debt).toMatchObject({ notes: 0 });
  });

  it('un abono mayor que el pagaré se recorta sin darlo por terminado; de más de 5, pagada', () => {
    const over = load({ notes: 0, paid: amount(0).mul(50).toString() }).debt;
    expect(over.notes).toBe(0);
    expect(over.paid.lt(amount(0))).toBe(true);
    expect(load({ notes: 9, paid: '77' }).debt).toMatchObject({ notes: 5 });
    expect(() => load({ notes: 1, paid: 'mucho' })).toThrow();
    expect(() => load(undefined)).toThrow();
  });

  it('borrar la partida trae la deuda de vuelta', () => {
    const s = createInitialState('es');
    s.debt.notes = 4;
    expect(erasedState(s).debt.notes).toBe(0);
  });
});

describe('el final', () => {
  const paidOff = (): GameState => {
    const s = createInitialState('es');
    s.debt.notes = NOTES.length;
    return s;
  };

  it('solo cuenta con toda la deuda pagada, y avisa una sola vez', () => {
    const s = createInitialState('es');
    s.debt.notes = NOTES.length - 1;
    const early = game(s);
    early.finishEnding();
    expect(early.state.endingSeen).toBe(false);

    const core = game(paidOff());
    let told = 0;
    core.events.on('ending:seen', () => told++);
    core.finishEnding();
    core.finishEnding();
    expect(core.state.endingSeen).toBe(true);
    expect(told).toBe(1);
  });

  it('sobrevive al renacer y al guardado; al borrar la partida, no', () => {
    const s = paidOff();
    s.endingSeen = true;
    for (const cat of CATS) s.cats[cat.id] = 60;
    expect(rebirthState(s)?.state.endingSeen).toBe(true);
    expect(deserializeState(serializeState(s, 0)).endingSeen).toBe(true);
    expect(erasedState(s).endingSeen).toBe(false);
  });

  it('v18 → v19: quien ya había pagado todo todavía lo tiene por ver', () => {
    const file = JSON.parse(serializeState(paidOff(), 0));
    file.version = 18;
    delete file.state.endingSeen;
    const back = deserializeState(JSON.stringify(file));
    expect(back).toMatchObject({ endingSeen: false, debt: { notes: NOTES.length } });
  });
});

describe('las escenas del Barón', () => {
  it('el Crupier cuenta lo de la deuda después de unos huevos, salvo que ya hayas pagado algo', () => {
    const s = createInitialState('es');
    s.lessons = ['mom', 'egg', 'upgrade'];
    s.stats.eggsOpened = DEBT_LESSON_EGGS - 1;
    expect(nextLesson(s, 'stage')).toBeNull();
    s.stats.eggsOpened = DEBT_LESSON_EGGS;
    expect(nextLesson(s, 'stage')?.id).toBe('debt');
    s.debt.paid = new Decimal(1);
    expect(nextLesson(s, 'stage')).toBeNull();
  });

  it('cada pagaré terminado trae la suya, en orden y una sola vez', () => {
    const s = createInitialState('es');
    s.lessons = LESSON_IDS.filter((id) => !(NOTE_LESSONS as readonly string[]).includes(id));
    expect(nextLesson(s, 'stage')).toBeNull();
    s.debt.notes = 2;
    expect(nextLesson(s, 'stage')?.id).toBe('note1');
    s.lessons.push('note1');
    expect(nextLesson(s, 'stage')?.id).toBe('note2');
    s.lessons.push('note2');
    expect(nextLesson(s, 'stage')).toBeNull();
  });
});
