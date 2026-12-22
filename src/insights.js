// Insights e sugestões por regras. Cada regra explica com números por que apareceu.
import { CATALOG, fold, patternOf } from './catalog.js';
import { dateShort, kg, kg1, num1, plural } from './format.js';
import { GOALS, MAIN_GROUPS, setsTarget } from './goals.js';
import { exerciseHistory, isAssisted, latestRecords, MAX_REPS_1RM, records } from './progress.js';
import { addDays, inRange, weekStart, workSets } from './stats.js';

const DAY = 86400000;
const MAX_WEEKS = 4;
const ACTIVE_DAYS = 28;
const PAUSE_DAYS = 14;

export const RULES = { minWeeks: 2, stallSessions: 5, stallDays: 28, stallWindow: 3 };

/**
 * Semanas completas usadas nas médias: até 4, sem a atual. A semana do primeiro treino só conta
 * se ele foi na segunda ou na terça, para um começo no meio da semana não baixar a média.
 */
export function fullWeeks(sessions, now) {
  const to = weekStart(now);
  if (!sessions.length) return { from: to, to, count: 0 };
  const first = sessions[0].date;
  const begin = (first.getDay() + 6) % 7 <= 1 ? weekStart(first) : addDays(weekStart(first), 7);
  const limit = addDays(to, -7 * MAX_WEEKS);
  const from = begin > limit ? begin : limit;
  return { from, to, count: Math.max(0, Math.round((to - from) / (7 * DAY))) };
}

/** Séries por semana de cada grupo principal: diretas, mais meia série para os músculos que trabalham junto. */
export function weeklySets(sessions, exercises, range) {
  const out = Object.fromEntries(MAIN_GROUPS.map(g => [g, { group: g, direct: 0, indirect: 0 }]));
  for (const session of inRange(sessions, range.from, range.to)) {
    for (const exercise of session.exercises) {
      const n = workSets(exercise).length;
      const group = exercises[exercise.name]?.group;
      if (out[group]) out[group].direct += n;
      for (const other of patternOf(exercise.name)?.also ?? []) {
        if (other !== group && out[other]) out[other].indirect += n / 2;
      }
    }
  }
  // Divide só no fim: somar frações deixaria 9,999… no lugar de 10 e erraria a comparação com a meta
  return Object.values(out).map(g => ({
    group: g.group, direct: g.direct / range.count, indirect: g.indirect / range.count, total: (g.direct + g.indirect) / range.count,
  }));
}

/**
 * Treinos que servem para avaliar estagnação, ou null se o histórico não basta: 5 ou mais, ao longo de 4 semanas.
 * Só compara treinos do mesmo tipo que o último, com carga ou sem carga.
 */
function comparable(name, entries) {
  if (isAssisted(name)) return null;
  const weighted = !!entries.at(-1).kg;
  const list = entries.filter(e => (weighted ? e.kg && e.repsAtTop : !e.kg && e.reps));
  if (list.length < RULES.stallSessions || (list.at(-1).date - list[0].date) / DAY < RULES.stallDays - 1) return null;
  return { weighted, recent: list.slice(-RULES.stallWindow), before: list.slice(0, -RULES.stallWindow) };
}

const most = (list, key) => Math.max(0, ...list.map(e => e[key] ?? 0));
const topSet = list => list.reduce((a, e) => (e.kg > a.kg || (e.kg === a.kg && e.repsAtTop > a.repsAtTop) ? e : a));

/**
 * Nenhuma marca nova nos 3 últimos treinos. Conta como progresso: mais carga, 1RM estimado maior
 * ou mais repetições com a maior carga já usada. null se houve progresso ou se não dá para comparar.
 */
export function stall(name, entries) {
  const data = comparable(name, entries);
  if (!data) return null;
  const { weighted, recent, before } = data;
  if (!weighted) {
    const [now, best] = [most(recent, 'reps'), most(before, 'reps')];
    return now > best ? null : { label: 'Repetições', now: num1(now), best: num1(best), drop: 1 - now / best };
  }
  const [a, b] = [topSet(recent), topSet(before)];
  if (a.kg > b.kg || (a.kg === b.kg && a.repsAtTop > b.repsAtTop)) return null;
  // Se a série mais pesada passa de 12 repetições, o 1RM viria de uma série de apoio e não diria nada
  const [now, best] = [most(recent, 'oneRm'), most(before, 'oneRm')];
  if (now && best && Math.max(a.repsAtTop, b.repsAtTop) <= MAX_REPS_1RM) return now > best + 1e-9 ? null : { label: '1RM estimado', now: kg1(now), best: kg1(best), drop: 1 - now / best };
  // Sem 1RM dos dois lados, só a mesma carga é comparável: mudar de faixa de repetições não é estagnação
  if (a.kg !== b.kg) return null;
  const text = e => `${kg(e.kg)} × ${num1(e.repsAtTop)}`;
  return { label: 'Melhor série', now: text(a), best: text(b), drop: 1 - a.repsAtTop / b.repsAtTop };
}

const EASY_RPE = 7;

/** O que as séries com a maior carga do último treino dizem sobre a próxima: subir, descer ou nada. */
function loadAdvice(name, entries, [min, max]) {
  const entry = entries.at(-1);
  if (!entry.kg || isAssisted(name)) return null;
  const sets = entry.sets.filter(s => s.kg === entry.kg && s.reps);
  if (sets.length < 2) return null;
  if (sets.every(s => s.reps >= max)) return 'up';
  // Carga menor que a do treino anterior é semana leve, não folga
  const lighter = entry.kg < (entries.at(-2)?.kg ?? 0);
  if (!lighter && sets.every(s => s.reps >= min && s.rpe != null && s.rpe <= EASY_RPE)) return 'easy';
  if (sets.every(s => s.reps < min)) return 'down';
  return null;
}

const link = name => `#/exercicios?nome=${encodeURIComponent(name)}`;

export function analyze(data, prefs, now = new Date()) {
  const { sessions, exercises } = data;
  const goal = GOALS[prefs.goal];
  const [minReps, maxReps] = goal.reps;
  const history = exerciseHistory(sessions);
  const range = fullWeeks(sessions, now);
  const last = sessions.at(-1);
  const away = last ? Math.max(0, Math.floor((now - last.date) / DAY)) : 0;
  // Depois de uma pausa, médias de semanas vazias só diriam o óbvio
  const paused = away >= PAUSE_DAYS;
  const enough = range.count >= RULES.minWeeks && !paused;
  const groups = enough
    ? weeklySets(sessions, exercises, range).map(g => {
      const target = setsTarget(g.group, prefs.goal);
      return { ...g, target, status: g.total < target[0] ? 'low' : g.total > target[1] ? 'high' : 'ok' };
    })
    : [];
  const insights = [];
  const add = (kind, title, text, href) => insights.push({ kind, title, text, href });

  // Frequência
  if (away >= 7) {
    add('warn', `${plural(away, 'dia', 'dias')} sem treinar`, `O último treino registrado foi em ${dateShort(last.date)}. Se treinou depois disso, importe o CSV novo.${paused ? ' Se parou mesmo, volte com menos carga e menos séries na primeira semana.' : ''}`, '#/importar');
  }
  if (enough) {
    const perWeek = inRange(sessions, range.from, range.to).length / range.count;
    const text = `Média de ${num1(perWeek)} por semana nas últimas ${range.count} semanas completas. A meta é ${prefs.days}.`;
    if (perWeek >= prefs.days && away < 7) add('good', 'Meta de treinos cumprida', text);
    else if (perWeek <= prefs.days - 0.5) add('warn', 'Treinos abaixo da meta semanal', text, '#/config');
  }

  // Carga e estagnação, só para o que ainda faz parte do treino
  const stalled = [];
  for (const [name, entries] of history) {
    const e = entries.at(-1);
    // Na volta de uma pausa, a orientação é reduzir: nada de subir carga nem falar em estagnação
    if (paused || (now - e.date) / DAY > ACTIVE_DAYS) continue;
    const advice = loadAdvice(name, entries, goal.reps);
    const top = e.sets.filter(s => s.kg === e.kg).map(s => s.reps).join(', ');
    if (advice === 'up') {
      add('up', `Suba a carga: ${name}`, `Em ${dateShort(e.date)} você fez ${top} repetições com ${kg(e.kg)}, no topo da faixa de ${minReps} a ${maxReps} ou acima dela. Use o próximo peso disponível.`, link(name));
      continue;
    }
    if (advice === 'easy') {
      add('up', `Suba a carga: ${name}`, `Em ${dateShort(e.date)} você fez ${top} repetições com ${kg(e.kg)} e RPE de até ${EASY_RPE}, ou seja, sobrou folga. Use o próximo peso disponível.`, link(name));
      continue;
    }
    const s = stall(name, entries);
    if (s) {
      stalled.push(name);
      add('warn', `${s.drop > 0.05 ? 'Queda' : 'Estagnado'}: ${name}`,
        `${s.label}: ${s.now} no melhor dos últimos ${RULES.stallWindow} treinos, contra ${s.best} antes. ${s.drop > 0.05
          ? 'Verifique descanso e sono, ou faça uma semana mais leve.' : 'Tente uma repetição a mais por série, mais descanso entre séries ou uma variação.'}`, link(name));
    } else if (advice === 'down') {
      add('info', `Carga alta para o objetivo: ${name}`, `Em ${dateShort(e.date)} você fez ${top} repetições com ${kg(e.kg)}. Para ${goal.label.toLowerCase()}, a faixa é de ${minReps} a ${maxReps}.`, link(name));
    }
  }

  // Volume e equilíbrio entre grupos
  const setsText = g => `${num1(g.total)} por semana${g.indirect ? ` (${num1(g.direct)} diretas e ${num1(g.indirect)} indiretas)` : ''}`;
  const low = lowest(groups);
  if (low.length) {
    const some = low.slice(0, 3).map(g => `${g.group}, ${num1(g.total)} de ${g.target[0]}`).join('; ');
    add('info', `${plural(low.length, 'grupo muscular', 'grupos musculares')} com poucas séries`,
      `Séries por semana e mínimo da meta: ${some}${low.length > 3 ? `; e mais ${low.length - 3}` : ''}. ${low.length > groups.length / 2
        ? 'Como são muitos, comece com uma série a mais nos exercícios que já faz.' : 'Veja as sugestões abaixo ou acrescente uma série aos exercícios que já faz.'}`);
  }
  for (const g of groups) {
    if (g.direct > g.target[1] * 1.2) add('info', `${g.group}: muitas séries`, `${setsText(g)}. Acima de ${g.target[1]}, a recuperação pode ficar difícil.`);
  }
  const direct = name => groups.find(g => g.group === name)?.direct ?? 0;
  for (const [a, b] of [['Peito', 'Costas'], ['Quadríceps', 'Posterior de coxa']]) {
    const [more, less] = direct(a) >= direct(b) ? [a, b] : [b, a];
    if (enough && direct(more) >= 6 && direct(more) >= direct(less) * 2) {
      add('info', `Desequilíbrio: ${more} e ${less}`, `${num1(direct(more))} séries diretas de ${more} por semana, contra ${num1(direct(less))} de ${less}. O ideal é ficarem próximas.`);
    }
  }

  // Recordes das duas últimas semanas
  const allRecords = records(history);
  const recent = latestRecords(allRecords.filter(r => (now - r.date) / DAY <= 14));
  if (recent.length) {
    const names = recent.slice(0, 3).map(r => r.name).join(', ');
    add('good', `${plural(recent.length, 'exercício bateu', 'exercícios bateram')} recorde`, `Nas duas últimas semanas: ${names}${recent.length > 3 ? ` e mais ${recent.length - 3}` : ''}.`, '#/exercicios');
  }

  const order = { warn: 0, up: 1, info: 2, good: 3 };
  insights.sort((a, b) => order[a.kind] - order[b.kind]);

  return {
    goal, prefs, history, records: allRecords, groups, insights, weeks: range.count, enough, paused,
    suggestions: paused ? [] : suggest({ groups, history, exercises, stalled, prefs, now }),
    canJudgeStall: [...history].some(([name, list]) => comparable(name, list)),
  };
}

const lowest = groups => groups.filter(g => g.status === 'low').sort((a, b) => a.total / a.target[0] - b.total / b.target[0]);

const REPEATED = {
  'Suba a carga': n => `Suba a carga em ${n} exercícios`,
  'Carga alta para o objetivo': n => `Carga alta para o objetivo em ${n} exercícios`,
  Estagnado: n => `${n} exercícios estagnados`,
  Queda: n => `Queda em ${n} exercícios`,
};

/** Para listas: junta num só os avisos do mesmo tipo quando passam de 3. O detalhe fica na página de cada exercício. */
export function condense(insights) {
  const rule = i => i.title.split(': ')[0];
  const out = [];
  for (const i of insights) {
    const same = REPEATED[rule(i)] ? insights.filter(x => rule(x) === rule(i)) : [i];
    if (same.length <= 3) out.push(i);
    else if (same[0] === i) {
      const names = same.slice(0, 4).map(x => x.title.slice(rule(x).length + 2)).join(', ');
      out.push({
        kind: i.kind, title: REPEATED[rule(i)](same.length), href: '#/exercicios',
        text: `${names}${same.length > 4 ? ` e mais ${same.length - 4}` : ''}. O motivo está na página de cada exercício.`,
      });
    }
  }
  return out;
}

/** Até 6 exercícios novos: primeiro para grupos abaixo da meta, depois no lugar dos estagnados, depois variedade. */
export function suggest({ groups, history, exercises, stalled, prefs, now }) {
  const done = new Set([...history.keys()].map(fold));
  const active = [...history].filter(([, list]) => (now - list.at(-1).date) / DAY <= ACTIVE_DAYS).map(([name]) => patternOf(name)?.id);
  const usedPatterns = new Set(active);
  const options = CATALOG.filter(c => !done.has(fold(c.name)) && prefs.equipment.includes(c.equipment) && !c.stress.some(s => prefs.limits.includes(s)));
  const out = [];
  const picked = new Set();
  const take = (candidates, limit, reason) => {
    for (const c of candidates) {
      if (limit <= 0 || out.length >= 6) return;
      if (picked.has(c.pattern)) continue;
      picked.add(c.pattern);
      out.push({ ...c, reason });
      limit--;
    }
  };
  const fresh = c => !usedPatterns.has(c.pattern);
  for (const g of lowest(groups)) {
    // Só movimentos novos: se a pessoa já faz todos, o que falta é série, não exercício
    take(options.filter(c => c.group === g.group && fresh(c)), g.total < g.target[0] / 2 ? 2 : 1, `${g.group} está com ${num1(g.total)} séries por semana, abaixo da meta de ${g.target[0]}.`);
  }
  for (const name of stalled) {
    const pattern = patternOf(name);
    const group = exercises[name]?.group;
    const list = options.filter(c => c.group === group).sort((a, b) => (b.pattern === pattern?.id) - (a.pattern === pattern?.id));
    take(list, 1, `Alternativa por algumas semanas para ${name}, que estagnou.`);
  }
  for (const g of groups.filter(x => x.status === 'ok')) {
    take(options.filter(c => c.group === g.group && fresh(c)), out.length < 3 ? 1 : 0, `Movimento de ${g.group} que não está no seu treino atual. Pode substituir um que você já faz.`);
  }
  return out;
}
