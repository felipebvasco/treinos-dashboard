import { isDemo, saveSettings } from '../api.js';
import { h, toast } from '../dom.js';
import { EQUIPMENT, GOALS, LIMITS, preferences } from '../goals.js';
import { automationCards } from './automation.js';
import { groupForm, ungrouped } from './groups.js';

const THEMES = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']];

function goalForm(ctx) {
  const prefs = preferences(ctx.data.settings);
  const goals = Object.entries(GOALS).map(([key, g]) => h('label', { class: 'option' },
    h('input', { type: 'radio', name: 'goal', value: key, checked: key === prefs.goal }),
    h('span', {}, h('strong', {}, g.label), h('span', { class: 'sub' }, g.note),
      h('span', { class: 'sub' }, `${g.reps[0]} a ${g.reps[1]} repetições, ${g.sets[0]} a ${g.sets[1]} séries semanais por grupo grande`))));
  const days = h('select', { name: 'days' }, [1, 2, 3, 4, 5, 6, 7].map(n => h('option', { value: String(n), selected: n === prefs.days }, String(n))));
  const checks = (name, options, on) => h('div', { class: 'checks' }, options.map(o =>
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name, value: o, checked: on.includes(o) }), h('span', {}, o))));
  const button = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Salvar objetivo');
  return h('form', {
    class: 'stack',
    async onsubmit(e) {
      e.preventDefault();
      const form = new FormData(e.target);
      const next = { goal: form.get('goal'), days: Number(form.get('days')), equipment: form.getAll('equipment'), limits: form.getAll('limits') };
      if (!next.equipment.length) return toast('Marque pelo menos um equipamento.');
      button.disabled = true;
      try {
        ctx.setData(await saveSettings(next, ctx.data));
        toast('Objetivo salvo.');
      } catch (err) {
        button.disabled = false;
        ctx.onError(err);
      }
    },
  },
  h('fieldset', {}, h('legend', { class: 'sr-only' }, 'Objetivo'), h('div', { class: 'options' }, goals)),
  h('label', { class: 'group-row' }, h('span', {}, 'Treinos por semana'), days),
  h('fieldset', {}, h('legend', {}, 'Equipamentos disponíveis'), checks('equipment', EQUIPMENT, prefs.equipment)),
  h('fieldset', {}, h('legend', {}, 'Evitar exercícios que exigem mais de'), checks('limits', LIMITS, prefs.limits)),
  h('p', { class: 'sub' }, 'Isso só filtra as sugestões. Em caso de dor ou lesão, siga a orientação de um profissional.'),
  h('div', {}, button));
}

export function settingsView(ctx) {
  const { data } = ctx;
  const theme = document.documentElement.dataset.theme || 'auto';
  const setTheme = value => {
    if (value === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = value;
    try { localStorage.setItem('td:theme', value); } catch { /* sem armazenamento: vale até recarregar */ }
    ctx.onTheme();
  };
  const pending = ungrouped(data);
  const rest = Object.keys(data.exercises).filter(n => data.exercises[n].group).sort((a, b) => a.localeCompare(b));

  return { el: h('div', { class: 'stack' }, h('header', { class: 'page-head' }, h('h1', {}, 'Configurações')),
    pending.length ? h('section', { class: 'card' }, h('h2', {}, 'Exercícios sem grupo muscular'),
      h('p', { class: 'sub' }, 'Escolha uma vez; o site lembra nas próximas importações.'), groupForm(ctx, pending)) : '',
    h('section', { class: 'card stack' }, h('div', {}, h('h2', {}, 'Objetivo'), h('p', { class: 'sub' }, 'Define as metas, os insights e as sugestões.')), goalForm(ctx)),
    isDemo ? '' : automationCards(ctx),
    h('section', { class: 'card' }, h('h2', {}, 'Aparência'),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Tema' }, THEMES.map(([value, label]) =>
        h('button', { type: 'button', 'aria-pressed': String(value === theme), onclick: () => setTheme(value) }, label)))),
    rest.length ? h('section', { class: 'card' }, h('details', { class: 'fold' }, h('summary', {}, h('h2', {}, 'Grupos musculares')),
      h('p', { class: 'sub' }, 'Corrija aqui se algum exercício estiver no grupo errado.'), groupForm(ctx, rest))) : '',
    h('section', { class: 'card' }, h('h2', {}, 'Dados e acesso'),
      h('p', { class: 'sub' }, 'Os treinos ficam na sua planilha, e cada CSV enviado fica guardado no seu Drive.'),
      h('div', { class: 'actions' },
        h('a', { class: 'btn', href: '#/importar' }, 'Importar CSV'),
        data.sheetUrl && h('a', { class: 'btn', href: data.sheetUrl, target: '_blank', rel: 'noopener' }, 'Abrir planilha'),
        !isDemo && h('button', { class: 'btn', type: 'button', onclick: ctx.signOut }, 'Sair deste aparelho')))) };
}
