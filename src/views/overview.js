import { h, icon, withTooltip } from '../dom.js';
import { dateFull, dateShort, minutes, monthTiny, num, num1, plural, volume } from '../format.js';
import { addDays, dayKey, inRange, NO_GROUP, periodStart, perWeek, previousTotals, setsByGroup, streak, totals, weekly, weekStart } from '../stats.js';
import { weeklyChart } from '../chart.js';
import { ungrouped } from './groups.js';
import { analyze, condense } from '../insights.js';
import { preferences } from '../goals.js';
import { latestRecords } from '../progress.js';
import { insightItem, recordList, segmented, table } from '../ui.js';

const PERIODS = [[4, '4 sem.'], [12, '12 sem.'], [26, '6 meses'], [0, 'Tudo']];
const METRICS = {
  volume: { label: 'Volume', note: 'Carga × repetições, sem aquecimento', format: volume, get: w => w.volume },
  sets: { label: 'Séries', note: 'Total da semana, sem aquecimento', format: num, get: w => w.sets },
  workouts: { label: 'Treinos', note: 'Semanas de segunda a domingo', format: num, get: w => w.workouts },
  minutes: { label: 'Duração', note: 'Média por treino', format: minutes, get: w => w.minutes ?? 0 },
};
let period = 12;
let metric = 'volume';

export function skeletonView() {
  return h('div', { 'aria-busy': 'true' }, h('span', { class: 'sr-only' }, 'Carregando treinos…'),
    h('div', { class: 'skeleton', style: { height: '32px', width: '180px' } }),
    h('div', { class: 'kpis' }, [1, 2, 3, 4].map(() => h('div', { class: 'skeleton', style: { height: '104px' } }))),
    h('div', { class: 'skeleton', style: { height: '300px' } }));
}

function kpi(label, value, now, before, note) {
  let delta = note ? h('span', { class: 'kpi-note' }, note) : null;
  if (before) {
    const pct = Math.round((now / before - 1) * 100);
    const text = pct === 0 ? 'igual' : `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%`;
    delta = h('span', { class: 'kpi-note' }, h('span', { class: pct > 0 ? 'up' : '' }, text), ' vs. período anterior');
  }
  return h('div', { class: 'card kpi' }, h('span', { class: 'kpi-label' }, label), h('strong', { class: 'kpi-value' }, value), delta);
}

function calendar(sessions, from, now) {
  const byDay = new Map();
  for (const s of sessions) byDay.set(dayKey(s.date), [...(byDay.get(dayKey(s.date)) ?? []), s]);
  // Intensidade relativa: do dia com menos séries (1) ao dia com mais (4)
  const perDay = [...byDay.values()].map(list => list.reduce((n, s) => n + s.sets, 0));
  const min = Math.min(...perDay);
  const max = Math.max(...perDay);
  const level = sets => (max === min ? 3 : 1 + Math.round(((sets - min) / (max - min)) * 3));
  const oldest = addDays(weekStart(now), -7 * 52);
  const start = weekStart(from < oldest ? oldest : from);
  const columns = [];
  let lastMonth = null;
  for (let week = start; week <= now; week = addDays(week, 7)) {
    const label = week.getMonth() !== lastMonth ? monthTiny(week) : '';
    lastMonth = week.getMonth();
    columns.push(h('div', { class: 'cal-week' }, h('span', { class: 'cal-month' }, label), Array.from({ length: 7 }, (_, i) => {
      const day = addDays(week, i);
      if (day > now) return h('span', { class: 'cal-day future' });
      const list = byDay.get(dayKey(day));
      if (!list) return h('span', { class: 'cal-day' });
      const sets = list.reduce((n, s) => n + s.sets, 0);
      const titles = list.map(s => s.title).join(' + ');
      return withTooltip(h('a', {
        class: 'cal-day on', href: `#/historico?dia=${dayKey(day)}`, 'data-level': String(level(sets)),
        'aria-label': `${dateFull(day)}: ${titles}, ${plural(sets, 'série', 'séries')}`,
      }), dateFull(day), [[plural(sets, 'série', 'séries'), titles]]);
    })));
  }
  const grid = h('div', { class: 'cal-scroll' }, h('div', { class: 'cal' },
    h('div', { class: 'cal-week cal-names' }, h('span', { class: 'cal-month' }), ['seg', '', 'qua', '', 'sex', '', 'dom'].map(d => h('span', {}, d))),
    columns));
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, 'Calendário'),
      h('p', { class: 'sub' }, from < oldest ? 'Séries por dia, últimas 53 semanas' : 'Séries por dia')),
    h('div', { class: 'cal-legend' }, 'menos', [1, 2, 3, 4].map(l => h('span', { class: 'cal-day on', 'data-level': String(l) })), 'mais')),
    grid,
    table(['Dia', 'Treino', 'Séries'], [...sessions].reverse().map(s => [dateFull(s.date), s.title, num(s.sets)])));
}

function muscles(sessions, exercises, weeks) {
  const groups = setsByGroup(sessions, exercises);
  const max = groups[0]?.sets ?? 1;
  return h('section', { class: 'card' },
    h('h2', {}, 'Séries por grupo muscular'), h('p', { class: 'sub' }, 'Total no período, sem aquecimento'),
    h('ul', { class: 'bars' }, groups.map(g => withTooltip(h('li', { tabIndex: 0 },
      h('span', { class: 'bar-label' }, g.group),
      h('span', { class: 'bar-track' }, h('span', { class: `bar${g.group === NO_GROUP ? ' muted' : ''}`, style: { width: `${(g.sets / max) * 100}%` } })),
      h('span', { class: 'bar-value' }, num(g.sets))),
    g.group, [[plural(g.sets, 'série', 'séries'), 'no período'], [num1(g.sets / weeks), 'por semana']]))),
    table(['Grupo', 'Séries', 'Por semana'], groups.map(g => [g.group, num(g.sets), num1(g.sets / weeks)])));
}

function weekGoal(done, days) {
  return h('section', { class: 'card goal' },
    h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, 'Meta da semana'),
      h('p', { class: 'sub' }, done >= days ? 'Meta cumprida' : `${done === days - 1 ? 'Falta' : 'Faltam'} ${plural(days - done, 'treino', 'treinos')} até domingo`)),
    h('strong', { class: 'kpi-value' }, `${done} de ${days}`)),
    h('div', { class: 'steps', 'aria-hidden': 'true' }, Array.from({ length: days }, (_, i) => h('span', { class: i < done ? 'on' : '' }))));
}

export function overviewView(ctx) {
  const { data } = ctx;
  const now = new Date();
  if (!data.sessions.length) {
    return { el: h('div', { class: 'card empty' }, icon('upload'), h('h1', {}, 'Nenhum treino ainda'),
      h('p', {}, 'Exporte seus treinos no Hevy e envie o arquivo CSV para começar.'),
      h('a', { class: 'btn btn-primary', href: '#/importar' }, 'Importar CSV')) };
  }

  const prefs = preferences(data.settings);
  const { insights, records } = analyze(data, prefs, now);
  let chart;
  const el = h('div', { class: 'stack' });
  const chartBox = h('section', { class: 'card' });

  function drawChart(weeks) {
    chart?.destroy();
    const m = METRICS[metric];
    const canvas = h('canvas', { role: 'img', 'aria-label': `${m.label} por semana. Os valores estão na tabela abaixo.` });
    chartBox.replaceChildren(
      h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, `${m.label} por semana`),
        h('p', { class: 'sub' }, METRICS[metric].note)),
      segmented('Métrica', Object.entries(METRICS).map(([k, v]) => [k, v.label]), metric, k => { metric = k; drawChart(weeks); })),
      h('div', { class: 'chart' }, canvas),
      table(['Semana de', 'Treinos', 'Séries', 'Volume', 'Duração média'],
        [...weeks].reverse().map(w => [dateShort(w.start), num(w.workouts), num(w.sets), volume(w.volume), minutes(w.minutes)])));
    chart = weeklyChart(canvas, weeks, m);
  }

  function draw() {
    const from = periodStart(data.sessions, period, now);
    const sessions = inRange(data.sessions, from, addDays(weekStart(now), 7));
    const t = totals(sessions);
    const before = previousTotals(data.sessions, period, now);
    const weeks = weekly(sessions, from, now);
    const last = data.sessions.at(-1);
    const week = weeks.at(-1);
    const pending = ungrouped(data);
    const run = streak(data.sessions, now);
    const periodRecords = latestRecords(records.filter(r => r.date >= from));

    el.replaceChildren(
      h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Visão geral'),
        h('p', { class: 'sub' }, week.workouts ? `${plural(week.workouts, 'treino', 'treinos')} nesta semana` : 'Nenhum treino nesta semana ainda',
          ` · último: ${last.title}, ${dateShort(last.date)}`)),
      segmented('Período', PERIODS, period, p => { period = p; draw(); })),
      pending.length ? h('a', { class: 'notice notice-link', href: '#/config' },
        `${plural(pending.length, 'exercício está', 'exercícios estão')} sem grupo muscular. Classificar`) : '',
      weekGoal(week.workouts, prefs.days),
      h('div', { class: 'kpis' },
        kpi('Treinos', num(t.workouts), t.workouts, before?.workouts, 'no período'),
        kpi('Volume', volume(t.volume), t.volume, before?.volume, `${volume(t.volume / Math.max(1, t.workouts))} por treino`),
        kpi('Séries', num(t.sets), t.sets, before?.sets, `${num1(t.sets / Math.max(1, t.workouts))} por treino`),
        kpi('Frequência', `${num1(perWeek(sessions, from, now))}×`, 0, 0, 'por semana, em média'),
        kpi('Duração média', minutes(t.minutes), 0, 0, 'por treino'),
        kpi('Sequência', plural(run, 'semana', 'semanas'), 0, 0, 'seguidas treinando')),
      chartBox,
      h('div', { class: 'two' },
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Insights'), h('a', { class: 'sub', href: '#/insights' }, 'Ver todos')),
          insights.length ? h('ul', { class: 'insights' }, condense(insights).slice(0, 3).map(insightItem)) : h('p', { class: 'sub' }, 'Aparecem conforme o histórico cresce.')),
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, 'Recordes'), h('p', { class: 'sub' }, 'No período, o mais recente de cada exercício')), h('a', { class: 'sub', href: '#/exercicios' }, 'Ver exercícios')),
          periodRecords.length ? recordList(periodRecords.slice(0, 5)) : h('p', { class: 'sub' }, 'Nenhum recorde neste período.'))),
      h('div', { class: 'two' }, muscles(sessions, data.exercises, weeks.length), calendar(sessions, from, now)));
    drawChart(weeks);
    const scroller = el.querySelector('.cal-scroll');
    scroller.scrollLeft = scroller.scrollWidth;
  }

  return { el, mounted: draw, destroy: () => chart?.destroy() };
}
