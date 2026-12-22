// Evolução e recordes por exercício (funções puras).
import { isAssisted, workSets } from './stats.js';

export { isAssisted };

export const MAX_REPS_1RM = 12;

/**
 * 1RM estimado pela fórmula de Epley: carga × (1 + repetições / 30).
 * Acima de 12 repetições a estimativa fica pouco confiável, então não é calculada.
 */
export function oneRepMax(set) {
  if (!set.kg || !set.reps || set.reps > MAX_REPS_1RM) return null;
  return set.reps === 1 ? set.kg : set.kg * (1 + set.reps / 30);
}

const maxOf = values => {
  const valid = values.filter(v => v != null);
  return valid.length ? Math.max(...valid) : null;
};

/** Map nome → lista, por data, com o resumo do exercício em cada treino. Espera os treinos em ordem de data. */
export function exerciseHistory(sessions) {
  const all = new Map();
  for (const session of sessions) {
    const inSession = new Map();
    for (const exercise of session.exercises) {
      const sets = workSets(exercise);
      if (sets.length) inSession.set(exercise.name, [...(inSession.get(exercise.name) ?? []), ...sets]);
    }
    for (const [name, sets] of inSession) {
      const kg = maxOf(sets.map(s => s.kg || null));
      const entry = {
        date: session.date, start: session.start, title: session.title, sets, kg,
        reps: maxOf(sets.map(s => s.reps)),
        oneRm: isAssisted(name) ? null : maxOf(sets.map(oneRepMax)),
        volume: isAssisted(name) ? 0 : sets.reduce((n, s) => n + (s.kg ?? 0) * (s.reps ?? 0), 0),
        // Repetições na maior carga do dia
        repsAtTop: maxOf(sets.filter(s => (s.kg || null) === kg).map(s => s.reps)),
      };
      all.set(name, [...(all.get(name) ?? []), entry]);
    }
  }
  return all;
}

/** Medida de desempenho: 1RM estimado; sem carga nenhuma, as repetições. */
export function score(entry) {
  return entry.oneRm ?? (entry.kg ? null : entry.reps);
}

/**
 * Evolução na medida que combina com o último treino: 1RM estimado se teve carga, repetições se não teve.
 * Treinos sem essa medida, como um leve de 15 repetições, são pulados em vez de apagar a evolução.
 */
export function trend(entries) {
  const key = entries.at(-1).kg ? 'oneRm' : 'reps';
  const list = entries.filter(e => (key === 'oneRm' ? e.oneRm : !e.kg && e.reps));
  const values = list.map(e => e[key]);
  return { values, pct: list.length > 1 ? (values.at(-1) / values[0] - 1) * 100 : null, since: list[0]?.date ?? null };
}

/** Melhores marcas de um exercício, com o treino em que aconteceram pela primeira vez. */
export function bests(entries) {
  const best = key => entries.reduce((top, e) => (e[key] && (!top || e[key] > top[key]) ? e : top), null);
  return { kg: best('kg'), oneRm: best('oneRm'), volume: best('volume'), reps: best('reps') };
}

/** Série com mais carga × repetições. */
export function bestSet(entries) {
  let best = null;
  for (const e of entries) for (const s of e.sets) {
    const volume = (s.kg ?? 0) * (s.reps ?? 0);
    if (volume > (best?.volume ?? 0)) best = { volume, set: s, date: e.date };
  }
  return best;
}

/** Treino com mais repetições somadas. */
export function mostSessionReps(entries) {
  return entries.reduce((best, e) => {
    const total = e.sets.reduce((n, s) => n + (s.reps ?? 0), 0);
    return total > (best?.total ?? 0) ? { total, date: e.date } : best;
  }, null);
}

/** Maior carga já levantada em cada número de repetições, com a data da primeira vez. */
export function repRecords(entries) {
  const top = new Map();
  for (const e of entries) for (const s of e.sets) {
    if (s.kg > 0 && s.reps > 0 && !(top.get(s.reps)?.kg >= s.kg)) top.set(s.reps, { reps: s.reps, kg: s.kg, date: e.date });
  }
  return [...top.values()].sort((a, b) => a.reps - b.reps);
}

/**
 * Quando um exercício superou a própria marca. A primeira vez é o ponto de partida, não recorde.
 * Um registro por exercício e treino, na ordem: carga, 1RM estimado, repetições (sem carga, ou com a
 * maior carga já usada quando o 1RM não é calculado).
 */
export function records(history) {
  const out = [];
  for (const [name, entries] of history) {
    if (isAssisted(name)) continue;
    const top = { kg: null, oneRm: null, reps: null, repsAtKg: null };
    entries.forEach((e, i) => {
      const beat = key => i > 0 && e[key] != null && top[key] != null && e[key] > top[key] + 1e-9;
      const sameLoad = e.kg && e.kg === top.kg;
      let record = null;
      if (beat('kg')) record = { kind: 'kg', value: e.kg, before: top.kg };
      else if (beat('oneRm')) record = { kind: 'oneRm', value: e.oneRm, before: top.oneRm };
      else if (!e.kg && !top.kg && beat('reps')) record = { kind: 'reps', value: e.reps, before: top.reps };
      else if (sameLoad && e.repsAtTop > MAX_REPS_1RM && e.repsAtTop > top.repsAtKg) record = { kind: 'reps', value: e.repsAtTop, before: top.repsAtKg, kg: e.kg };
      if (record) out.push({ name, ...record, date: e.date, start: e.start });

      if (e.kg && (!top.kg || e.kg > top.kg)) top.repsAtKg = e.repsAtTop;
      else if (sameLoad) top.repsAtKg = Math.max(top.repsAtKg ?? 0, e.repsAtTop ?? 0);
      for (const key of ['kg', 'oneRm', 'reps']) if (e[key] != null) top[key] = Math.max(top[key] ?? 0, e[key]);
    });
  }
  return out.sort((a, b) => b.date - a.date || a.name.localeCompare(b.name));
}

/** O recorde mais recente de cada exercício. */
export function latestRecords(list) {
  const seen = new Set();
  return list.filter(r => !seen.has(r.name) && seen.add(r.name));
}
