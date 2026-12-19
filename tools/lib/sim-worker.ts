/**
 * Corre varias partidas del simulador a la vez, cada una en un hilo del procesador (worker). Los
 * resultados son los mismos que en serie: cada partida depende solo de su semilla.
 *
 * Entre hilos viajan textos: los `Decimal` se marcan al salir y se rearman al llegar.
 */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import Decimal from 'break_eternity.js';
import { simulate, type SimOptions, type SimResult } from './sim.ts';

type Job = Partial<SimOptions> & { seed: number };

const DECIMAL_TAG = '$decimal';

function pack(value: unknown): string {
  return JSON.stringify(value, function (this: Record<string, unknown>, key, plain: unknown) {
    // `plain` ya pasó por Decimal.toJSON (es un texto): el original está en `this`.
    const raw = this[key];
    return raw instanceof Decimal ? { [DECIMAL_TAG]: raw.toString() } : plain;
  });
}

function unpack(text: string): SimResult {
  return JSON.parse(text, (_key, value: unknown) =>
    typeof value === 'object' && value !== null && DECIMAL_TAG in value
      ? new Decimal(String(value[DECIMAL_TAG]))
      : value,
  ) as SimResult;
}

/** La mitad de los núcleos: rápido, y la compu sigue usable. */
const WORKERS = Math.max(1, Math.floor(availableParallelism() / 2));

export async function simulateAll(jobs: readonly Job[]): Promise<SimResult[]> {
  const results = new Array<SimResult>(jobs.length);
  let next = 0;
  const runWorker = (): Promise<void> =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: 'sim' });
      let current = -1;
      const give = (): void => {
        current = next++;
        if (current < jobs.length) worker.postMessage(jobs[current]);
        else void worker.terminate().then(() => resolve());
      };
      worker.on('message', (text: string) => {
        results[current] = unpack(text);
        give();
      });
      worker.on('error', reject);
      give();
    });
  await Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, runWorker));
  return results;
}

if (!isMainThread && workerData === 'sim') {
  parentPort?.on('message', (job: Job) => {
    const result = simulate(job);
    parentPort?.postMessage(pack({ ...result, final: { state: result.final.state } }));
  });
}
