// Treinos planejados: o que o usuário pretende fazer, separado do histórico do que foi feito.
import { fold, patternOf } from './catalog.js';
import { exerciseInfo } from './library.js';
import { addDays, workSets } from './stats.js';

const RECENT_DAYS = 56;
const slug = text => fold(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'treino';
const range = values => { const [a, b] = [Math.min(...values), Math.max(...values)]; return a === b ? String(a) : `${a}-${b}`; };

/** Meta de um exercício a partir das séries feitas: faixa de repetições, tempo ou distância. */
function target(sets) {
  const reps = sets.map(s => s.reps).filter(Boolean).map(Math.round);
  if (reps.length) return range(reps);
  const km = sets.map(s => s.km).filter(Boolean);
  if (km.length) return `${String(Math.max(...km)).replace('.', ',')} km`;
  const seconds = Math.max(0, ...sets.map(s => s.seconds ?? 0));
  return !seconds ? '' : seconds >= 120 ? `${Math.round(seconds / 60)} min` : `${Math.round(seconds)} s`;
}

/** Um treino por nome usado nas últimas 8 semanas de treino, copiado da vez mais recente. */
export function fromHistory(sessions) {
  if (!sessions.length) return [];
  const limit = addDays(sessions.at(-1).date, -RECENT_DAYS);
  const latest = new Map();
  for (const s of sessions) if (s.date >= limit && s.title.trim()) latest.set(fold(s.title.trim()), s);
  const ids = new Set();
  return [...latest.values()].sort((a, b) => a.title.localeCompare(b.title)).map(s => {
    let id = `historico-${slug(s.title)}`;
    while (ids.has(id)) id += '-2';
    ids.add(id);
    const byName = new Map();
    for (const x of s.exercises) byName.set(x.name, [...(byName.get(x.name) ?? []), ...workSets(x)]);
    return {
      id, name: s.title.trim().slice(0, 60),
      exercises: [...byName].filter(([, sets]) => sets.length).slice(0, 40)
        .map(([name, sets]) => ({ name, sets: Math.min(20, sets.length), reps: target(sets), rest: 90, notes: '' })),
    };
  }).filter(w => w.exercises.length);
}

/** Os treinos gravados ou, enquanto nada foi gravado, os deduzidos do histórico. */
export const workoutsOf = data => data.workouts ?? fromHistory(data.sessions);

export const setCount = workout => workout.exercises.reduce((n, x) => n + x.sets, 0);

/** Grupos principais, do que tem mais séries ao que tem menos, e os que só ajudam. */
export function musclesOf(workout, exercises) {
  const sets = new Map();
  const extra = new Set();
  for (const x of workout.exercises) {
    const { group } = exerciseInfo(x.name, exercises);
    if (!group) continue;
    sets.set(group, (sets.get(group) ?? 0) + x.sets);
    helpers(x.name, group).forEach(g => extra.add(g));
  }
  const main = [...sets].sort((a, b) => b[1] - a[1]).map(([g]) => g);
  return { main, also: [...extra].filter(g => !sets.has(g)) };
}

/** Músculos que ajudam num exercício. Só vale se o movimento reconhecido for mesmo do grupo dele. */
export function helpers(name, group) {
  const pattern = patternOf(name);
  return pattern?.group === group ? pattern.also ?? [] : [];
}

export const lastDone = (workout, sessions) => sessions.findLast(s => fold(s.title.trim()) === fold(workout.name)) ?? null;

/** Valores iniciais de um exercício recém-adicionado, conforme o tipo e o objetivo. */
export function newItem({ name, type }, reps) {
  const plan = { carga: [3, reps.join('-'), 90], corpo: [3, reps.join('-'), 60], tempo: [3, '30 s', 60], distancia: [1, '20 min', 0] }[type];
  return { name, sets: plan[0], reps: plan[1], rest: plan[2], notes: '' };
}

/** Com os dados de cada exercício, para o servidor cadastrar os que vieram do banco. */
export const payload = (workout, exercises) => ({
  ...workout, exercises: workout.exercises.map(x => ({ ...x, ...exerciseInfo(x.name, exercises) })),
});
