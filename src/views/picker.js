import { exerciseArt } from '../body.js';
import { fold } from '../catalog.js';
import { h, hideKeyboard, icon } from '../dom.js';
import { plural } from '../format.js';
import { EQUIPMENT_ALL, exerciseInfo, LIBRARY, matches } from '../library.js';
import { groupOrder } from '../stats.js';
import { exerciseForm } from './exerciseForm.js';

const PAGE = 40;

/**
 * Janela para escolher exercícios: primeiro os do usuário, depois o banco. Fica aberta para adicionar vários.
 * Fica fora do formulário do treino, senão o Enter da busca o salvaria. Devolve a janela, para quem abriu poder fechá-la.
 */
export function openPicker(ctx, { chosen, onAdd, onRemove, onClose }) {
  const before = new Set(chosen);
  const added = new Set();
  let query = '';
  let group = '';
  let gear = '';
  let shown = PAGE;
  const body = h('div', { class: 'picker-body' });
  const done = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => dialog.close() }, 'Concluir');
  const dialog = h('dialog', { class: 'picker', 'aria-label': 'Adicionar exercícios', onclose: () => { dialog.remove(); onClose(); } }, body);

  const all = () => {
    const mine = Object.keys(ctx.data.exercises).sort((a, b) => a.localeCompare(b));
    const english = new Map(LIBRARY.map(x => [x.name, x.english]));
    return [
      ...mine.map(name => ({ ...exerciseInfo(name, ctx.data.exercises), english: english.get(name), mine: true })),
      ...LIBRARY.filter(x => !Object.hasOwn(ctx.data.exercises, x.name)),
    ];
  };

  function toggle(x) {
    if (added.has(x.name)) { added.delete(x.name); onRemove(x.name); } else { added.add(x.name); onAdd(x); }
  }

  function row(x) {
    const fixed = before.has(x.name);
    const state = h('span', { class: 'pick-state', 'aria-hidden': 'true' });
    const button = h('button', { class: 'pick', type: 'button', disabled: fixed, onclick: () => { toggle(x); paint(); } },
      exerciseArt(x.name, x.group),
      h('span', { class: 'pick-text' }, h('strong', {}, x.name), h('span', { class: 'sub' }, [x.group || 'Sem grupo', x.equipment].filter(Boolean).join(' · '))),
      state);
    const paint = () => {
      const on = fixed || added.has(x.name);
      button.setAttribute('aria-pressed', String(on));
      state.textContent = on ? '✓' : '+';
      done.textContent = added.size ? `Concluir (${added.size})` : 'Concluir';
    };
    paint();
    return h('li', {}, button);
  }

  function search() {
    const list = h('div', { class: 'picker-list' });
    const count = h('p', { class: 'sub', 'aria-live': 'polite' });
    const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Grupo muscular' });
    const draw = () => {
      const everything = all();
      const phrase = fold(query.trim());
      const scrolled = chips.scrollLeft;
      chips.replaceChildren(...['', ...groupOrder(everything.map(x => x.group).filter(Boolean), ctx.data.groups)].map(g => h('button', {
        type: 'button', 'aria-pressed': String(g === group),
        onclick: () => { group = g; shown = PAGE; draw(); chips.querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); },
      }, g || 'Todos')));
      chips.scrollLeft = scrolled;
      const found = everything.filter(x => (!group || x.group === group) && (!gear || x.equipment === gear) && matches(x, query))
        // Quem tem o texto digitado inteiro no nome vem antes de quem só tem as palavras
        .sort((a, b) => fold(b.name).includes(phrase) - fold(a.name).includes(phrase));
      count.textContent = plural(found.length, 'exercício', 'exercícios');
      const visible = found.slice(0, shown);
      const section = (label, items) => items.length ? h('section', {}, h('h3', {}, label), h('ul', { class: 'picks' }, items.map(row))) : '';
      list.replaceChildren(
        section('Seus exercícios', visible.filter(x => x.mine)), section('Banco de exercícios', visible.filter(x => !x.mine)),
        found.length > shown ? h('button', { class: 'btn', type: 'button', onclick: () => {
          const from = shown;
          shown += PAGE;
          draw();
          [...list.querySelectorAll('.pick')].slice(from).find(b => !b.disabled)?.focus();
        } }, 'Mostrar mais') : '',
        h('div', { class: 'picker-new' }, h('p', { class: 'sub' }, found.length ? 'Não é nenhum destes?' : 'Nenhum exercício encontrado.'),
          h('button', { class: 'btn', type: 'button', onclick: create }, query.trim() ? `Criar "${query.trim()}"` : 'Criar exercício')));
    };
    const input = h('input', { type: 'search', value: query, placeholder: 'Buscar', 'aria-label': 'Buscar por nome, músculo ou equipamento', enterkeyhint: 'search', onkeydown: hideKeyboard, oninput: e => { query = e.target.value; shown = PAGE; draw(); } });
    const select = h('select', { 'aria-label': 'Equipamento', onchange: e => { gear = e.target.value; shown = PAGE; draw(); } },
      h('option', { value: '' }, 'Equipamento'), EQUIPMENT_ALL.map(e => h('option', { value: e, selected: e === gear }, e)));
    body.replaceChildren(
      h('header', { class: 'picker-head' }, h('div', { class: 'card-head' }, h('h2', {}, 'Adicionar exercícios'), done),
        h('div', { class: 'picker-search' }, h('label', { class: 'search' }, icon('search'), input), select), chips, count), list);
    draw();
  }

  function create() {
    const back = () => { search(); body.querySelector('input').focus(); };
    body.replaceChildren(h('div', { class: 'picker-form' }, h('h2', {}, 'Criar exercício'),
      exerciseForm(ctx, {
        name: query.trim(),
        onCancel: back,
        onUse: name => { query = name; group = ''; gear = ''; back(); },
        onSaved: (next, name) => {
          ctx.setData(next, { render: false });
          toggle(exerciseInfo(name, next.exercises));
          query = ''; group = ''; gear = '';
          dialog.close();
        },
      })));
    body.querySelector('input').focus();
  }

  search();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
