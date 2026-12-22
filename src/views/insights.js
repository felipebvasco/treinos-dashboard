import { h, withTooltip } from '../dom.js';
import { num1, plural } from '../format.js';
import { analyze, condense, RULES } from '../insights.js';
import { preferences } from '../goals.js';
import { insightItem, table } from '../ui.js';
import { ungrouped } from './groups.js';

const STATUS = { low: 'abaixo', ok: 'na meta', high: 'acima' };

function targets(groups, weeks) {
  const max = Math.max(...groups.map(g => Math.max(g.total, g.target[1]))) * 1.05;
  const pos = n => `${(n / max) * 100}%`;
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, 'Séries por semana e meta'),
      h('p', { class: 'sub' }, `Média das últimas ${weeks} semanas completas. Músculos que ajudam num exercício contam meia série.`)),
    h('div', { class: 'legend sub' }, h('span', { class: 'key direct' }), 'diretas', h('span', { class: 'key indirect' }), 'indiretas', h('span', { class: 'key band' }), 'meta')),
    h('ul', { class: 'bars targets' }, groups.map(g => withTooltip(h('li', { tabIndex: 0 },
      h('span', { class: 'bar-label' }, g.group),
      h('span', { class: 'target-track' },
        h('span', { class: 'band', style: { left: pos(g.target[0]), width: pos(g.target[1] - g.target[0]) } }),
        h('span', { class: 'stack-bar' }, g.direct > 0 && h('span', { class: 'bar', style: { width: pos(g.direct) } }), g.indirect > 0 && h('span', { class: 'bar indirect', style: { width: pos(g.indirect) } }))),
      h('span', { class: 'bar-value' }, num1(g.total)), h('span', { class: 'status sub' }, STATUS[g.status])),
    g.group, [[num1(g.direct), 'diretas'], [num1(g.indirect), 'indiretas'], [`${g.target[0]} a ${g.target[1]}`, 'meta']]))),
    table(['Grupo', 'Diretas', 'Indiretas', 'Total', 'Meta', 'Situação'],
      groups.map(g => [g.group, num1(g.direct), num1(g.indirect), num1(g.total), `${g.target[0]} a ${g.target[1]}`, STATUS[g.status]])));
}

export function insightsView(ctx) {
  if (!ctx.data.sessions.length) {
    return { el: h('div', { class: 'card empty' }, h('h1', {}, 'Sem treinos para analisar'), h('a', { class: 'btn btn-primary', href: '#/importar' }, 'Importar CSV')) };
  }
  const r = analyze(ctx.data, preferences(ctx.data.settings));
  const insights = condense(r.insights);
  const good = insights.filter(i => i.kind === 'good');
  const adjust = insights.filter(i => i.kind !== 'good');
  const pending = ungrouped(ctx.data).length;
  const waiting = [
    !r.enough && !r.paused && `metas semanais e sugestões, a partir de ${RULES.minWeeks} semanas completas`,
    !r.canJudgeStall && !r.paused && `estagnação, a partir de ${RULES.stallSessions} treinos do mesmo exercício ao longo de ${RULES.stallDays / 7} semanas`,
  ].filter(Boolean);

  return { el: h('div', { class: 'stack' },
    h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Insights'),
      h('p', { class: 'sub' }, `Objetivo: ${r.goal.label}, ${plural(r.prefs.days, 'treino', 'treinos')} por semana. `, h('a', { href: '#/config' }, 'Mudar')))),
    waiting.length ? h('p', { class: 'notice' }, `Ainda falta histórico para avaliar: ${waiting.join('; ')}.`) : '',
    pending ? h('a', { class: 'notice notice-link', href: '#/config' }, `${plural(pending, 'exercício sem grupo muscular não conta', 'exercícios sem grupo muscular não contam')} nas séries diretas. Classificar`) : '',
    h('section', { class: 'card' }, h('h2', {}, 'Para ajustar'),
      adjust.length ? h('ul', { class: 'insights' }, adjust.map(insightItem)) : h('p', { class: 'sub' }, 'Nada a ajustar por enquanto.')),
    good.length ? h('section', { class: 'card' }, h('h2', {}, 'Indo bem'), h('ul', { class: 'insights' }, good.map(insightItem))) : '',
    r.enough ? h('section', { class: 'card' }, h('h2', {}, 'Exercícios para experimentar'),
      h('p', { class: 'sub' }, 'Não precisa fazer todos: escolha um ou dois e dê algumas semanas.'),
      r.suggestions.length ? h('ul', { class: 'suggestions' }, r.suggestions.map(s => h('li', {},
        h('div', { class: 'suggestion-head' }, h('strong', {}, s.name), h('span', { class: 'chip' }, s.group), h('span', { class: 'chip' }, s.equipment)),
        h('p', {}, s.tip), h('p', { class: 'sub' }, s.reason))))
        : h('p', { class: 'sub' }, 'Nenhuma sugestão com os equipamentos e as limitações escolhidos.')) : '',
    r.enough ? targets(r.groups, r.weeks) : '',
    h('p', { class: 'sub' }, 'As metas são pontos de partida usuais, não regras. Este site não substitui a orientação de um profissional.')) };
}
