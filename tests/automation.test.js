import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hevyCsv, loadGas } from './gas.js';

// 6 jan 2030 é domingo
const at = (gas, text) => gas.localMs_(text);
const cfg = { on: true, day: 0, hour: 19, repeat: true };
const settings = { email: 'pessoa@exemplo.com', siteUrl: 'https://treinos.exemplo.com' };

/** GitHub e Telegram simulados. */
function services({ isPrivate = true, githubStatus, telegramStatus, updates = () => [] } = {}) {
  const repo = {};
  const calls = [];
  const fetch = (url, options) => {
    const body = options.payload ? JSON.parse(options.payload) : null;
    calls.push({ url, method: options.method, body });
    if (url.startsWith('https://api.telegram.org/botTOKEN/')) {
      if (telegramStatus) return { status: telegramStatus, data: { ok: false } };
      const method = url.split('/').pop();
      return { data: { ok: true, result: { getMe: { username: 'treinos_bot' }, getUpdates: updates(), sendMessage: {} }[method] } };
    }
    if (githubStatus) return { status: githubStatus, data: {} };
    if (url === 'https://api.github.com/repos/pessoa/dados') return { data: { private: isPrivate } };
    const name = url.split('/contents/')[1];
    if (options.method === 'get') return Object.keys(repo).length ? { data: Object.entries(repo).map(([n, f]) => ({ name: n, sha: f.sha })) } : { status: 404, data: {} };
    if (repo[name] && body.sha !== repo[name].sha) return { status: 409, data: {} };
    const content = Buffer.from(body.content, 'base64');
    repo[name] = { text: content.toString(), sha: createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex') };
    return { status: 201, data: {} };
  };
  return { fetch, repo, calls };
}

function setup(options) {
  const net = services(options);
  const gas = loadGas({ fetch: net.fetch });
  return { gas, net };
}
const imported = (gas, when) => {
  gas.call('import', { csv: hevyCsv([{}]), fileName: 'a.csv' });
  gas.sheets['Importações'].getRange(2, 1).setValue(when);
};

describe('quando lembrar', () => {
  const gas = loadGas();
  const due = (now, last, c = cfg) => gas.dueReminder_(c, at(gas, now), last ? at(gas, last) : null)?.id ?? null;

  it('primeiro no domingo às 19h e segundo na segunda às 19h', () => {
    expect(due('2030-01-06 18:59')).toBeNull();
    expect(due('2030-01-06 19:20')).toBe('2030-01-06 #1');
    expect(due('2030-01-07 01:00')).toBeNull();
    expect(due('2030-01-07 18:59')).toBeNull();
    expect(due('2030-01-07 19:20')).toBe('2030-01-06 #2');
    expect(due('2030-01-08 19:20')).toBeNull();
  });

  it('não lembra se já importou na semana', () => {
    expect(due('2030-01-06 19:20', '2030-01-02 08:00')).toBeNull();
    expect(due('2030-01-07 19:20', '2030-01-06 21:00')).toBeNull();
  });

  it('importar só na segunda à noite não cancela o lembrete do domingo seguinte', () => {
    expect(due('2030-01-13 19:20', '2030-01-07 20:00')).toBe('2030-01-13 #1');
  });

  it('respeita dia, hora, segundo lembrete desligado e tudo desligado', () => {
    expect(due('2030-01-09 07:10', null, { ...cfg, day: 3, hour: 7 })).toBe('2030-01-09 #1');
    expect(due('2030-01-07 19:20', null, { ...cfg, repeat: false })).toBeNull();
    expect(due('2030-01-06 19:20', null, { ...cfg, on: false })).toBeNull();
    expect(due('2030-01-07 00:30', null, { ...cfg, hour: 23 })).toBe('2030-01-06 #1');
  });
});

describe('envio do lembrete', () => {
  it('manda uma vez por lembrete, sem dados de treino, com o link do site', () => {
    const { gas } = setup();
    imported(gas, '2029-12-30 20:00');
    gas.call('settings', { settings });
    for (const t of ['2030-01-06 19:10', '2030-01-06 20:10', '2030-01-07 19:10', '2030-01-07 20:10']) gas.runAutomation_(at(gas, t));
    expect(gas.mails.map(m => m.subject)).toEqual(['Importe os treinos da semana', 'Segundo lembrete: importe os treinos da semana']);
    expect(gas.mails[0]).toMatchObject({ to: 'pessoa@exemplo.com', body: expect.stringContaining('https://treinos.exemplo.com/#/importar') });
    expect(gas.mails[0].body).toContain('há 7 dias');
    expect(gas.mails[0].body).not.toContain('Agachamento');
  });

  it('se o Telegram falhar, o e-mail sai uma vez só e o erro aparece', () => {
    const { gas } = setup({ telegramStatus: 403 });
    Object.assign(gas.props, { TELEGRAM_TOKEN: 'TOKEN', TELEGRAM_CHAT_ID: '7' });
    gas.call('settings', { settings: { ...settings, telegram: 'on' } });
    gas.runAutomation_(at(gas, '2030-01-06 19:10'));
    gas.runAutomation_(at(gas, '2030-01-06 20:10'));
    expect(gas.mails).toHaveLength(1);
    expect(gas.call('data').automation.reminderError).toContain('bloqueado');
  });

  it('teste usa os canais salvos e explica quando não há nenhum', () => {
    const { gas } = setup();
    expect(gas.call('testReminder').error).toContain('Salve um e-mail');
    gas.call('settings', { settings });
    expect(gas.call('testReminder').results).toEqual([{ name: 'E-mail', ok: true }]);
  });

  it('limita os testes e limpa o erro antigo quando dá certo', () => {
    const { gas } = setup();
    gas.call('settings', { settings });
    gas.props.REMINDER_ERROR = 'velho';
    expect(gas.call('testReminder').automation.reminderError).toBe('');
    expect(gas.call('testReminder').error).toContain('Espere um minuto');
    expect(gas.mails).toHaveLength(1);
  });

  it('mudar o horário depois do envio não duplica', () => {
    const { gas } = setup();
    gas.call('settings', { settings });
    gas.runAutomation_(at(gas, '2030-01-06 19:07'));
    gas.call('settings', { settings: { reminderHour: '20' } });
    gas.runAutomation_(at(gas, '2030-01-06 20:23'));
    expect(gas.mails).toHaveLength(1);
  });

  it('recusa e-mail e endereço inválidos', () => {
    const gas = loadGas();
    for (const bad of [{ email: '=A1' }, { email: 'a@b' }, { email: 'a@b.com,c@d.com' }, { siteUrl: 'javascript:alert(1)' }, { reminderHour: '24' }]) {
      expect(gas.call('settings', { settings: bad }).error).toContain('Valor inválido');
    }
    expect(gas.call('settings', { settings: { email: '' } }).settings.email).toBe('');
  });
});

describe('Telegram', () => {
  it('só aceita quem abriu o link com o código', () => {
    let list = [];
    const { gas } = setup({ updates: () => list });
    gas.props.TELEGRAM_TOKEN = 'TOKEN';
    const { url } = gas.call('telegramLink');
    expect(url).toMatch(/^https:\/\/t\.me\/treinos_bot\?start=[0-9a-f]{32}$/);
    const message = (id, text, type = 'private') => ({ message: { chat: { id, type }, text } });
    list = [message(1, '/start'), message(2, '/start errado')];
    expect(gas.call('telegramConfirm').error).toContain('Ainda não recebi');
    list.push(message(42, `/start ${url.split('=')[1]}`));
    expect(gas.call('telegramConfirm')).toMatchObject({ settings: { telegram: 'on' }, automation: { telegramLinked: true } });
    expect(gas.props.TELEGRAM_CHAT_ID).toBe('42');
    expect(gas.call('telegramConfirm').error).toContain('venceu');
  });

  it('o token não vaza em erros nem na leitura dos dados', () => {
    const gas = loadGas({ fetch: url => { throw new Error('DNS falhou: ' + url); } });
    Object.assign(gas.props, { TELEGRAM_TOKEN: 'SEGREDO1', TELEGRAM_CHAT_ID: '4242', GITHUB_TOKEN: 'SEGREDO2', GITHUB_REPO: 'pessoa/dados' });
    const answers = [gas.call('telegramLink'), gas.call('data')];
    expect(answers[0].error).toContain('***');
    expect(JSON.stringify(answers)).not.toMatch(/SEGREDO|4242/);
  });
});

describe('backup no GitHub', () => {
  const ready = options => {
    const { gas, net } = setup(options);
    Object.assign(gas.props, { GITHUB_TOKEN: 'T', GITHUB_REPO: 'https://github.com/pessoa/dados' });
    imported(gas, '2030-01-05 20:00');
    return { gas, net };
  };

  it('grava os arquivos, e só regrava o que mudou', () => {
    const { gas, net } = ready();
    gas.call('settings', { settings });
    expect(gas.call('backup')).toMatchObject({ changed: 5, automation: { backupError: '' } });
    expect(Object.keys(net.repo)).toEqual(['treinos.csv', 'exercicios.csv', 'treinos-planejados.csv', 'importacoes.csv', 'configuracoes.csv']);
    expect(net.repo['configuracoes.csv'].text).not.toContain('pessoa@');
    expect(gas.call('backup').changed).toBe(0);
    gas.call('classify', { items: [{ name: 'Agachamento (Barra)', group: 'Glúteos' }] });
    expect(gas.call('backup').changed).toBe(1);
  });

  it('o arquivo de treinos restaura o histórico idêntico', () => {
    const { gas, net } = ready();
    gas.call('import', { fileName: 'b.csv', csv: hevyCsv([
      { start_time: '2 jan 2030, 07:00', exercise_notes: 'com "aspas", vírgula\\ne linha', superset_id: '0', rpe: 8.5 },
      { start_time: '2 jan 2030, 07:00', set_index: 1, set_type: 'dropset', weight_kg: '', reps: 12 },
      { start_time: '2 jan 2030, 07:00', set_index: 0, weight_kg: 22.5 },
      { start_time: '2 jan 2030, 07:00', exercise_title: 'Esteira', weight_kg: '', reps: '', distance_km: 2.4, duration_seconds: 900 },
    ]) });
    gas.call('backup');
    const other = loadGas();
    other.call('import', { fileName: 'treinos.csv', csv: net.repo['treinos.csv'].text });
    expect(other.readSessions_()).toEqual(gas.readSessions_());
    expect(gas.call('preview', { csv: net.repo['treinos.csv'].text })).toMatchObject({ added: [], updated: [], same: 2 });
  });

  it('nunca envia para um repositório público', () => {
    const { gas, net } = ready({ isPrivate: false });
    expect(gas.call('backup').error).toContain('público');
    expect(net.calls.filter(c => c.method === 'put')).toEqual([]);
  });

  it('falha ao ler a planilha aparece na tela', () => {
    const { gas } = ready();
    gas.sheets['Exercícios'].getRange(1, 1).setValue('Outro');
    expect(gas.call('backup').error).toContain('cabeçalho');
    expect(gas.props.BACKUP_ERROR).toContain('cabeçalho');
  });

  it('roda uma vez por semana', () => {
    const { gas, net } = ready();
    const puts = () => net.calls.filter(c => c.url.endsWith('/dados')).length;
    gas.props.BACKUP_OK = '2030-01-01 10:00';
    gas.runAutomation_(at(gas, '2030-01-04 10:00'));
    expect(puts()).toBe(0);
    gas.runAutomation_(at(gas, '2030-01-08 10:00'));
    expect(puts()).toBe(1);
  });

  it('avisa a falha uma vez e explica token vencido', () => {
    const { gas } = ready({ githubStatus: 401 });
    gas.call('settings', { settings: { ...settings, reminder: 'off' } });
    gas.runAutomation_(at(gas, '2030-01-08 10:00'));
    gas.props.BACKUP_TRY = '2030-01-08 10:00';
    gas.runAutomation_(at(gas, '2030-01-08 11:00'));
    gas.runAutomation_(at(gas, '2030-01-09 10:00'));
    expect(gas.mails.map(m => m.subject)).toEqual(['O backup dos treinos falhou']);
    expect(gas.call('data').automation.backupError).toContain('vencido');
  });
});

describe('preparação', () => {
  it('liga um gatilho só, mesmo rodando duas vezes', () => {
    const gas = loadGas();
    expect(gas.call('data').automation.trigger).toBe('missing');
    gas.prepararETestar();
    gas.prepararETestar();
    expect(gas.triggers).toHaveLength(1);
    expect(gas.alerts[1][0]).toBe('Tudo certo!');
    expect(gas.call('data').automation.trigger).toBe('ok');
  });

  it('nunca deixa propriedade vazia, que trava a tela do Google', () => {
    const { gas } = setup();
    Object.assign(gas.props, { REMINDER_ERROR: '', BACKUP_ERROR: '', TELEGRAM_CODE: '' });
    gas.prepararETestar();
    gas.call('settings', { settings });
    gas.runAutomation_(at(gas, '2030-01-06 19:10'));
    expect(Object.entries(gas.props).filter(([, v]) => v === '')).toEqual([]);
  });

  it('as ações novas também exigem a senha', () => {
    const gas = loadGas();
    for (const a of ['testReminder', 'telegramLink', 'telegramConfirm', 'backup']) expect(gas.call(a, {}, 'errada-errada').code).toBe('auth');
  });
});
