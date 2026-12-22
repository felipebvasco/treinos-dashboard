import { classify } from '../api.js';
import { h, toast } from '../dom.js';

export const ungrouped = data => Object.keys(data.exercises).filter(n => !data.exercises[n].group).sort();

/** Formulário de grupo muscular para uma lista de exercícios. */
export function groupForm(ctx, names) {
  const { data } = ctx;
  const selects = names.map(name => {
    const current = data.exercises[name]?.group || '';
    return h('select', { name, 'data-before': current },
      h('option', { value: '' }, 'Escolher…'),
      data.groups.map(g => h('option', { value: g, selected: g === current }, g)));
  });
  const button = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Salvar grupos');
  return h('form', {
    class: 'group-form',
    async onsubmit(e) {
      e.preventDefault();
      const items = selects.filter(s => s.value && s.value !== s.dataset.before).map(s => ({ name: s.name, group: s.value }));
      if (!items.length) return toast('Nenhuma mudança para salvar.');
      button.disabled = true;
      try {
        ctx.setData(await classify(items, ctx.data));
        toast('Grupos salvos.');
      } catch (err) {
        button.disabled = false;
        ctx.onError(err);
      }
    },
  },
  h('div', { class: 'group-list' }, names.map((name, i) => h('label', { class: 'group-row' }, h('span', {}, name), selects[i]))),
  button);
}
