import { backupNow, telegramConfirm, telegramLink, testReminder, saveSettings } from '../api.js';
import { h, toast } from '../dom.js';
import { dateFull, time, toDate } from '../format.js';

const DAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const GUIDE = 'https://github.com/felipebvasco/treinos-dashboard/blob/main/docs/guia/GUIA-DE-SETUP.md';
const guide = text => h('a', { href: GUIDE, target: '_blank', rel: 'noopener' }, text);
const section = (title, note, ...body) => h('section', { class: 'card stack' },
  h('div', {}, h('h2', {}, title), h('p', { class: 'sub' }, note)), ...body);

/** Botão que trava enquanto trabalha e mostra o erro, se houver. */
function action(ctx, label, run) {
  const button = h('button', {
    class: 'btn', type: 'button',
    async onclick() {
      button.disabled = true;
      try { await run(); } catch (err) { ctx.onError(err); } finally { button.disabled = false; }
    },
  }, label);
  return button;
}

/** `saveForm` grava o que está digitado antes de redesenhar a tela, para nada se perder. */
function telegramRow(ctx, on, saveForm) {
  const { automation: a } = ctx.data;
  if (!a.telegramToken) return h('p', { class: 'sub' }, 'Telegram: falta criar o bot, em poucos minutos. Veja a parte 9 do ', guide('guia'), '.');
  const confirm = () => action(ctx, 'Confirmar conexão', async () => {
    const saved = await saveForm();
    if (!saved) return;
    ctx.setData(await telegramConfirm(saved));
    toast('Telegram conectado e lembrete salvo.');
  });
  // Se o celular recarregou o site ao voltar do Telegram, ainda dá para confirmar
  const steps = h('div', {}, a.telegramPending ? ['Já tocou em Iniciar no Telegram? ', confirm()] : '');
  const connect = action(ctx, a.telegramLinked ? 'Conectar outro Telegram' : 'Conectar Telegram', async () => {
    const { url } = await telegramLink();
    steps.replaceChildren(h('ol', { class: 'how-to' },
      h('li', {}, h('a', { href: url, target: '_blank', rel: 'noopener' }, 'Abra a conversa com o bot'), ' e toque em Iniciar.'),
      h('li', {}, 'Volte aqui e confirme. ', confirm())));
  });
  return h('div', { class: 'stack' },
    a.telegramLinked ? h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'telegram', checked: on }), h('span', {}, 'Enviar pelo Telegram')) : '',
    h('div', {}, connect), steps);
}

function reminderCard(ctx) {
  const { settings: s = {}, automation: a } = ctx.data;
  const select = (name, options, value) => h('select', { name }, options.map(([v, label]) => h('option', { value: v, selected: v === value }, label)));
  const save = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Salvar lembrete');
  /** Devolve os dados atualizados, ou null se algum campo estiver inválido. */
  const saveForm = async () => {
    if (!form.reportValidity()) return null;
    const f = new FormData(form);
    const onOff = name => (f.has(name) ? 'on' : 'off');
    const next = {
      reminder: onOff('reminder'), reminderDay: f.get('day'), reminderHour: f.get('hour'), reminderRepeat: onOff('repeat'),
      email: f.get('email').trim(), siteUrl: location.origin,
    };
    if (a.telegramLinked) next.telegram = onOff('telegram');
    return saveSettings(next, ctx.data);
  };
  const form = h('form', {
    class: 'stack',
    async onsubmit(e) {
      e.preventDefault();
      save.disabled = true;
      try {
        ctx.setData(await saveForm());
        toast('Lembrete salvo.');
      } catch (err) {
        save.disabled = false;
        ctx.onError(err);
      }
    },
  },
  h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'reminder', checked: s.reminder !== 'off' }), h('span', {}, 'Lembrar de importar o CSV')),
  h('label', { class: 'group-row' }, h('span', {}, 'Dia'), select('day', DAYS.map((d, i) => [String(i), d]), s.reminderDay || '0')),
  h('label', { class: 'group-row' }, h('span', {}, 'Horário'), select('hour', Array.from({ length: 24 }, (_, i) => [String(i), `${String(i).padStart(2, '0')}:00`]), s.reminderHour || '19')),
  h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'repeat', checked: s.reminderRepeat !== 'off' }), h('span', {}, 'Mandar um segundo lembrete no dia seguinte, se eu não importar')),
  h('label', { class: 'group-row' }, h('span', {}, 'E-mail'), h('input', { type: 'email', name: 'email', value: s.email || '', autocomplete: 'email', placeholder: 'voce@exemplo.com' })),
  telegramRow(ctx, s.telegram === 'on', saveForm),
  h('div', { class: 'actions' }, save, action(ctx, 'Enviar teste', async () => {
    const { results, automation } = await testReminder();
    Object.assign(a, automation);
    toast(results.map(r => (r.ok ? `${r.name}: enviado.` : `${r.name}: ${r.error}`)).join(' '));
  })));
  return section('Lembrete semanal', 'Chega até uma hora depois do horário escolhido, e não é enviado se você importou nos 5 dias anteriores.',
    a.trigger === 'ok' ? '' : h('p', { class: 'notice' }, a.trigger === 'missing' ? 'A verificação automática ainda não foi ligada.' : 'A verificação automática parou.',
      ' Na planilha, rode 🏋️ Treinos → Preparar e testar.'),
    s.reminder !== 'off' && !s.email && s.telegram !== 'on' ? h('p', { class: 'notice' }, 'Nenhum lembrete será enviado ainda: salve um e-mail ou conecte o Telegram.') : '',
    a.reminderError ? h('p', { class: 'notice notice-error' }, `O último lembrete falhou. ${a.reminderError}`) : '',
    form);
}

function backupCard(ctx) {
  const { automation: a } = ctx.data;
  const last = a.backupLast && toDate(a.backupLast);
  return section('Backup no GitHub', 'Uma cópia por semana num repositório privado seu, com todas as versões anteriores.',
    a.backupError ? h('p', { class: 'notice notice-error' }, `O último backup falhou. ${a.backupError}`) : '',
    a.backupReady
      ? [h('p', {}, last ? `Último backup: ${dateFull(last)}, ${time(last)}.` : 'Nenhum backup feito ainda.'),
        h('div', {}, action(ctx, 'Fazer backup agora', async () => {
          const { changed, automation } = await backupNow();
          ctx.setData({ ...ctx.data, automation });
          toast(changed ? 'Backup feito.' : 'Backup conferido: nada mudou desde o último.');
        }))]
      : h('p', { class: 'sub' }, 'Falta configurar. Veja a parte 10 do ', guide('guia'), '.'));
}

export function automationCards(ctx) {
  if (!ctx.data.automation) {
    return [section('Lembrete e backup', 'O Apps Script está na versão antiga.',
      h('p', {}, 'Para usar, cole o Code.gs novo e publique uma nova versão. Está no ', guide('guia'), ', em "Atualizar o script no futuro".'))];
  }
  return [reminderCard(ctx), backupCard(ctx)];
}
