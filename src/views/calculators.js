import { BARS, estimate, loadBar, parseNumber, PLATES, repTable, warmup } from '../calculators.js';
import { h } from '../dom.js';
import { kg, kg1, num } from '../format.js';
import { MAX_REPS_1RM } from '../progress.js';

const SAVED = 'td:plates';
const STEPS = [1, 2, 2.5, 5];

function savedGear() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVED)); } catch { /* usa o padrão */ }
  const plates = Array.isArray(saved?.plates) ? PLATES.filter(p => saved.plates.includes(p)) : [20, 15, 10, 5, 2.5, 1.25];
  return { bar: BARS.includes(saved?.bar) ? saved.bar : 20, plates, step: STEPS.includes(saved?.step) ? saved.step : 2.5 };
}

// O que foi digitado sobrevive quando a tela é redesenhada (troca de tema, dados novos)
let typed = {};
let typedFor = null;

export function calculatorsView(ctx, params) {
  const gear = savedGear();
  const save = () => { try { localStorage.setItem(SAVED, JSON.stringify(gear)); } catch { /* vale só nesta visita */ } };
  if (typedFor !== String(params)) {
    const [kgText, repsText] = ['kg', 'reps'].map(k => { const n = parseNumber(params.get(k)); return n ? num2(n) : ''; });
    typed = { rmKg: kgText, rmReps: repsText, barKg: kgText, warmKg: kgText };
    typedFor = String(params);
  }
  const input = (key, draw, placeholder) => h('input', {
    type: 'text', inputmode: 'decimal', autocomplete: 'off', value: typed[key], placeholder,
    oninput: e => { typed[key] = e.target.value; draw(); },
  });
  const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);
  const out = () => h('div', { class: 'result', 'aria-live': 'polite' });
  const rows = (head, list) => h('div', { class: 'table-scroll full' }, h('table', {},
    h('thead', {}, h('tr', {}, head.map(c => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, list.map(r => h('tr', {}, r.map(c => h('td', {}, c)))))));
  const hint = text => h('p', { class: 'sub' }, text);

  // 1RM
  const rmOut = out();
  const rmKg = input('rmKg', drawRm, 'Ex.: 60');
  const rmReps = input('rmReps', drawRm, 'Ex.: 8');
  function drawRm() {
    const reps = parseNumber(rmReps.value);
    const rm = estimate(parseNumber(rmKg.value), reps);
    if (!rm) {
      return rmOut.replaceChildren(hint(reps > MAX_REPS_1RM
        ? `Acima de ${MAX_REPS_1RM} repetições a estimativa fica pouco confiável. Use uma série mais pesada.`
        : 'Preencha a carga e as repetições de uma série perto da falha.'));
    }
    rmOut.replaceChildren(
      h('p', {}, '1RM estimado: ', h('strong', { class: 'kpi-value' }, kg1(rm))),
      rows(['Repetições', '% do 1RM', 'Carga estimada'], repTable(rm).map(r => [num(r.reps), `${num(r.share * 100)}%`, kg1(r.kg)])),
      hint('É uma estimativa. Não teste a carga máxima sozinho nem sem aquecer.'));
  }

  // Anilhas
  const barOut = out();
  const barKg = input('barKg', drawBar, 'Ex.: 80');
  const bar = h('select', { onchange: () => { gear.bar = Number(bar.value); save(); drawBar(); } },
    BARS.map(b => h('option', { value: String(b), selected: b === gear.bar }, kg(b))));
  const plates = h('fieldset', {}, h('legend', { class: 'sub' }, 'Anilhas disponíveis (kg)'),
    h('div', { class: 'checks' }, PLATES.map(p => h('label', { class: 'check' }, h('input', {
      type: 'checkbox', checked: gear.plates.includes(p),
      onchange: e => { gear.plates = PLATES.filter(x => (x === p ? e.target.checked : gear.plates.includes(x))); save(); drawBar(); },
    }), h('span', {}, num2(p))))));
  function drawBar() {
    const target = parseNumber(barKg.value);
    if (!target) return barOut.replaceChildren(hint('Preencha a carga total, já com a barra.'));
    const load = loadBar(target, gear.bar, gear.plates);
    if (!load) return barOut.replaceChildren(hint('Use uma carga de até 600 kg.'));
    if (target < gear.bar) return barOut.replaceChildren(h('p', {}, `Só a barra já pesa ${kg(gear.bar)}.`));
    const count = [...new Set(load.side)].map(p => `${load.side.filter(x => x === p).length} × ${num2(p)}`);
    barOut.replaceChildren(
      h('p', {}, 'De cada lado: ', h('strong', {}, count.length ? `${count.join(' + ')} kg` : 'nenhuma anilha')),
      h('div', { class: 'barbell', 'aria-hidden': 'true' }, h('span', { class: 'sleeve' }),
        load.side.map(p => h('span', { class: 'plate', style: { height: `${32 + Math.sqrt(p / 25) * 56}px` } }, num2(p)))),
      load.exact ? '' : h('p', { class: 'notice' }, `Com essas anilhas não dá ${kg(target)} exatos. O mais perto é ${kg(load.total)}.`));
  }

  // Aquecimento
  const warmOut = out();
  const warmKg = input('warmKg', drawWarm, 'Ex.: 80');
  const step = h('select', { onchange: () => { gear.step = Number(step.value); save(); drawWarm(); } },
    STEPS.map(s => h('option', { value: String(s), selected: s === gear.step }, `de ${num2(s)} em ${num2(s)} kg`)));
  function drawWarm() {
    const work = parseNumber(warmKg.value);
    if (!work) return warmOut.replaceChildren(hint('Preencha a carga das séries de trabalho.'));
    const sets = warmup(work, gear.step);
    warmOut.replaceChildren(sets.length
      ? rows(['Série', '% da carga', 'Carga', 'Repetições'], sets.map((s, i) => [num(i + 1), `${num(s.share * 100)}%`, kg(s.kg), num(s.reps)]))
      : hint('A carga é baixa demais para dividir em séries de aquecimento com esse passo.'));
  }

  const card = (title, note, ...body) => h('section', { class: 'card stack' }, h('div', {}, h('h2', {}, title), hint(note)), ...body);
  drawRm(); drawBar(); drawWarm();
  return { el: h('div', { class: 'stack' },
    h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Calculadoras'), hint('Nada do que você digita aqui altera o seu histórico.'))),
    h('div', { class: 'two' },
      card('1RM', 'A carga máxima estimada para uma repetição', h('div', { class: 'fields' }, field('Carga (kg)', rmKg), field('Repetições', rmReps)), rmOut),
      h('div', { class: 'stack' },
        card('Anilhas', 'O que colocar de cada lado da barra, supondo que haja anilhas suficientes', h('div', { class: 'fields' }, field('Carga total (kg)', barKg), field('Barra', bar)), barOut, plates),
        card('Aquecimento', 'Até três séries antes da carga de trabalho. Com barra, o mínimo é o peso dela.', h('div', { class: 'fields' }, field('Carga de trabalho (kg)', warmKg), field('Arredondar', step)), warmOut)))) };
}

/** Até 2 casas, sem separador de milhar, para poder voltar ao campo de texto. */
function num2(n) {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false });
}
