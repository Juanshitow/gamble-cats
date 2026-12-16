/**
 * `npm run sim`: corre el simulador de balance (tools/lib/sim.ts) con varias semillas y compara
 * con el ritmo objetivo del GDD §11.
 *
 * Opciones: --seeds=20 --cps=6 --minutes=150 --detail (compras y fotos de una partida).
 * Ejemplo: npm run sim -- --cps=4 --seeds=40
 */
import Decimal, { type DecimalSource } from 'break_eternity.js';
import { formatMoney } from '../src/core/format.ts';
import { RARITY_IDS, type RarityId } from '../src/data/rarities.ts';
import { DEFAULT_ROLL_OPTIONS } from '../src/core/rarity.ts';
import {
  DEFAULT_SIM,
  MILESTONE_KEYS,
  expectedShareByRarity,
  simulate,
  type Milestones,
  type SimResult,
} from './lib/sim.ts';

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

/** Objetivos del GDD §11 en segundos: [mínimo, máximo]. */
const TARGETS: Record<keyof Milestones, { label: string; min: number; max: number; text: string }> =
  {
    firstEgg: { label: 'Primer huevo', min: 0, max: 10, text: '< 10 s' },
    firstUpgrade: { label: 'Primera mejora', min: 0, max: 30, text: '< 30 s' },
    firstEpic: { label: 'Primer Épico', min: 180, max: 360, text: '3–6 min' },
    firstAbility: { label: 'Primera habilidad (Hora Feliz)', min: 480, max: 720, text: '8–12 min' },
    rebirthReady: { label: 'Primer Renacer disponible', min: 1200, max: 1800, text: '20–30 min' },
    firstMythic: { label: 'Primer Mítico', min: 3600, max: 7200, text: '1–2 h' },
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
const results: SimResult[] = [];
for (let seed = 1; seed <= seeds; seed++) results.push(simulate({ seed, cps, minutes }));
const elapsed = ((performance.now() - started) / 1000).toFixed(1);

console.log(
  `\nSimulación: ${seeds} partidas · ${cps} clicks/s · ${minutes} min de juego (${elapsed} s)\n`,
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
console.log(`${pad('Segundo Renacer', 32)}${pad('15–20 min', 11)}(se mide en el Hito 7)`);

// ---- Fotos a lo largo de la partida (medianas) ------------------------------------------------
console.log(`\nA lo largo de la partida (mediana de las ${seeds}):`);
console.log(
  `${pad('min', 6)}${pad('Mamá', 7)}${pad('dinero', 12)}${pad('ingreso/min', 14)}${pad('niveles', 9)}${pad('suerte', 8)}${pad('huevos', 8)}${pad('huevos/min', 11)}${pad('clicks/huevo', 14)}fichas`,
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
    `${pad(String(snaps[0]!.minute), 6)}${pad(`Nv.${med((s) => s.momLevel) + 1}`, 7)}${pad(money(medD((s) => s.money)), 12)}${pad(money(medD((s) => s.incomePerMin)), 14)}${pad(String(med((s) => s.upgradeLevels)), 9)}${pad(String(med((s) => s.luck)), 8)}${pad(String(med((s) => s.eggsOpened)), 8)}${pad(med((s) => s.eggsPerMin).toFixed(0), 11)}${pad(med((s) => s.clicksPerEgg).toFixed(1), 14)}${med((s) => s.chips)}`,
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
  for (const p of r.purchases.slice(0, 60)) {
    console.log(`  ${pad(time(p.t), 10)} ${pad(p.id, 14)} → nivel ${p.level}`);
  }
  const levels = Object.entries(r.final.state.upgrades)
    .map(([id, lv]) => `${id} ${lv}`)
    .join(' · ');
  console.log(`\nAl final: ${levels}`);
  console.log(`Habilidades: ${Object.keys(r.final.state.abilities).join(', ') || '—'}`);
}
console.log('');
