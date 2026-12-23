import { deleteWorkout, isDemo, saveWorkout } from '../api.js';
import { bodyMap, exerciseArt } from '../body.js';
import { h, hideKeyboard, toast } from '../dom.js';
import { dateShort, plural, setText } from '../format.js';
import { GOALS, preferences } from '../goals.js';
import { exerciseInfo, isKnown } from '../library.js';
import { exerciseHistory } from '../progress.js';
import { exerciseLink } from '../ui.js';
import { lastDone, musclesOf, newItem, setCount, workoutsOf } from '../workouts.js';
import { openPicker } from './picker.js';

const RESTS = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];
const restText = s => (!s ? 'Sem descanso' : s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)}min${s % 60}` : `${s / 60} min`);
const link = id => `#/treinos?id=${encodeURIComponent(id)}`;
const newId = () => crypto.randomUUID?.() ?? `t-${Date.now()}`;

// Edição em andamento. Fica fora da tela para sobreviver a uma ida a outra aba do site
let draft = null;
const snapshot = d => JSON.stringify([d.name, d.exercises]);
const start = (workout, isNew) => { draft = { ...structuredClone(workout), isNew }; draft.saved = isNew ? '' : snapshot(draft); };
const unsaved = () => draft && snapshot(draft) !== (draft.saved || snapshot({ name: '', exercises: [] }));
addEventListener('beforeunload', e => { if (unsaved()) e.preventDefault(); });

export function workoutsView(ctx, params) {
  const all = workoutsOf(ctx.data);
  const workout = all.find(w => w.id === params.get('id'));
  if (params.has('novo')) {
    if (!draft?.isNew && mayDiscard()) start({ id: newId(), name: '', exercises: [] }, true);
    return editor(ctx);
  }
  if (workout && params.has('editar')) {
    // Sem mudanças pendentes, recomeça do que está salvo: pode ter mudado em outro aparelho
    if (draft?.id === workout.id ? !unsaved() : mayDiscard()) start(workout, false);
    return editor(ctx);
  }
  return workout ? detail(ctx, workout) : list(ctx, all);
}

const draftLink = () => (draft.isNew ? '#/treinos?novo=1' : `${link(draft.id)}&editar=1`);

/** Antes de abrir outro treino para editar. Se a pessoa não quiser perder as mudanças, volta para elas. */
function mayDiscard() {
  if (!unsaved() || confirm(`Há mudanças não salvas em ${draft.name.trim() || 'um treino novo'}. Descartar?`)) return true;
  location.replace(draftLink());
  return false;
}

const oldScript = ctx => !isDemo && ctx.data.workouts === undefined;

const draftNotice = redraw => unsaved() ? h('div', { class: 'notice' }, h('p', {}, `Há mudanças não salvas em ${draft.name.trim() || 'um treino novo'}.`),
  h('div', { class: 'actions' }, h('a', { class: 'btn', href: draftLink() }, 'Continuar editando'),
    h('button', { class: 'btn', type: 'button', onclick: () => { draft = null; redraw(); } }, 'Descartar'))) : '';

function list(ctx, all) {
  const { data } = ctx;
  const el = h('div', { class: 'stack' });
  const draw = () => el.replaceChildren(
    h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Treinos'), h('p', { class: 'sub' }, 'O que você planeja fazer em cada dia')),
      h('a', { class: 'btn btn-primary', href: '#/treinos?novo=1' }, 'Novo treino')),
    oldScript(ctx) ? h('p', { class: 'notice' }, 'Para salvar treinos, o Apps Script precisa da versão nova do Code.gs. O passo a passo está no guia, em "Atualizar o script no futuro".') : '',
    draftNotice(draw),
    !data.workouts && all.length ? h('p', { class: 'sub' }, 'Montados a partir do seu histórico, com o que você fez na última vez. Eles vão para a planilha quando você salvar uma mudança ou criar um treino.') : '',
    all.length ? h('ul', { class: 'workouts' }, all.map(w => {
      const { main, also } = musclesOf(w, data.exercises);
      const last = lastDone(w, data.sessions);
      return h('li', {}, h('a', { class: 'card workout', href: link(w.id) }, bodyMap(main, also),
        h('span', { class: 'workout-text' }, h('strong', {}, w.name),
          h('span', { class: 'sub' }, `${plural(w.exercises.length, 'exercício', 'exercícios')} · ${plural(setCount(w), 'série', 'séries')}`),
          h('span', {}, main.slice(0, 3).join(', ')),
          h('span', { class: 'sub' }, last ? `Último: ${dateShort(last.date)}` : 'Ainda não feito'))));
    })) : h('div', { class: 'card empty' }, h('h2', {}, 'Nenhum treino planejado'), h('p', {}, 'Crie um e escolha os exercícios.')));
  draw();
  return { el };
}

function detail(ctx, workout) {
  const { data } = ctx;
  const history = exerciseHistory(data.sessions);
  const { main, also } = musclesOf(workout, data.exercises);
  const last = lastDone(workout, data.sessions);
  const el = h('div', { class: 'stack' });
  const draw = () => el.replaceChildren(
    h('header', { class: 'page-head' }, h('div', {}, h('a', { class: 'sub', href: '#/treinos' }, '← Treinos'), h('h1', {}, workout.name),
      h('p', { class: 'sub' }, [plural(workout.exercises.length, 'exercício', 'exercícios'), plural(setCount(workout), 'série', 'séries'), last && `último em ${dateShort(last.date)}`].filter(Boolean).join(' · '))),
    h('div', { class: 'actions' },
      h('a', { class: 'btn btn-primary', href: `${link(workout.id)}&editar=1` }, 'Editar'),
      h('button', { class: 'btn', type: 'button', onclick: () => {
        if (unsaved() && !confirm('Há outro treino com mudanças não salvas. Descartar?')) return;
        start({ ...workout, id: newId(), name: `${workout.name.slice(0, 52)} (cópia)` }, true);
        location.hash = '#/treinos?novo=1';
      } }, 'Duplicar'),
      h('button', { class: 'btn btn-danger', type: 'button', onclick: remove }, 'Apagar'))),
    draftNotice(draw),
    h('div', { class: 'plan' },
      h('section', { class: 'card plan-map' }, bodyMap(main, also), h('p', { class: 'sub' }, main.join(', '))),
      h('ol', { class: 'card plan-list' }, workout.exercises.map(x => {
        const info = exerciseInfo(x.name, data.exercises);
        const before = history.get(x.name)?.at(-1);
        const page = Object.hasOwn(data.exercises, x.name) || isKnown(x.name);
        const href = `${exerciseLink(x.name)}&treino=${encodeURIComponent(workout.id)}`;
        const art = exerciseArt(x.name, info.group);
        // O nome ao lado já é o link para quem usa teclado ou leitor de tela
        return h('li', { class: 'plan-item' }, page ? h('a', { class: 'plan-art', href, tabindex: '-1', 'aria-hidden': 'true' }, art) : art, h('div', {},
          h('strong', {}, page ? h('a', { href }, x.name) : x.name),
          h('p', {}, `${plural(x.sets, 'série', 'séries')}${x.reps ? ` × ${x.reps}` : ''}${x.rest ? ` · descanso ${restText(x.rest)}` : ''}`),
          before ? h('p', { class: 'sub' }, `Última vez, ${dateShort(before.date)}: ${before.sets.map(setText).join(', ')}`) : '',
          x.notes ? h('p', { class: 'sub plan-notes' }, x.notes) : ''));
      }))));

  async function remove(e) {
    if (!confirm(`Apagar o treino "${workout.name}"? O histórico do que você já fez continua.`)) return;
    const button = e.currentTarget;
    button.disabled = true;
    try {
      ctx.setData(await deleteWorkout(workout.id, data), { render: false });
      if (draft?.id === workout.id) draft = null;
      toast('Treino apagado.');
      location.replace('#/treinos');
    } catch (err) {
      button.disabled = false;
      ctx.onError(err);
    }
  }
  draw();
  return { el };
}

function editor(ctx) {
  const d = draft;
  let picker;
  const { reps } = GOALS[preferences(ctx.data.settings).goal];
  const items = h('ol', { class: 'edit-list' });
  const error = h('p', { class: 'form-error', role: 'alert' });
  const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);

  function move(i, by) {
    const [x] = d.exercises.splice(i, 1);
    d.exercises.splice(i + by, 0, x);
    draw();
    const buttons = [...items.children[i + by].querySelectorAll('[data-move]')];
    (buttons.find(b => Number(b.dataset.move) === by && !b.disabled) ?? buttons.find(b => !b.disabled))?.focus();
  }

  function item(x, i) {
    const info = exerciseInfo(x.name, ctx.data.exercises);
    const label = { tempo: 'Tempo', distancia: 'Tempo ou distância' }[info.type] ?? 'Repetições';
    const rests = [...new Set([...RESTS, x.rest])].sort((a, b) => a - b);
    const mover = (by, text, sign) => h('button', { class: 'btn icon-btn', type: 'button', 'data-move': String(by), 'aria-label': `${text} ${x.name}`, disabled: !d.exercises[i + by], onclick: () => move(i, by) }, sign);
    return h('li', { class: 'card edit-item' },
      h('div', { class: 'edit-head' }, exerciseArt(x.name, info.group), h('div', {}, h('strong', {}, x.name), h('p', { class: 'sub' }, info.group || 'Sem grupo')),
        h('div', { class: 'edit-buttons' }, mover(-1, 'Subir', '↑'), mover(1, 'Descer', '↓'),
          h('button', { class: 'btn icon-btn', type: 'button', 'aria-label': `Tirar ${x.name}`, onclick: () => { d.exercises.splice(i, 1); draw(); add.focus(); } }, '✕'))),
      h('div', { class: 'edit-fields' },
        field('Séries', h('input', { type: 'number', min: '1', max: '20', inputmode: 'numeric', required: true, value: String(x.sets), oninput: e => { x.sets = Number(e.target.value); } })),
        field(label, h('input', { value: x.reps, maxLength: 20, autocomplete: 'off', oninput: e => { x.reps = e.target.value; } })),
        field('Descanso', h('select', { onchange: e => { x.rest = Number(e.target.value); } }, rests.map(s => h('option', { value: String(s), selected: s === x.rest }, restText(s)))))),
      field('Observações', h('input', { value: x.notes, maxLength: 500, autocomplete: 'off', oninput: e => { x.notes = e.target.value; } })));
  }

  const draw = () => items.replaceChildren(...d.exercises.map(item));
  const add = h('button', { class: 'btn', type: 'button', onclick: () => {
    error.textContent = '';
    picker = openPicker(ctx, {
      chosen: d.exercises.map(x => x.name),
      onAdd: x => d.exercises.push(newItem(x, reps)),
      onRemove: name => { d.exercises.splice(d.exercises.findLastIndex(x => x.name === name), 1); },
      onClose: () => { draw(); add.focus(); },
    });
  } }, '+ Adicionar exercícios');
  const back = d.isNew ? '#/treinos' : link(d.id);
  const button = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Salvar treino');
  const el = h('form', {
    class: 'stack editor',
    onkeydown: hideKeyboard,
    async onsubmit(e) {
      e.preventDefault();
      error.textContent = '';
      if (!d.exercises.length) { error.textContent = 'Adicione pelo menos um exercício.'; return add.focus(); }
      button.disabled = true;
      button.textContent = 'Salvando…';
      const { id, exercises } = d;
      const sent = snapshot(d);
      try {
        ctx.setData(await saveWorkout({ id, name: d.name.trim(), exercises }, ctx.data), { render: false });
        toast('Treino salvo.');
        // Se algo foi digitado durante o envio, a edição continua aberta com o que falta salvar
        if (snapshot(d) !== sent) { d.saved = sent; d.isNew = false; button.disabled = false; button.textContent = 'Salvar treino'; return; }
        if (draft === d) draft = null;
        if (el.isConnected) location.replace(link(id));
      } catch (err) {
        button.disabled = false;
        button.textContent = 'Salvar treino';
        ctx.onError(err);
      }
    },
  },
  h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, d.isNew ? 'Novo treino' : 'Editar treino'))),
  field('Nome do treino', h('input', { name: 'name', value: d.name, maxLength: 60, required: true, autocomplete: 'off', placeholder: 'Ex.: Push, Pernas, Superior', oninput: e => { d.name = e.target.value; } })),
  items, h('div', {}, add), error,
  h('div', { class: 'actions editor-actions' }, button,
    h('button', { class: 'btn', type: 'button', onclick: () => { if (unsaved() && !confirm('Descartar as mudanças?')) return; draft = null; location.replace(back); } }, 'Cancelar')));
  draw();
  return { el, destroy: () => picker?.close() };
}
