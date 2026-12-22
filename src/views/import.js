import { importCsv, isDemo, previewCsv } from '../api.js';
import { h, icon } from '../dom.js';
import { dateFull, dateShort, plural, time, toDate } from '../format.js';

const when = start => `${dateShort(toDate(start))}, ${time(toDate(start))}`;

function listOf(title, items, text) {
  return items.length ? h('details', { class: 'table-view' }, h('summary', {}, title),
    h('ul', { class: 'plain' }, items.map(i => h('li', {}, h('strong', {}, i.title || 'Treino'), ` ${when(i.start)} · ${text(i)}`)))) : '';
}

export function importView(ctx) {
  const panel = h('div', { class: 'stack', 'aria-live': 'polite' });
  const log = h('div', {});

  function drawLog() {
    const { imports } = ctx.data;
    log.replaceChildren(imports.length ? h('section', { class: 'card' }, h('h2', {}, 'Últimas importações'),
      h('ul', { class: 'plain' }, imports.map(i => h('li', {}, h('strong', {}, dateFull(toDate(i.date))),
        ` · ${plural(i.added, 'novo', 'novos')}, ${plural(i.updated, 'atualizado', 'atualizados')} · `,
        /^https:\/\//.test(i.url) ? h('a', { href: i.url, target: '_blank', rel: 'noopener' }, 'CSV original') : '')))) : '');
  }

  function fail(err) {
    if (err.code === 'auth') return ctx.onError(err);
    pick();
    panel.prepend(h('p', { class: 'notice notice-error', role: 'alert' }, err.message));
  }
  const busy = text => panel.replaceChildren(h('div', { class: 'card empty' }, h('span', { class: 'spinner' }), h('p', {}, text)));

  async function analyze(file) {
    if (!file) return;
    busy('Lendo o arquivo e comparando com o histórico…');
    try {
      const csv = await file.text();
      confirm(csv, file.name, await previewCsv(csv));
    } catch (err) { fail(err); }
  }

  function pick() {
    const input = h('input', { type: 'file', accept: '.csv,text/csv,text/comma-separated-values,application/vnd.ms-excel', class: 'sr-only', disabled: isDemo, onchange: () => analyze(input.files[0]) });
    const zone = h('label', {
      class: 'card dropzone',
      ondragover: e => { e.preventDefault(); if (!isDemo) zone.classList.add('over'); },
      ondragleave: () => zone.classList.remove('over'),
      ondrop: e => { e.preventDefault(); zone.classList.remove('over'); if (!isDemo) analyze(e.dataTransfer.files[0]); },
    }, input, icon('upload'), h('strong', {}, isDemo ? 'Importação desligada no modo demo' : 'Escolher o CSV do Hevy'),
    h('span', {}, isDemo ? 'Conecte a sua planilha para importar treinos.' : 'ou arraste o arquivo para cá'));
    panel.replaceChildren(zone);
  }

  function confirm(csv, fileName, p) {
    const boxes = p.suspects.map(s => h('input', { type: 'checkbox', value: s.old.start }));
    const nothing = !p.added.length && !p.updated.length;
    const save = async () => {
      busy('Guardando o CSV no Drive e atualizando a planilha…');
      try {
        const { result, data } = await importCsv(csv, fileName, [...new Set(boxes.filter(b => b.checked).map(b => b.value))]);
        ctx.setData(data, { render: false });
        drawLog();
        done(result, p.unknownExercises.length);
      } catch (err) { fail(err); }
    };
    panel.replaceChildren(h('section', { class: 'card stack' },
      h('div', {}, h('h2', {}, 'Confira antes de gravar'), h('p', { class: 'sub' }, fileName)),
      h('div', { class: 'diff' },
        h('div', { class: 'diff-new' }, h('strong', {}, p.added.length), h('span', {}, p.added.length === 1 ? 'novo' : 'novos')),
        h('div', {}, h('strong', {}, p.updated.length), h('span', {}, p.updated.length === 1 ? 'atualizado' : 'atualizados')),
        h('div', {}, h('strong', {}, p.same), h('span', {}, p.same === 1 ? 'já existente' : 'já existentes'))),
      listOf('Treinos novos', p.added, i => plural(i.sets, 'série', 'séries')),
      listOf('Treinos atualizados', p.updated, i => (i.setsBefore === i.sets ? `${plural(i.sets, 'série', 'séries')}, com valores alterados` : `de ${i.setsBefore} para ${plural(i.sets, 'série', 'séries')}`)),
      p.onlyInHistory ? h('p', { class: 'sub' }, `${plural(p.onlyInHistory, 'treino do histórico não está', 'treinos do histórico não estão')} neste arquivo e ${p.onlyInHistory === 1 ? 'será mantido' : 'serão mantidos'}.`) : '',
      p.unknownExercises.length ? h('p', { class: 'sub' }, `Sem grupo muscular: ${p.unknownExercises.join(', ')}. Você classifica depois de importar.`) : '',
      p.suspects.length ? h('div', { class: 'notice' }, h('strong', {}, 'Você mudou o horário de algum treino?'),
        h('p', {}, 'Estes treinos novos parecem versões de treinos que já estão no histórico. Marque para substituir o antigo; sem marcar, os dois ficam.'),
        p.suspects.map((s, i) => h('label', { class: 'check' }, boxes[i], h('span', {}, `${s.old.title}: trocar ${when(s.old.start)} por ${when(s.new.start)}`)))) : '',
      h('div', { class: 'actions' },
        h('button', { class: 'btn btn-primary', type: 'button', onclick: save }, nothing ? 'Registrar mesmo assim' : 'Importar'),
        h('button', { class: 'btn', type: 'button', onclick: pick }, 'Cancelar')),
      nothing ? h('p', { class: 'sub' }, 'Não há nada novo. Registrar só guarda uma cópia do CSV no Drive.') : ''));
  }

  function done(r, unknown) {
    panel.replaceChildren(h('section', { class: 'card empty' }, h('h2', {}, 'Importação concluída'),
      h('p', {}, `${plural(r.added, 'treino novo', 'treinos novos')}, ${plural(r.updated, 'atualizado', 'atualizados')}${r.replaced ? ` e ${plural(r.replaced, 'substituído', 'substituídos')}` : ''}. O arquivo original está guardado no seu Drive.`),
      h('div', { class: 'actions' },
        h('a', { class: 'btn btn-primary', href: '#/' }, 'Ver visão geral'),
        h('button', { class: 'btn', type: 'button', onclick: pick }, 'Importar outro arquivo'),
        unknown ? h('a', { class: 'btn', href: '#/config' }, 'Classificar exercícios') : '')));
  }

  pick();
  drawLog();
  return { el: h('div', { class: 'stack' }, h('header', { class: 'page-head' }, h('h1', {}, 'Importar')),
    panel,
    h('section', { class: 'card' }, h('h2', {}, 'Como exportar do Hevy'),
      h('p', { class: 'sub' }, 'No app: Perfil → Configurações → Exportar e importar dados → Exportar dados → treinos. Envie o arquivo sem abrir e salvar no Excel, que muda as datas.')),
    log) };
}
