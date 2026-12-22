import { deleteExercise, saveExercise } from '../api.js';
import { h, toast } from '../dom.js';
import { EQUIPMENT_ALL, exerciseInfo, LIBRARY, similarNames, TYPES } from '../library.js';

const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);
const options = (list, current, empty) => [
  !current && h('option', { value: '' }, empty),
  list.map(([value, label]) => h('option', { value, selected: value === current }, label))];

/**
 * Criar ou corrigir um exercício. `onUse`: chamada com um nome que já existe, quando o usuário prefere esse.
 * O nome só pode ser escolhido na criação: ele é o que liga o exercício ao histórico.
 */
export function exerciseForm(ctx, { name = '', isNew = true, onSaved, onUse, onCancel }) {
  const info = isNew ? { group: '', equipment: '', type: '' } : exerciseInfo(name, ctx.data.exercises);
  const names = [...Object.keys(ctx.data.exercises), ...LIBRARY.map(x => x.name)];
  const title = h('input', { name: 'name', value: name, maxLength: 100, required: true, autocomplete: 'off', oninput: () => warn() });
  const equipment = EQUIPMENT_ALL.includes(info.equipment) || !info.equipment ? EQUIPMENT_ALL : [info.equipment, ...EQUIPMENT_ALL];
  const group = h('select', { name: 'group', required: true }, options(ctx.data.groups.map(g => [g, g]), info.group, 'Escolher…'));
  const gear = h('select', { name: 'equipment', required: true }, options(equipment.map(e => [e, e]), info.equipment, 'Escolher…'));
  const type = h('select', { name: 'type', required: true }, options(Object.entries(TYPES), info.type || 'carga'));
  const button = h('button', { class: 'btn btn-primary', type: 'submit' }, isNew ? 'Criar exercício' : 'Salvar');
  const alerts = h('div', { 'aria-live': 'polite' });
  // Fica no formulário porque a janela de escolha cobre os avisos do site
  const error = h('p', { class: 'form-error', role: 'alert' });

  function warn() {
    if (!isNew) return;
    const { same, close } = similarNames(title.value, names);
    const found = same ? [same] : close;
    button.disabled = !!same;
    alerts.replaceChildren(...(found.length ? [h('div', { class: 'notice' },
      h('p', {}, same ? 'Este exercício já existe:' : 'Já existe algo parecido. Se for o mesmo, use o que já existe, para o histórico não se dividir:'),
      h('div', { class: 'actions' }, found.map(n => h('button', { class: 'btn', type: 'button', onclick: () => onUse(n) }, n))))] : []));
  }
  warn();

  return h('form', {
    class: 'stack',
    async onsubmit(e) {
      e.preventDefault();
      button.disabled = true;
      error.textContent = '';
      const exercise = { name: isNew ? title.value.trim().replace(/\s+/g, ' ') : name, group: group.value, equipment: gear.value, type: type.value };
      try {
        const next = await saveExercise(exercise, isNew, ctx.data);
        toast(isNew ? 'Exercício criado.' : 'Exercício salvo.');
        onSaved(next, exercise.name);
      } catch (err) {
        button.disabled = false;
        if (err.code === 'auth') ctx.onError(err); else error.textContent = err.message;
      }
    },
  },
  isNew ? field('Nome', title) : '', alerts,
  h('div', { class: 'fields' }, field('Grupo muscular', group), field('Equipamento', gear)),
  field('O que anotar em cada série', type), error,
  h('div', { class: 'actions' }, button, onCancel && h('button', { class: 'btn', type: 'button', onclick: onCancel }, 'Voltar')));
}

export function deleteButton(ctx, name) {
  return h('button', {
    class: 'btn btn-danger', type: 'button',
    async onclick(e) {
      if (!confirm(`Apagar o exercício "${name}"?`)) return;
      const button = e.currentTarget;
      button.disabled = true;
      try {
        ctx.setData(await deleteExercise(name, ctx.data), { render: false });
        toast('Exercício apagado.');
        location.replace('#/exercicios');
      } catch (err) {
        button.disabled = false;
        ctx.onError(err);
      }
    },
  }, 'Apagar exercício');
}
