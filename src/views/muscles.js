import { h, withTooltip } from '../dom.js';
import { num, num1, volume } from '../format.js';
import { compareShares, muscleShare, NO_GROUP } from '../stats.js';
import { segmented, table } from '../ui.js';

const METRICS = { sets: { label: 'Séries', format: num }, volume: { label: 'Volume', format: volume } };
let metric = 'sets';

const points = n => { const r = Math.round(n * 100); return r === 0 ? 'igual' : `${r > 0 ? '+' : '−'}${Math.abs(r)} p.p.`; };

/** Quanto do treino foi para cada grupo muscular. `before`: treinos do período anterior, ou null. */
export function musclesCard(sessions, exercises, { before = null, beforeLabel = 'período anterior', weeks = 0 } = {}) {
  const card = h('section', { class: 'card' });
  function draw() {
    const m = METRICS[metric];
    const old = before?.length ? muscleShare(before, exercises, metric) : null;
    const now = muscleShare(sessions, exercises, metric);
    const groups = old ? compareShares(now, old) : now;
    const max = groups[0]?.share ?? 1;
    const delta = g => points(g.change);
    const perWeek = metric === 'sets' && weeks;
    card.replaceChildren(
      h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, 'Distribuição muscular'),
        h('p', { class: 'sub' }, metric === 'sets' ? 'Séries por grupo, sem aquecimento' : 'Carga × repetições por grupo, sem aquecimento',
          old && `. À direita, a mudança em pontos percentuais (p.p.) vs. ${beforeLabel}.`)),
      segmented('Medida', Object.entries(METRICS).map(([k, v]) => [k, v.label]), metric, k => { metric = k; draw(); })),
      groups.length ? h('ul', { class: `bars share${old ? ' compared' : ''}` }, groups.map(g => withTooltip(h('li', { tabIndex: 0 },
        h('span', { class: 'bar-label' }, g.group),
        h('span', { class: 'bar-track' }, h('span', { class: `bar${g.group === NO_GROUP ? ' muted' : ''}`, style: { width: `${(g.share / max) * 100}%` } })),
        h('span', { class: 'bar-value' }, m.format(g.value)),
        h('span', { class: 'bar-value sub' }, `${num(g.share * 100)}%`),
        old && h('span', { class: 'bar-value sub' }, delta(g))),
      g.group, [[m.format(g.value), m.label.toLowerCase()], perWeek && [num1(g.value / weeks), 'por semana'], old && [delta(g), `vs. ${beforeLabel}`]].filter(Boolean))))
        : h('p', { class: 'sub' }, 'Nenhuma série com carga e repetições no período.'),
      groups.length ? table(['Grupo', m.label, 'Parte do total', perWeek && 'Por semana', old && `Vs. ${beforeLabel}`].filter(Boolean),
        groups.map(g => [g.group, m.format(g.value), `${num(g.share * 100)}%`, perWeek && num1(g.value / weeks), old && delta(g)].filter(Boolean))) : '');
  }
  draw();
  return card;
}
