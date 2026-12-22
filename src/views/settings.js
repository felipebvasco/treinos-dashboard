import { isDemo } from '../api.js';
import { h } from '../dom.js';
import { groupForm, ungrouped } from './groups.js';

const THEMES = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']];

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
    h('section', { class: 'card' }, h('h2', {}, 'Aparência'),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Tema' }, THEMES.map(([value, label]) =>
        h('button', { type: 'button', 'aria-pressed': String(value === theme), onclick: () => setTheme(value) }, label)))),
    rest.length ? h('section', { class: 'card' }, h('details', { class: 'fold' }, h('summary', {}, h('h2', {}, 'Grupos musculares')),
      h('p', { class: 'sub' }, 'Corrija aqui se algum exercício estiver no grupo errado.'), groupForm(ctx, rest))) : '',
    !isDemo && h('section', { class: 'card' }, h('h2', {}, 'Dados e acesso'),
      h('p', { class: 'sub' }, 'Os treinos ficam na sua planilha, e cada CSV enviado fica guardado no seu Drive.'),
      h('div', { class: 'actions' },
        data.sheetUrl && h('a', { class: 'btn', href: data.sheetUrl, target: '_blank', rel: 'noopener' }, 'Abrir planilha'),
        h('button', { class: 'btn', type: 'button', onclick: ctx.signOut }, 'Sair deste aparelho')))) };
}
