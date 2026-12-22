import { progressChart } from '../chart.js';
import { fold } from '../catalog.js';
import { h, icon } from '../dom.js';
import { dateFull, dateShort, dateYear, kg, kg1, num, num1, plural, setText, volume } from '../format.js';
import { analyze } from '../insights.js';
import { preferences } from '../goals.js';
import { bests, bestSet, isAssisted, MAX_REPS_1RM, mostSessionReps, oneRepMax, repRecords, score } from '../progress.js';
import { exerciseLink, insightItem, recordList, segmented, table } from '../ui.js';

const METRICS = {
  oneRm: { label: '1RM estimado', short: '1RM', format: kg1 },
  kg: { label: 'Maior carga', short: 'Carga', format: kg },
  volume: { label: 'Volume', format: volume },
  reps: { label: 'Repetições', format: num },
};
let metric = 'oneRm';
let sort = 'recent';
let query = '';

const change = (first, last) => {
  const a = score(first);
  const b = score(last);
  return a && b && first !== last && (first.oneRm != null) === (last.oneRm != null) ? (b / a - 1) * 100 : null;
};

const signed = n => `${n > 0 ? '+' : ''}${num1(n)}%`;
const last = list => list.at(-1);

export function exercisesView(ctx, params) {
  if (!ctx.data.sessions.length) {
    return { el: h('div', { class: 'card empty' }, h('h1', {}, 'Nenhum exercício ainda'), h('a', { class: 'btn btn-primary', href: '#/importar' }, 'Importar CSV')) };
  }
  const result = analyze(ctx.data, preferences(ctx.data.settings));
  const name = params.get('nome');
  return name && result.history.has(name) ? detail(ctx, result, name) : list(ctx, result);
}

function list(ctx, { history }) {
  const { exercises } = ctx.data;
  const all = [...history].map(([name, entries]) => ({ name, entries, group: exercises[name]?.group || 'Sem grupo', pct: change(entries[0], last(entries)) }));
  const SORTS = {
    recent: ['Recentes', (a, b) => last(b.entries).date - last(a.entries).date],
    progress: ['Evolução', (a, b) => (b.pct ?? -Infinity) - (a.pct ?? -Infinity)],
    name: ['A–Z', () => 0],
  };
  const box = h('ul', { class: 'card exercise-list' });
  const count = h('p', { class: 'sub', 'aria-live': 'polite' });
  const controls = h('div', {});

  function draw() {
    const q = fold(query.trim());
    const found = all.filter(e => fold(e.name).includes(q) || fold(e.group).includes(q))
      .sort((a, b) => SORTS[sort][1](a, b) || a.name.localeCompare(b.name));
    controls.replaceChildren(segmented('Ordenar', Object.entries(SORTS).map(([k, v]) => [k, v[0]]), sort, k => { sort = k; draw(); }));
    count.textContent = plural(found.length, 'exercício', 'exercícios');
    box.hidden = !found.length;
    box.replaceChildren(...found.map(e => {
      const now = last(e.entries);
      return h('li', {}, h('a', { href: exerciseLink(e.name) },
        h('span', {}, h('strong', {}, e.name), h('span', { class: 'sub' }, `${e.group} · ${plural(e.entries.length, 'treino', 'treinos')} · ${dateShort(now.date)}`)),
        h('span', { class: 'exercise-now' }, h('strong', {}, now.kg ? kg(now.kg) : now.reps ? `${num(now.reps)} rep.` : '–'),
          h('span', { class: e.pct > 0 ? 'up' : 'sub' }, e.pct == null ? '' : signed(e.pct)))));
    }));
  }
  const search = h('input', { type: 'search', value: query, placeholder: 'Buscar exercício ou grupo', 'aria-label': 'Buscar exercício ou grupo', oninput: e => { query = e.target.value; draw(); } });
  draw();
  return { el: h('div', { class: 'stack' },
    h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Exercícios'), h('p', { class: 'sub' }, 'A porcentagem compara o 1RM estimado do primeiro e do último treino. ', h('a', { href: '#/calculadoras' }, 'Calculadoras'))),
      h('label', { class: 'search' }, icon('search'), search)),
    controls, count, box) };
}

function detail(ctx, { history, records, insights }, name) {
  const entries = history.get(name);
  const best = bests(entries);
  const available = Object.keys(METRICS).filter(k => entries.some(e => e[k]));
  const mine = records.filter(r => r.name === name);
  const notes = insights.filter(i => i.href === exerciseLink(name));
  const pct = change(entries[0], last(entries));
  const assisted = isAssisted(name);
  const byReps = assisted ? [] : repRecords(entries);
  const strong = !assisted && bestSet(entries);
  // A marca que rende o maior 1RM estimado. Só com séries acima de 12 repetições não há nenhuma
  const topRm = byReps.filter(oneRepMax).reduce((a, r) => (!a || oneRepMax(r) > oneRepMax(a) ? r : a), null);
  const session = !best.kg || assisted ? mostSessionReps(entries) : null;
  const card = h('section', { class: 'card' });
  let chart;

  const tile = (label, value, entry, note) => entry && h('div', { class: 'card kpi' }, h('span', { class: 'kpi-label' }, label),
    h('strong', { class: 'kpi-value' }, value), h('span', { class: 'kpi-note' }, note ?? dateFull(entry.date)));

  function draw() {
    chart?.destroy();
    const key = available.includes(metric) ? metric : available[0];
    if (!key) return card.replaceChildren(h('p', { class: 'sub' }, 'Este exercício não tem carga nem repetições registradas.'));
    const m = assisted && key === 'kg' ? { ...METRICS.kg, label: 'Ajuda' } : METRICS[key];
    const points = entries.filter(e => e[key]).map(e => ({ date: e.date, value: e[key] }));
    const canvas = h('canvas', { role: 'img', 'aria-label': `${m.label} por treino. Os valores estão na tabela abaixo.` });
    card.replaceChildren(
      h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, `${m.label} por treino`),
        h('p', { class: 'sub' }, key === 'oneRm' ? `Fórmula de Epley, com séries de até ${MAX_REPS_1RM} repetições` : 'Sem aquecimento')),
      segmented('Métrica', available.map(k => [k, assisted && k === 'kg' ? 'Ajuda' : METRICS[k].short ?? METRICS[k].label]), key, k => { metric = k; draw(); })),
      points.length > 1 ? h('div', { class: 'chart' }, canvas) : h('p', {}, `Só um treino até agora: ${m.format(points[0].value)}. O gráfico aparece a partir do segundo.`),
      table(['Dia', 'Séries', assisted ? 'Ajuda' : 'Maior carga', '1RM estimado', 'Volume'], [...entries].reverse().map(e => [
        dateFull(e.date), e.sets.map(setText).join(', '), e.kg ? kg(e.kg) : '–', e.oneRm ? kg1(e.oneRm) : '–', e.volume ? volume(e.volume) : '–'])));
    if (points.length > 1) chart = progressChart(canvas, points, m);
  }

  return {
    mounted: draw,
    destroy: () => chart?.destroy(),
    el: h('div', { class: 'stack' },
      h('header', { class: 'page-head' }, h('div', {}, h('a', { class: 'sub', href: '#/exercicios' }, '← Exercícios'), h('h1', {}, name),
        h('p', { class: 'sub' }, `${ctx.data.exercises[name]?.group || 'Sem grupo'} · ${plural(entries.length, 'treino', 'treinos')}`,
          pct == null ? '' : ` · ${signed(pct)} desde ${dateShort(entries[0].date)}`))),
      notes.length ? h('ul', { class: 'card insights' }, notes.map(insightItem)) : '',
      assisted ? h('p', { class: 'notice' }, 'Em exercícios assistidos, a carga é a ajuda da máquina: quanto menor, melhor. Por isso não há recordes nem conselhos de carga.') : '',
      h('div', { class: 'kpis' },
        assisted ? tile('Ajuda no último treino', last(entries).kg ? kg(last(entries).kg) : 'nenhuma', last(entries)) : tile('Maior carga', best.kg && kg(best.kg.kg), best.kg, best.kg && `${num(best.kg.repsAtTop ?? 0)} rep. · ${dateShort(best.kg.date)}`),
        tile('Melhor 1RM estimado', best.oneRm && kg1(best.oneRm.oneRm), best.oneRm),
        best.kg && !assisted ? tile('Maior volume num treino', best.volume && volume(best.volume.volume), best.volume) : tile('Mais repetições', best.reps && num(best.reps.reps), best.reps),
        strong && tile('Melhor série em volume', volume(strong.volume), strong, `${setText(strong.set)} · ${dateShort(strong.date)}`),
        session && tile('Mais repetições num treino', num(session.total), session)),
      card,
      byReps.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, 'Recordes por número de repetições'),
        h('p', { class: 'sub' }, 'A maior carga que você já fez em cada número de repetições')),
      topRm && h('a', { class: 'sub', href: `#/calculadoras?kg=${topRm.kg}&reps=${topRm.reps}` }, 'Abrir na calculadora de 1RM')),
      h('div', { class: 'table-scroll full' }, h('table', {}, h('thead', {}, h('tr', {}, ['Repetições', 'Maior carga', 'Quando'].map(c => h('th', { scope: 'col' }, c)))),
        h('tbody', {}, byReps.map(r => h('tr', {}, h('td', {}, num1(r.reps)), h('td', {}, h('strong', {}, kg(r.kg))), h('td', {}, dateYear(r.date)))))))) : '',
      mine.length ? h('section', { class: 'card' }, h('h2', {}, 'Recordes'), recordList(mine.slice(0, 10), { showName: false })) : ''),
  };
}
