// Peças de tela usadas em mais de uma página.
import { h } from './dom.js';
import { dateShort, kg, kg1, num1 } from './format.js';

/** Ao escolher, a tela é redesenhada: o foco volta para o botão escolhido, para quem usa o teclado. */
export function segmented(label, options, current, onpick) {
  const pick = value => {
    onpick(value);
    document.querySelector(`.segmented[aria-label="${label}"] [aria-pressed="true"]`)?.focus({ preventScroll: true });
  };
  return h('div', { class: 'segmented', role: 'group', 'aria-label': label }, options.map(([value, text]) =>
    h('button', { type: 'button', 'aria-pressed': String(value === current), onclick: () => pick(value) }, text)));
}

export function table(head, rows) {
  return h('details', { class: 'table-view' }, h('summary', {}, 'Ver como tabela'),
    h('div', { class: 'table-scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, head.map(c => h('th', { scope: 'col' }, c)))),
      h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => h('td', {}, c))))))));
}

const KINDS = { warn: ['!', 'Atenção'], up: ['↑', 'Progresso'], info: ['i', 'Ajuste'], good: ['✓', 'Indo bem'] };

export function insightItem(i) {
  const [mark, label] = KINDS[i.kind];
  return h('li', { class: `insight kind-${i.kind}` },
    h('span', { class: 'insight-mark', 'aria-hidden': 'true' }, mark),
    h('div', {}, h('span', { class: 'sr-only' }, `${label}: `),
      h('strong', {}, i.href ? h('a', { href: i.href }, i.title) : i.title), h('p', { class: 'sub' }, i.text)));
}

export const exerciseLink = name => `#/exercicios?nome=${encodeURIComponent(name)}`;

const RECORD = { kg: 'Carga', oneRm: '1RM estimado', reps: 'Repetições' };

const recordLabel = r => (r.kg ? `Repetições com ${kg(r.kg)}` : RECORD[r.kind]);

/** Lista de recordes: nome, marca nova e a anterior. */
export function recordList(records, { showName = true } = {}) {
  const value = (r, v) => (r.kind === 'reps' ? num1(v) : r.kind === 'oneRm' ? kg1(v) : kg(v));
  return h('ul', { class: 'plain' }, records.map(r => h('li', { class: 'record' },
    showName
      ? h('div', {}, h('a', { href: exerciseLink(r.name) }, h('strong', {}, r.name)), h('p', { class: 'sub' }, `${recordLabel(r)} · ${dateShort(r.date)}`))
      : h('div', {}, h('strong', {}, recordLabel(r)), h('p', { class: 'sub' }, dateShort(r.date))),
    h('p', { class: 'record-value' }, h('strong', {}, value(r, r.value)), h('span', { class: 'sub' }, ` antes ${value(r, r.before)}`)))));
}

/** Número em destaque. Com `before`, mostra a variação no lugar da nota. */
export function kpi(label, value, now, before, note, than = 'período anterior') {
  let delta = note ? h('span', { class: 'kpi-note' }, note) : null;
  if (before) {
    const pct = Math.round((now / before - 1) * 100);
    const text = pct === 0 ? 'igual' : `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%`;
    delta = h('span', { class: 'kpi-note' }, h('span', { class: pct > 0 ? 'up' : '' }, text), ` vs. ${than}`);
  }
  return h('div', { class: 'card kpi' }, h('span', { class: 'kpi-label' }, label), h('strong', { class: 'kpi-value' }, value), delta);
}
