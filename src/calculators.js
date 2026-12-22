// Calculadoras de treino (funções puras).
import { MAX_REPS_1RM, oneRepMax } from './progress.js';

/** Aceita vírgula ou ponto. null se não for um número de 0 a 1000. */
export function parseNumber(text) {
  const n = Number(String(text ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= 1000 ? n : null;
}

/** Carga estimada para 1 a 12 repetições, pela mesma fórmula do 1RM (Epley). */
export function repTable(oneRm) {
  return Array.from({ length: MAX_REPS_1RM }, (_, i) => {
    const reps = i + 1;
    const share = reps === 1 ? 1 : 1 / (1 + reps / 30);
    return { reps, share, kg: oneRm * share };
  });
}

/** null se a série não serve para estimar. */
export const estimate = (kg, reps) => (kg && Number.isInteger(reps) ? oneRepMax({ kg, reps }) : null);

export const BARS = [20, 15, 10, 8, 6];
export const PLATES = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5];
const UNIT = 0.25;
const MAX_KG = 600;

/**
 * Anilhas de cada lado da barra para chegar o mais perto possível da carga, com o menor número de anilhas.
 * Testa todas as somas em vez de pegar sempre a maior: com anilhas de 20 e 15, 30 por lado são duas de 15.
 */
export function loadBar(target, bar, plates) {
  if (!target || target > MAX_KG) return null;
  const side = Math.max(0, (target - bar) / 2);
  const units = plates.map(p => p / UNIT);
  const limit = Math.ceil(side / UNIT) + Math.max(0, ...units);
  const best = [{ count: 0, last: -1 }];
  for (let n = 1; n <= limit; n++) {
    best[n] = null;
    units.forEach((u, i) => {
      const from = n >= u ? best[n - u] : null;
      if (from && (!best[n] || from.count + 1 < best[n].count)) best[n] = { count: from.count + 1, last: i };
    });
  }
  let pick = 0;
  for (let n = 1; n <= limit; n++) {
    if (best[n] && Math.abs(n * UNIT - side) < Math.abs(pick * UNIT - side) - 1e-9) pick = n;
  }
  const list = [];
  for (let n = pick; n > 0; n -= units[best[n].last]) list.push(plates[best[n].last]);
  const total = bar + 2 * pick * UNIT;
  return { side: list.sort((a, b) => b - a), total, exact: Math.abs(total - target) < 1e-9 };
}

/** A sequência padrão do Hevy: 40% × 5, 60% × 5 e 80% × 3. */
const WARMUP = [[0.4, 5], [0.6, 5], [0.8, 3]];

/** Séries de aquecimento, arredondadas para o passo de carga. Tira as repetidas e as que chegam à carga de trabalho. */
export function warmup(kg, step) {
  const seen = new Set();
  return WARMUP.map(([share, reps]) => ({ share, reps, kg: Math.round((kg * share) / step) * step }))
    .filter(s => s.kg > 0 && s.kg < kg && !seen.has(s.kg) && seen.add(s.kg));
}
