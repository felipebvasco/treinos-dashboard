import { h, icon } from '../dom.js';
import { dateFull, minutes, monthLong, num1, plural, setText, time, volume } from '../format.js';
import { dayKey, topSet } from '../stats.js';
import { fold } from '../catalog.js';
import { exerciseLink } from '../ui.js';

const TYPES = { warmup: 'Aquecimento', failure: 'Falha', dropset: 'Drop set' };
const PAGE = 30;

function exerciseBlock(x) {
  const top = topSet(x);
  return h('div', { class: 'exercise' },
    h('div', { class: 'exercise-head' }, h('h4', {}, h('a', { href: exerciseLink(x.name) }, x.name)), top && h('span', {}, `melhor: ${setText(top)}`)),
    x.notes && h('p', { class: 'exercise-notes' }, x.notes),
    h('ol', { class: 'sets' }, x.sets.map(s => h('li', {}, h('strong', {}, setText(s)),
      s.rpe != null && h('span', {}, `RPE ${num1(s.rpe)}`),
      TYPES[s.type] && h('span', { class: 'tag' }, TYPES[s.type])))));
}

function sessionCard(s, open) {
  const body = h('div', { class: 'session-body' });
  // As séries só são montadas quando o treino é aberto: a lista fica leve com anos de histórico
  const fill = () => { if (!body.childElementCount) body.append(...(s.description ? [h('p', {}, s.description)] : []), ...s.exercises.map(exerciseBlock)); };
  if (open) fill();
  return h('details', { class: 'card session', open, ontoggle: fill },
    h('summary', {}, h('div', {}, h('h3', {}, s.title || 'Treino'), h('p', { class: 'sub' }, `${dateFull(s.date)}, ${time(s.date)}`)),
      h('p', { class: 'session-stats' }, h('span', {}, minutes(s.minutes)), h('span', {}, plural(s.sets, 'série', 'séries')), h('span', {}, volume(s.volume)))),
    body);
}

export function historyView(ctx, params) {
  const all = [...ctx.data.sessions].reverse();
  let day = params.get('dia');
  let limit = PAGE;
  const list = h('div', { class: 'stack' });
  const search = h('input', { type: 'search', placeholder: 'Buscar treino ou exercício', 'aria-label': 'Buscar treino ou exercício',
    oninput: () => { day = null; limit = PAGE; draw(); } });

  function draw() {
    const q = fold(search.value.trim());
    const found = all.filter(s => (day ? dayKey(s.date) === day : !q || fold(s.title).includes(q) || s.exercises.some(x => fold(x.name).includes(q))));
    const out = [h('p', { class: 'sub', 'aria-live': 'polite' }, plural(found.length, 'treino', 'treinos'),
      day && h('span', {}, ' neste dia. ', h('a', { href: '#/historico' }, 'Ver todos')))];
    let month = '';
    for (const s of found.slice(0, limit)) {
      if (monthLong(s.date) !== month) out.push(h('h2', { class: 'month' }, month = monthLong(s.date)));
      out.push(sessionCard(s, !!day));
    }
    if (found.length > limit) {
      out.push(h('button', { class: 'btn', type: 'button', onclick: () => { limit += PAGE; draw(); } }, 'Mostrar mais'));
    }
    list.replaceChildren(...out);
  }
  draw();
  return { el: h('div', { class: 'stack' }, h('header', { class: 'page-head' }, h('h1', {}, 'Histórico'),
    h('label', { class: 'search' }, icon('search'), search)), list) };
}
