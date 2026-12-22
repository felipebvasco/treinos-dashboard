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

/** Nos exercícios assistidos, a carga é a ajuda da máquina: quanto menor, melhor. As regras de carga não se aplicam. */
export const isAssisted = name => /assistid|assisted/i.test(name);

/** Carga × repetições das séries que contam. A ajuda de um exercício assistido não é volume. */
export const exerciseVolume = exercise => (isAssisted(exercise.name) ? 0
  : workSets(exercise).reduce((n, s) => n + (s.kg ?? 0) * (s.reps ?? 0), 0));

/** Acrescenta a cada treino a data, o número de séries, o volume (kg × repetições) e a duração. */
export function enrich(session) {
  const date = toDate(session.start);
  let sets = 0;
  let volume = 0;
  for (const exercise of session.exercises) {
    sets += workSets(exercise).length;
    volume += exerciseVolume(exercise);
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
  const before = previousSessions(sessions, weeks, now);
  return before && totals(before);
}

export function previousSessions(sessions, weeks, now) {
  if (!weeks || !sessions.length) return null;
  const from = addDays(weekStart(now), -7 * (2 * weeks - 1));
  if (weekStart(sessions[0].date) > from) return null;
  return inRange(sessions, from, addDays(now, -7 * weeks));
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

/** Grupos presentes, na ordem da lista oficial; os desconhecidos vêm depois e "Sem grupo" fica por último. */
export function groupOrder(present, official = []) {
  const rank = g => (g === NO_GROUP ? Infinity : official.includes(g) ? official.indexOf(g) : official.length);
  return [...new Set(present)].sort((a, b) => (rank(a) === rank(b) ? a.localeCompare(b) : rank(a) - rank(b)));
}

/** Séries ou volume por grupo muscular, com a parte de cada um no total, da maior para a menor. */
export function muscleShare(sessions, exercises, metric = 'sets') {
  const sum = new Map();
  for (const session of sessions) {
    for (const exercise of session.exercises) {
      const group = exercises[exercise.name]?.group || NO_GROUP;
      const value = metric === 'sets' ? workSets(exercise).length : exerciseVolume(exercise);
      sum.set(group, (sum.get(group) ?? 0) + value);
    }
  }
  const total = [...sum.values()].reduce((a, b) => a + b, 0);
  return [...sum].filter(([, value]) => value).map(([group, value]) => ({ group, value, share: value / total }))
    .sort((a, b) => b.value - a.value || a.group.localeCompare(b.group));
}

/** Junta a distribuição atual com a anterior. Um grupo que deixou de ser treinado aparece com zero. */
export function compareShares(current, before) {
  const old = new Map(before.map(g => [g.group, g.share]));
  const gone = before.filter(g => !current.some(c => c.group === g.group)).map(g => ({ group: g.group, value: 0, share: 0 }));
  return [...current, ...gone].map(g => ({ ...g, change: g.share - (old.get(g.group) ?? 0) }));
}

export const monthKey = d => dayKey(d).slice(0, 7);

/** Primeiro dia de cada mês, do atual até o do primeiro treino. */
export function monthsOf(sessions, now) {
  const first = sessions[0].date;
  const out = [];
  for (let m = new Date(now.getFullYear(), now.getMonth(), 1); m >= new Date(first.getFullYear(), first.getMonth(), 1); m = new Date(m.getFullYear(), m.getMonth() - 1, 1)) out.push(m);
  return out.length ? out : [new Date(now.getFullYear(), now.getMonth(), 1)];
}

/**
 * Resumo de um mês. Um mês em andamento é comparado com o anterior até o mesmo dia e hora.
 * `before` é null se o histórico não cobre o mês anterior desde a primeira semana.
 */
export function monthReport(sessions, month, now) {
  const from = new Date(month.getFullYear(), month.getMonth(), 1);
  const to = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const beforeFrom = new Date(month.getFullYear(), month.getMonth() - 1, 1);
  const ongoing = now >= from && now < to;
  const samePoint = new Date(beforeFrom.getFullYear(), beforeFrom.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  const beforeTo = ongoing && samePoint < from ? samePoint : from;
  const list = inRange(sessions, from, to);
  const covered = sessions.length > 0 && weekStart(sessions[0].date) <= beforeFrom;
  const beforeSessions = covered ? inRange(sessions, beforeFrom, beforeTo) : null;
  const sum = l => ({
    ...totals(l),
    minutes: l.reduce((n, s) => n + (s.minutes ?? 0), 0),
    reps: l.reduce((n, s) => n + s.exercises.reduce((k, e) => k + workSets(e).reduce((r, x) => r + (x.reps ?? 0), 0), 0), 0),
  });
  const sets = new Map();
  for (const s of list) for (const e of s.exercises) sets.set(e.name, (sets.get(e.name) ?? 0) + workSets(e).length);
  const all = sum(list);
  return {
    from, to, ongoing, sessions: list, beforeSessions, totals: all, reps: all.reps, minutes: all.minutes,
    before: beforeSessions && sum(beforeSessions),
    days: new Set(list.map(s => dayKey(s.date))).size,
    best: list.reduce((top, s) => (s.volume > (top?.volume ?? 0) ? s : top), null),
    top: [...sets].filter(([, n]) => n).map(([name, n]) => ({ name, sets: n })).sort((a, b) => b.sets - a.sets || a.name.localeCompare(b.name)).slice(0, 5),
  };
}

/** Melhor série para resumo: maior carga e, no empate, mais repetições. */
export function topSet(exercise) {
  return workSets(exercise).reduce((best, s) =>
    (!best || (s.kg ?? 0) > (best.kg ?? 0) || ((s.kg ?? 0) === (best.kg ?? 0) && (s.reps ?? 0) > (best.reps ?? 0)) ? s : best), null);
}
