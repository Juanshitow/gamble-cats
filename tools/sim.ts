/**
 * `npm run sim`: corre el simulador de balance (tools/lib/sim.ts) con varias semillas y compara
 * con el ritmo objetivo del GDD §11.
 *
 * Opciones: --seeds=20 --cps=4.5 --minutes=60 --rebirths=3 --detail (compras de una partida)
 * --casino=0.25 (juega al Rasca y Gana apostando el 25% de su dinero; sin esto no juega).
 * Ejemplo: npm run sim -- --cps=6 --seeds=40
 */
import Decimal, { type DecimalSource } from 'break_eternity.js';
import { formatMoney } from '../src/core/format.ts';
import { NOTES } from '../src/data/debt.ts';
import { RARITY_IDS, type RarityId } from '../src/data/rarities.ts';
import { DEFAULT_ROLL_OPTIONS } from '../src/core/rarity.ts';
import {
  DEFAULT_SIM,
  MILESTONE_KEYS,
  MONEY_SOURCES,
  SOURCE_GROUPS,
  expectedShareByRarity,
  type Milestones,
  type MoneySource,
  type SimResult,
} from './lib/sim.ts';
import { simulateAll } from './lib/sim-worker.ts';

function arg(name: string, fallback: number): number {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  const value = hit ? Number(hit.split('=')[1]) : fallback;
  if (!Number.isFinite(value) || value <= 0) throw new Error(`--${name} inválido`);
  return value;
}

const seeds = arg('seeds', 20);
const cps = arg('cps', DEFAULT_SIM.cps);
const minutes = arg('minutes', DEFAULT_SIM.minutes);
const detail = process.argv.includes('--detail');
// --rebirths=0: nunca renace (como antes del Hito 7).
const rebirths = process.argv.includes('--rebirths=0') ? 0 : arg('rebirths', DEFAULT_SIM.rebirths);

// Sin la opción, el simulado no pisa el casino.
const casino = process.argv.some((a) => a.startsWith('--casino=')) ? arg('casino', 0) : 0;

/** Objetivos del GDD §11 en segundos: [mínimo, máximo]. */
const TARGETS: Record<keyof Milestones, { label: string; min: number; max: number; text: string }> =
  {
    firstEgg: { label: 'Primer huevo', min: 0, max: 10, text: '< 10 s' },
    firstUpgrade: { label: 'Primera mejora', min: 0, max: 30, text: '< 30 s' },
    firstEpic: { label: 'Primer Épico', min: 180, max: 360, text: '3–6 min' },
    firstAbility: { label: 'Primera habilidad (Hora Feliz)', min: 180, max: 420, text: '3–7 min' },
    rebirthReady: { label: 'Primer Renacer disponible', min: 600, max: 960, text: '10–16 min' },
    secondRebirth: {
      label: 'Segundo Renacer (desde el 1º)',
      min: 420,
      max: 720,
      text: '7–12 min',
    },
    thirdRebirth: { label: 'Tercer Renacer (desde el 2º)', min: 360, max: 720, text: '6–12 min' },
    firstMythic: { label: 'Primer Mítico', min: 1800, max: 5400, text: '30–90 min' },
  };

const money = (v: DecimalSource): string => formatMoney(v, { lang: 'es', notation: 'short' });

function time(sec: number | null): string {
  if (sec === null) return '—';
  if (sec < 60) return `${sec.toFixed(1)} s`;
  if (sec < 3600) return `${(sec / 60).toFixed(1)} min`;
  return `${(sec / 3600).toFixed(2)} h`;
}

function quantile(sorted: number[], q: number): number {
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
  return sorted[i] as number;
}

function pad(text: string, width: number): string {
  return text.length >= width ? text : text + ' '.repeat(width - text.length);
}

const started = performance.now();
const results = await simulateAll(
  Array.from({ length: seeds }, (_, i) => ({ seed: i + 1, cps, minutes, rebirths, casino })),
);
const elapsed = ((performance.now() - started) / 1000).toFixed(1);

console.log(
  `\nSimulación: ${seeds} partidas · ${cps} clicks/s · ${minutes} min de juego · hasta ${rebirths} renaceres (${elapsed} s)\n`,
);
console.log(
  `${pad('Momento', 32)}${pad('Objetivo', 11)}${pad('Mediana', 11)}${pad('p10 – p90', 22)}Llegó`,
);
for (const key of MILESTONE_KEYS) {
  const target = TARGETS[key];
  const reached = results.map((r) => r.milestones[key]).filter((v): v is number => v !== null);
  reached.sort((a, b) => a - b);
  // Las partidas que no llegaron cuentan como "infinito" para la mediana.
  const all = [...reached, ...Array<number>(seeds - reached.length).fill(Infinity)];
  const median = quantile(all, 0.5);
  const ok = median >= target.min && median <= target.max;
  const range = `${time(Number.isFinite(quantile(all, 0.1)) ? quantile(all, 0.1) : null)} – ${time(Number.isFinite(quantile(all, 0.9)) ? quantile(all, 0.9) : null)}`;
  console.log(
    `${pad(target.label, 32)}${pad(target.text, 11)}${pad(time(Number.isFinite(median) ? median : null), 11)}${pad(range, 22)}${reached.length}/${seeds}  ${ok ? '✅' : '❌'}`,
  );
}

// ---- Cada partida hasta su renacer (medianas) ----------------------------------------------
if (rebirths > 0) {
  console.log(`\nCada partida hasta su renacer (mediana de las que llegaron):`);
  console.log(
    `${pad('partida', 10)}${pad('duró', 11)}${pad('fichas', 9)}${pad('huevos', 9)}VIP comprado al terminar (partida 1)`,
  );
  for (let i = 0; i < rebirths; i++) {
    const done = results.map((r) => r.runs[i]).filter((x) => x !== undefined);
    if (done.length === 0) break;
    const med = (f: (x: (typeof done)[number]) => number): number =>
      quantile(
        done.map(f).sort((a, b) => a - b),
        0.5,
      );
    const vip = results[0]!.purchases
      .filter((p) => p.vip === i + 1)
      .map((p) => `${p.id} ${p.level}`)
      .join(' · ');
    console.log(
      `${pad(String(i + 1), 10)}${pad(time(med((x) => x.seconds)), 11)}${pad(String(med((x) => x.chips)), 9)}${pad(String(med((x) => x.eggsOpened)), 9)}${vip || '—'}  (${done.length}/${seeds})`,
    );
  }
}

// ---- La deuda (GDD §12b) -----------------------------------------------------------------------
/** Cuándo se espera terminar cada pagaré (min). El último, a las 2–3 horas: pide `--minutes=200`. */
const NOTE_TARGETS = ['10–15', '~30', '~60', '~100', '120–180'] as const;
console.log('\nLa deuda (mediana de cuándo se paga cada pagaré):');
NOTES.forEach((note, i) => {
  const times = results.map((r) => r.notes[i]?.t ?? Infinity).sort((a, b) => a - b);
  const done = times.filter(Number.isFinite).length;
  const at = (q: number): string => {
    const v = quantile(times, q);
    return time(Number.isFinite(v) ? v : null);
  };
  console.log(
    `  pagaré ${i + 1}: ${pad(money(note.amount), 10)}objetivo ${pad(`${NOTE_TARGETS[i] ?? '—'} min`, 13)}${pad(at(0.5), 11)}${pad(`${at(0.1)} – ${at(0.9)}`, 22)}${done}/${seeds}`,
  );
});

// ---- ¿Avanza el que juega? ---------------------------------------------------------------------
/** Objetivos del GDD §11 para la primera partida. */
const PLAY_SHARE_MIN = 0.55;
const EVENT_SHARE_MAX = 0.25;
const MAX_GAP_SEC = 60;
if (rebirths > 0) {
  const SOURCE_NAMES: Record<MoneySource, string> = {
    eggs: 'huevos',
    fat: 'huevos gordos',
    newCats: 'gatos nuevos',
    gifts: 'regalos de nivel',
    happyHour: 'Hora Feliz',
    eggRain: 'Lluvia',
    frenzy: 'Frenesí',
    furious: 'Click Furioso',
    loot: 'Botín',
    eventEggs: 'huevos de premio',
    casino: 'casino',
  };
  console.log('\nDe dónde sale el dinero de cada partida (promedio):');
  for (let i = 0; i < rebirths; i++) {
    const done = results.map((r) => r.runs[i]).filter((x) => x !== undefined);
    if (done.length === 0) break;
    const shareOf = (id: MoneySource): number =>
      done.reduce((sum, run) => {
        const all = MONEY_SOURCES.reduce((t, s) => t + run.sources[s], 0);
        return sum + (all > 0 ? run.sources[id] / all : 0);
      }, 0) / done.length;
    const group = (ids: readonly MoneySource[]): number =>
      ids.reduce((sum, id) => sum + shareOf(id), 0);
    const play = group(SOURCE_GROUPS.play);
    const events = group(SOURCE_GROUPS.events);
    const gap = quantile(
      done.map((x) => x.longestGap).sort((a, b) => a - b),
      0.5,
    );
    const buys = quantile(
      done.map((x) => x.purchases).sort((a, b) => a - b),
      0.5,
    );
    const ok = (good: boolean): string => (i > 0 ? '' : good ? ' ✅' : ' ❌');
    const p = (x: number): string => `${(x * 100).toFixed(0)}%`;
    console.log(
      `  partida ${i + 1}: jugar ${p(play)}${ok(play >= PLAY_SHARE_MIN)} · habilidades ${p(group(SOURCE_GROUPS.abilities))} · ` +
        `eventos ${p(events)}${ok(events <= EVENT_SHARE_MAX)} · casino ${p(group(SOURCE_GROUPS.casino))} · ` +
        `espera más larga sin comprar ${time(gap)}${ok(gap <= MAX_GAP_SEC)} · ${buys} compras`,
    );
    const parts = MONEY_SOURCES.filter((id) => shareOf(id) >= 0.005);
    console.log(`     ${parts.map((id) => `${SOURCE_NAMES[id]} ${p(shareOf(id))}`).join(' · ')}`);
  }
}

// ---- Casino ------------------------------------------------------------------------------------
if (casino > 0) {
  const sum = (f: (r: SimResult) => Decimal): Decimal =>
    results.reduce((a, r) => a.add(f(r)), new Decimal(0));
  const plays = results.map((r) => r.casino.plays).sort((a, b) => a - b);
  const share = results
    .map((r) => r.casino.paid.sub(r.casino.staked).div(r.final.state.stats.moneyEarned).toNumber())
    .sort((a, b) => a - b);
  console.log(
    `\nCasino (apuesta ${casino * 100}% cada vez): ${quantile(plays, 0.5)} jugadas por partida (mediana) · ` +
      `pagó ${money(sum((r) => r.casino.paid))} de ${money(sum((r) => r.casino.staked))} apostados · ` +
      `ganancia neta / dinero total: ${(quantile(share, 0.5) * 100).toFixed(1)}% ` +
      `(p10 ${(quantile(share, 0.1) * 100).toFixed(1)}%, p90 ${(quantile(share, 0.9) * 100).toFixed(1)}%)`,
  );
}

// ---- Fotos a lo largo de la partida (medianas) ------------------------------------------------
console.log(`\nA lo largo de la partida (mediana de las ${seeds}):`);
console.log(
  `${pad('min', 6)}${pad('part.', 7)}${pad('Mamá', 7)}${pad('dinero', 12)}${pad('ingreso/min', 14)}${pad('niveles', 9)}${pad('suerte', 8)}${pad('huevos', 8)}${pad('huevos/min', 11)}${pad('clicks/huevo', 14)}fichas`,
);
const snapCount = Math.min(...results.map((r) => r.snapshots.length));
for (let i = 0; i < snapCount; i++) {
  const snaps = results.map((r) => r.snapshots[i]!);
  const med = (f: (s: (typeof snaps)[number]) => number): number =>
    quantile(
      snaps.map(f).sort((a, b) => a - b),
      0.5,
    );
  const medD = (f: (s: (typeof snaps)[number]) => Decimal): Decimal => {
    const sorted = snaps.map(f).sort((a, b) => a.cmp(b));
    return sorted[Math.floor(sorted.length / 2)] as Decimal;
  };
  console.log(
    `${pad(String(snaps[0]!.minute), 6)}${pad(String(med((s) => s.run)), 7)}${pad(`Nv.${med((s) => s.momLevel) + 1}`, 7)}${pad(money(medD((s) => s.money)), 12)}${pad(money(medD((s) => s.incomePerMin)), 14)}${pad(String(med((s) => s.upgradeLevels)), 9)}${pad(String(med((s) => s.luck)), 8)}${pad(String(med((s) => s.eggsOpened)), 8)}${pad(med((s) => s.eggsPerMin).toFixed(0), 11)}${pad(med((s) => s.clicksPerEgg).toFixed(1), 14)}${med((s) => s.chips)}`,
  );
}

// ---- De dónde sale el dinero ---------------------------------------------------------------
const share = (pick: (r: SimResult) => Record<RarityId, Decimal>): Record<RarityId, number> => {
  const sums = Object.fromEntries(RARITY_IDS.map((id) => [id, new Decimal(0)])) as Record<
    RarityId,
    Decimal
  >;
  for (const r of results) for (const id of RARITY_IDS) sums[id] = sums[id].add(pick(r)[id]);
  const total = RARITY_IDS.reduce((t, id) => t.add(sums[id]), new Decimal(0));
  return Object.fromEntries(
    RARITY_IDS.map((id) => [id, total.gt(0) ? sums[id].div(total).toNumber() : 0]),
  ) as Record<RarityId, number>;
};
const theory = expectedShareByRarity(DEFAULT_ROLL_OPTIONS);
const early = share((r) => r.moneyByRarity.early);
const total = share((r) => r.moneyByRarity.total);
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
console.log('\nDe dónde sale el dinero (aporte de cada rareza):');
console.log(`${pad('rareza', 12)}${pad('teórico (sin suerte)', 22)}${pad('0–30 min', 11)}total`);
for (const id of RARITY_IDS) {
  console.log(
    `${pad(id, 12)}${pad(pct(theory[id]), 22)}${pad(pct(early[id]), 11)}${pct(total[id])}`,
  );
}

// ---- Detalle de una partida ----------------------------------------------------------------
if (detail) {
  const r = results[0]!;
  console.log('\nCompras de la partida 1 (las primeras 60):');
  for (const p of r.purchases.filter((x) => !x.vip).slice(0, 60)) {
    console.log(`  ${pad(time(p.t), 10)} ${pad(p.id, 14)} → nivel ${p.level}`);
  }
  console.log('\nÁrbol Cósmico de la partida 1:');
  for (const p of r.purchases.filter((x) => x.vip)) {
    console.log(`  ${pad(time(p.t), 10)} ${pad(p.id, 14)} → nivel ${p.level}`);
  }
  console.log(`Fichas sin gastar al final: ${r.final.state.chips}`);
  const levels = Object.entries(r.final.state.upgrades)
    .map(([id, lv]) => `${id} ${lv}`)
    .join(' · ');
  console.log(`\nAl final: ${levels}`);
  console.log(`Habilidades: ${Object.keys(r.final.state.abilities).join(', ') || '—'}`);
}
console.log('');
