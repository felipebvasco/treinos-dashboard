import { exerciseArt } from '../body.js';
import { progressChart } from '../chart.js';
import { fold } from '../catalog.js';
import { h, icon } from '../dom.js';
import { dateFull, dateShort, dateYear, kg, kg1, num, num1, plural, setText, volume } from '../format.js';
import { analyze } from '../insights.js';
import { preferences } from '../goals.js';
import { bests, bestSet, isAssisted, MAX_REPS_1RM, mostSessionReps, oneRepMax, repRecords, trend } from '../progress.js';
import { groupOrder, NO_GROUP } from '../stats.js';
import { deleteButton, exerciseForm } from './exerciseForm.js';
import { exerciseInfo, isKnown } from '../library.js';
import { moveArt, moveOf } from '../moves.js';
import { helpers, workoutsOf } from '../workouts.js';
import { exerciseLink, insightItem, recordList, segmented, table } from '../ui.js';

const METRICS = {
  oneRm: { label: '1RM estimado', short: '1RM', format: kg1 },
  kg: { label: 'Maior carga', short: 'Carga', format: kg },
  volume: { label: 'Volume', format: volume },
  reps: { label: 'Repetições', format: num },
};
let metric = 'oneRm';
let sort = 'recent';
let group = '';
let query = '';

const signed = n => `${n > 0 ? '+' : ''}${num1(n)}%`;
const last = list => list.at(-1);

export function exercisesView(ctx, params) {
  const name = params.get('nome');
  const known = name && (Object.hasOwn(ctx.data.exercises, name) || isKnown(name));
  if (!known && !ctx.data.sessions.length && !Object.keys(ctx.data.exercises).length) {
    return { el: h('div', { class: 'card empty' }, h('h1', {}, 'Nenhum exercício ainda'), h('a', { class: 'btn btn-primary', href: '#/importar' }, 'Importar CSV')) };
  }
  const result = analyze(ctx.data, preferences(ctx.data.settings));
  if (name && result.history.has(name)) return detail(ctx, result, name, params);
  return known ? untrained(ctx, name, params) : list(ctx, result);
}

/** Tendência em miniatura. Enfeite: os valores estão no texto do cartão e na página do exercício. */
function sparkline(values) {
  if (values.length < 2) return '';
  const [w, hgt, pad] = [100, 28, 4];
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const xy = values.map((v, i) => [(i / (values.length - 1)) * (w - 2 * pad) + pad, range ? hgt - pad - ((v - min) / range) * (hgt - 2 * pad) : hgt / 2]);
  const make = (tag, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const svg = make('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'spark', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  svg.append(make('polyline', { points: xy.map(p => p.map(n => n.toFixed(1)).join(',')).join(' '), 'vector-effect': 'non-scaling-stroke' }));
  return svg;
}

/** Corrigir grupo, equipamento e tipo. */
const editCard = (ctx, name) => h('section', { class: 'card' }, h('details', { class: 'fold' }, h('summary', {}, h('h2', {}, 'Editar exercício')),
  exerciseForm(ctx, { name, isNew: false, onSaved: next => ctx.setData(next) })));

/** Como fazer: as posições inicial e final, os músculos e o passo a passo. */
function howTo(ctx, name) {
  const { group, equipment } = exerciseInfo(name, ctx.data.exercises);
  const move = moveOf(name);
  const also = helpers(name, group);
  const shot = (end, label) => h('figure', {}, moveArt(name, group, end), h('figcaption', { class: 'sub' }, label));
  return h('section', { class: 'card howto' },
    move ? h('div', { class: 'howto-art' }, move.a ? [shot(false, 'Início'), shot(true, 'Fim')] : shot(true, 'Posição')) : h('div', { class: 'howto-art' }, h('figure', {}, exerciseArt(name, group))),
    h('div', { class: 'howto-text' }, h('h2', {}, move ? 'Como fazer' : 'Músculos'),
      h('dl', { class: 'facts' },
        h('div', {}, h('dt', {}, 'Principal'), h('dd', {}, group || NO_GROUP)),
        also.length ? h('div', {}, h('dt', {}, 'Ajudam'), h('dd', {}, also.join(', '))) : '',
        equipment ? h('div', {}, h('dt', {}, 'Equipamento'), h('dd', {}, equipment)) : ''),
      move ? h('ol', {}, move.steps.map(text => h('li', {}, text))) : h('p', { class: 'sub' }, 'Este exercício ainda não tem o desenho da execução.')));
}

/** Volta para o treino de onde a pessoa veio: no app instalado do iPhone não há botão de voltar. */
function backLink(ctx, params) {
  const from = workoutsOf(ctx.data).find(w => w.id === params.get('treino'));
  return h('a', { class: 'sub', href: from ? `#/treinos?id=${encodeURIComponent(from.id)}` : '#/exercicios' }, `← ${from?.name ?? 'Exercícios'}`);
}

function untrained(ctx, name, params) {
  const own = Object.hasOwn(ctx.data.exercises, name);
  return { el: h('div', { class: 'stack' },
    h('header', { class: 'page-head' }, h('div', {}, backLink(ctx, params), h('h1', {}, name),
      h('p', { class: 'sub' }, 'Ainda não treinado. Os gráficos e recordes aparecem depois do primeiro treino.'))),
    howTo(ctx, name), own ? editCard(ctx, name) : '', own ? h('div', {}, deleteButton(ctx, name)) : '') };
}

function exerciseCard({ name, entries, pct, values, muscle }) {
  if (!entries.length) {
    return h('li', {}, h('a', { class: 'card tile', href: exerciseLink(name) }, exerciseArt(name, muscle),
      h('strong', { class: 'tile-name' }, name), h('span', { class: 'sub tile-now' }, 'Ainda não treinado')));
  }
  const now = last(entries);
  return h('li', {}, h('a', { class: 'card tile', href: exerciseLink(name) },
    exerciseArt(name, muscle),
    h('strong', { class: 'tile-name' }, name),
    sparkline(values.slice(-12)),
    h('span', { class: 'tile-now' }, h('strong', {}, now.kg ? kg(now.kg) : now.reps ? `${num(now.reps)} rep.` : '–', now.kg && isAssisted(name) ? h('span', { class: 'sub' }, ' de ajuda') : ''),
      pct == null ? '' : h('span', { class: pct > 0 ? 'up' : 'sub' }, signed(pct))),
    h('span', { class: 'sub tile-meta' }, h('span', {}, plural(entries.length, 'treino', 'treinos')), h('span', {}, dateShort(now.date)))));
}

function list(ctx, { history }) {
  const { exercises } = ctx.data;
  const all = [...history].map(([name, entries]) => ({ name, entries, group: exercises[name]?.group || NO_GROUP, muscle: exerciseInfo(name, exercises).group, ...trend(entries) }))
    .concat(Object.keys(exercises).filter(name => !history.has(name)).map(name => ({ name, entries: [], group: exercises[name].group || NO_GROUP, muscle: exerciseInfo(name, exercises).group, pct: null })));
  const SORTS = {
    recent: ['Recentes', (a, b) => (last(b.entries)?.date ?? 0) - (last(a.entries)?.date ?? 0)],
    progress: ['Evolução', (a, b) => (b.pct ?? -Infinity) - (a.pct ?? -Infinity)],
    name: ['A–Z', () => 0],
  };
  const groups = groupOrder(all.map(e => e.group), ctx.data.groups);
  if (!groups.includes(group)) group = '';
  const box = h('div', { class: 'stack' });
  const count = h('p', { class: 'sub', 'aria-live': 'polite' });
  const controls = h('div', { class: 'stack' });

  function draw() {
    const q = fold(query.trim());
    const found = all.filter(e => (!group || e.group === group) && (fold(e.name).includes(q) || fold(e.group).includes(q)))
      .sort((a, b) => SORTS[sort][1](a, b) || a.name.localeCompare(b.name));
    // A rolagem dos filtros se perderia ao redesenhar
    const scrolled = controls.querySelector('.chips')?.scrollLeft ?? 0;
    controls.replaceChildren(
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Grupo muscular' }, ['', ...groups].map(g =>
        h('button', { type: 'button', 'aria-pressed': String(g === group), onclick: () => { group = g; draw(); controls.querySelector('.chips [aria-pressed="true"]').focus({ preventScroll: true }); } }, g || 'Todos'))),
      segmented('Ordenar', Object.entries(SORTS).map(([k, v]) => [k, v[0]]), sort, k => { sort = k; draw(); }));
    controls.querySelector('.chips').scrollLeft = scrolled;
    count.textContent = plural(found.length, 'exercício', 'exercícios');
    if (!found.length && group) {
      return box.replaceChildren(h('div', {}, h('button', { class: 'btn', type: 'button', onclick: () => { group = ''; draw(); search.focus(); } }, 'Buscar em todos os grupos')));
    }
    box.replaceChildren(...groups.map(g => [g, found.filter(e => e.group === g)]).filter(([, items]) => items.length).map(([g, items]) =>
      h('section', { 'aria-label': g }, h('h2', { class: 'group-title' }, g, h('span', { class: 'sub' }, num(items.length))),
        h('ul', { class: 'tiles' }, items.map(exerciseCard)))));
  }
  const search = h('input', { type: 'search', value: query, placeholder: 'Buscar exercício ou grupo', 'aria-label': 'Buscar exercício ou grupo', oninput: e => { query = e.target.value; draw(); } });
  draw();
  // Ao voltar de um exercício, o filtro escolhido precisa estar à vista
  const mounted = () => {
    const chips = controls.querySelector('.chips');
    const on = chips.querySelector('[aria-pressed="true"]');
    chips.scrollLeft = on.offsetLeft - chips.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2;
  };
  return { mounted, el: h('div', { class: 'stack' },
    h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Exercícios'), h('p', { class: 'sub' }, 'A porcentagem compara o 1RM estimado (ou as repetições, sem carga) do primeiro e do último treino. A linha mostra os últimos 12. ', h('a', { href: '#/calculadoras' }, 'Calculadoras'))),
      h('label', { class: 'search' }, icon('search'), search)),
    controls, count, box) };
}

function detail(ctx, { history, records, insights }, name, params) {
  const entries = history.get(name);
  const best = bests(entries);
  const available = Object.keys(METRICS).filter(k => entries.some(e => e[k]));
  const mine = records.filter(r => r.name === name);
  const notes = insights.filter(i => i.href === exerciseLink(name));
  const { pct, since } = trend(entries);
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
      h('header', { class: 'page-head' }, h('div', {}, backLink(ctx, params), h('h1', {}, name),
        h('p', { class: 'sub' }, `${ctx.data.exercises[name]?.group || NO_GROUP} · ${plural(entries.length, 'treino', 'treinos')}`,
          pct == null ? '' : ` · ${signed(pct)} desde ${dateShort(since)}`))),
      howTo(ctx, name),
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
      mine.length ? h('section', { class: 'card' }, h('h2', {}, 'Recordes'), recordList(mine.slice(0, 10), { showName: false })) : '',
      editCard(ctx, name)),
  };
}
