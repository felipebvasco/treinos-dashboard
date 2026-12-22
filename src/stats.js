import { toDate } from './format.js';

const DAY = 86400000;

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

/** Segunda-feira, 00:00, da semana da data. */
export function weekStart(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return addDays(d, -((d.getDay() + 6) % 7));
}

export function dayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Séries que contam nas métricas: todas menos as de aquecimento. */
export const workSets = exercise => exercise.sets.filter(s => s.type !== 'warmup');

/** Acrescenta a cada treino a data, o número de séries, o volume (kg × repetições) e a duração. */
export function enrich(session) {
  const date = toDate(session.start);
  let sets = 0;
  let volume = 0;
  for (const exercise of session.exercises) {
    for (const s of workSets(exercise)) {
      sets++;
      volume += (s.kg ?? 0) * (s.reps ?? 0);
    }
  }
  const minutes = session.end ? (toDate(session.end) - date) / 60000 : null;
  return { ...session, date, sets, volume, minutes: minutes > 0 ? minutes : null };
}

export const inRange = (sessions, from, to) => sessions.filter(s => s.date >= from && s.date < to);

/** Início do período: N semanas contando a atual, sem recuar além do primeiro treino. */
export function periodStart(sessions, weeks, now) {
  const first = sessions.length ? weekStart(sessions[0].date) : weekStart(now);
  if (!weeks) return first;
  const start = addDays(weekStart(now), -7 * (weeks - 1));
  return start > first ? start : first;
}

export function totals(sessions) {
  const timed = sessions.filter(s => s.minutes != null);
  return {
    workouts: sessions.length,
    sets: sessions.reduce((n, s) => n + s.sets, 0),
    volume: sessions.reduce((n, s) => n + s.volume, 0),
    minutes: timed.length ? timed.reduce((n, s) => n + s.minutes, 0) / timed.length : null,
  };
}

/** Treinos por semana: usa os dias já passados, para a semana atual incompleta não puxar a média para baixo. */
export function perWeek(sessions, from, now) {
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - from) / DAY) + 1;
  return sessions.length / Math.max(1, days / 7);
}

/**
 * Totais do período anterior de mesma duração, até o mesmo ponto (senão a semana atual,
 * incompleta, seria comparada com uma inteira). null se o histórico não cobre esse período.
 */
export function previousTotals(sessions, weeks, now) {
  if (!weeks || !sessions.length) return null;
  const from = addDays(weekStart(now), -7 * (2 * weeks - 1));
  if (weekStart(sessions[0].date) > from) return null;
  return totals(inRange(sessions, from, addDays(now, -7 * weeks)));
}

/** Uma linha por semana, inclusive as sem treino. */
export function weekly(sessions, from, now) {
  const weeks = [];
  for (let start = weekStart(from); start <= now; start = addDays(start, 7)) {
    weeks.push({ start, ...totals(inRange(sessions, start, addDays(start, 7))) });
  }
  return weeks;
}

/** Semanas seguidas com pelo menos um treino. A semana atual ainda vazia não quebra a sequência. */
export function streak(sessions, now) {
  const trained = new Set(sessions.map(s => dayKey(weekStart(s.date))));
  let week = weekStart(now);
  if (!trained.has(dayKey(week))) week = addDays(week, -7);
  let count = 0;
  while (trained.has(dayKey(week))) {
    count++;
    week = addDays(week, -7);
  }
  return count;
}

export const NO_GROUP = 'Sem grupo';

/** Séries por grupo muscular, da maior para a menor. */
export function setsByGroup(sessions, exercises) {
  const count = new Map();
  for (const session of sessions) {
    for (const exercise of session.exercises) {
      const group = exercises[exercise.name]?.group || NO_GROUP;
      count.set(group, (count.get(group) ?? 0) + workSets(exercise).length);
    }
  }
  return [...count].map(([group, sets]) => ({ group, sets }))
    .filter(g => g.sets).sort((a, b) => b.sets - a.sets || a.group.localeCompare(b.group));
}

/** Melhor série para resumo: maior carga e, no empate, mais repetições. */
export function topSet(exercise) {
  return workSets(exercise).reduce((best, s) =>
    (!best || (s.kg ?? 0) > (best.kg ?? 0) || ((s.kg ?? 0) === (best.kg ?? 0) && (s.reps ?? 0) > (best.reps ?? 0)) ? s : best), null);
}
