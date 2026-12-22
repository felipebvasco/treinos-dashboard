import { h } from '../dom.js';
import { dateFull, minutes, monthLong, num, plural, volume } from '../format.js';
import { exerciseHistory, latestRecords, records } from '../progress.js';
import { monthKey, monthReport, monthsOf } from '../stats.js';
import { exerciseLink, kpi, recordList } from '../ui.js';
import { musclesCard } from './muscles.js';

let refocus = false;

export function reportView(ctx, params) {
  const { sessions, exercises } = ctx.data;
  const now = new Date();
  if (!sessions.length) {
    return { el: h('div', { class: 'card empty' }, h('h1', {}, 'Nenhum treino ainda'), h('a', { class: 'btn btn-primary', href: '#/importar' }, 'Importar CSV')) };
  }
  const months = monthsOf(sessions, now);
  const current = months.find(m => monthKey(m) === params.get('mes')) ?? months[0];
  const r = monthReport(sessions, current, now);
  const { totals: t, before } = r;
  const fresh = latestRecords(records(exerciseHistory(sessions)).filter(x => x.date >= r.from && x.date < r.to));
  const picker = h('select', { 'aria-label': 'Mês', onchange: () => { refocus = true; location.hash = `#/relatorio?mes=${picker.value}`; } },
    months.map(m => h('option', { value: monthKey(m), selected: m === current }, monthLong(m))));
  const than = r.ongoing ? 'mesmo ponto do mês anterior' : 'mês anterior';

  // Trocar o mês redesenha a tela: devolve o foco ao seletor
  const mounted = () => { if (refocus) picker.focus(); refocus = false; };
  return { mounted, el: h('div', { class: 'stack' },
    h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Relatório mensal'),
      h('p', { class: 'sub' }, r.ongoing ? 'Mês em andamento' : `${plural(r.days, 'dia treinado', 'dias treinados')}`)), h('div', { class: 'picker' }, picker)),
    !t.workouts ? h('div', { class: 'card empty' }, h('h2', {}, 'Nenhum treino neste mês')) : [
      h('div', { class: 'kpis' },
        kpi('Treinos', num(t.workouts), t.workouts, before?.workouts, plural(r.days, 'dia treinado', 'dias treinados'), than),
        kpi('Volume', volume(t.volume), t.volume, before?.volume, 'no mês', than),
        kpi('Séries', num(t.sets), t.sets, before?.sets, 'no mês', than),
        kpi('Repetições', num(r.reps), r.reps, before?.reps, 'no mês', than),
        kpi('Tempo de treino', minutes(r.minutes || null), r.minutes, before?.minutes, 'no mês', than),
        kpi('Recordes', num(fresh.length), 0, 0, fresh.length === 1 ? 'exercício com marca nova' : 'exercícios com marca nova')),
      h('div', { class: 'two' },
        musclesCard(r.sessions, exercises, { before: r.beforeSessions, beforeLabel: than }),
        h('div', { class: 'stack' },
          h('section', { class: 'card' }, h('h2', {}, 'Treino de maior volume'),
            r.best ? h('p', {}, h('strong', {}, r.best.title), ` · ${dateFull(r.best.date)} · ${volume(r.best.volume)}`) : h('p', { class: 'sub' }, 'Nenhum treino com carga.')),
          h('section', { class: 'card' }, h('h2', {}, 'Exercícios mais feitos'),
            h('ul', { class: 'plain' }, r.top.map(e => h('li', { class: 'record' }, h('a', { href: exerciseLink(e.name) }, h('strong', {}, e.name)),
              h('p', { class: 'record-value' }, plural(e.sets, 'série', 'séries')))))))),
      h('section', { class: 'card' }, h('h2', {}, 'Recordes do mês'), h('p', { class: 'sub' }, 'O mais recente de cada exercício'),
        fresh.length ? recordList(fresh) : h('p', { class: 'sub' }, 'Nenhum recorde neste mês.'))]) };
}
