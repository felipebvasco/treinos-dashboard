/**
 * Treinos Dashboard — API em Google Apps Script
 *
 * - doPost → todas as ações, inclusive leitura, exigem a senha
 *     data      devolve treinos, exercícios e importações
 *     preview   analisa um CSV do Hevy e diz o que mudaria, sem gravar nada
 *     import    guarda o CSV original no Drive e faz o merge na planilha
 *     classify  define o grupo muscular de exercícios
 *     settings  grava objetivo e preferências
 * - doGet  → só confirma que a API está no ar (nunca devolve dados)
 * - Menu "🏋️ Treinos" na planilha → preparar e testar a configuração
 *
 * Propriedades do script (Configurações do projeto → Propriedades do script):
 *   APP_PASSWORD → senha do site, com pelo menos 10 caracteres
 *   BACKUP_FOLDER_ID → preenchida sozinha com a pasta dos CSVs no Drive
 */

const MIN_PASSWORD = 10;
const MAX_CSV_CHARS = 8000000;
const BACKUP_FOLDER_NAME = 'Treinos Dashboard - CSVs originais';

const TABS = {
  sets: {
    name: 'Séries',
    header: ['Início', 'Fim', 'Treino', 'Descrição', 'Ordem', 'Exercício', 'Superset', 'Observações',
      'Série', 'Tipo', 'Carga (kg)', 'Repetições', 'Distância (km)', 'Duração (s)', 'RPE'],
    formats: ['@', '@', '@', '@', '0', '@', '@', '@', '0', '@', 'General', 'General', 'General', 'General', 'General'],
  },
  exercises: {
    name: 'Exercícios',
    header: ['Exercício', 'Grupo muscular', 'Equipamento'],
    formats: ['@', '@', '@'],
  },
  imports: {
    name: 'Importações',
    header: ['Data', 'Arquivo', 'Novos', 'Atualizados', 'Iguais', 'Substituídos', 'Séries no histórico', 'CSV original'],
    formats: ['@', '@', '0', '0', '0', '0', '0', '@'],
  },
  settings: {
    name: 'Configurações',
    header: ['Chave', 'Valor'],
    formats: ['@', '@'],
  },
};

const GROUPS = ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Antebraço', 'Trapézio', 'Abdômen', 'Lombar',
  'Quadríceps', 'Posterior de coxa', 'Glúteos', 'Adutores', 'Abdutores', 'Panturrilhas', 'Corpo inteiro', 'Cardio', 'Outros'];

/** Preferências aceitas. Listas ficam na planilha separadas por vírgula. */
const SETTINGS = {
  goal: { values: ['hipertrofia', 'forca', 'emagrecimento', 'condicionamento'] },
  days: { values: ['1', '2', '3', '4', '5', '6', '7'] },
  equipment: { values: ['Barra', 'Halter', 'Máquina', 'Cabo', 'Peso corporal'], list: true, required: true },
  limits: { values: ['Joelho', 'Lombar', 'Ombro', 'Cotovelo ou punho'], list: true },
};

/** Exercícios já classificados. Os que não estão aqui aparecem no site para você classificar. */
const KNOWN_EXERCISES = {
  'Puxada Alta (Cabo)': 'Costas',
  'Remada Sentada com Pegada em V (Cabo)': 'Costas',
  'Remada Sentada com Pegada Aberta (Cabo)': 'Costas',
  'Remada Sentada (Máquina)': 'Costas',
  'Remada Curvada (Barra)': 'Costas',
  'Crucifixo (Máquina)': 'Peito',
  'Supino Reto (Halter)': 'Peito',
  'Supino Inclinado (Halter)': 'Peito',
  'Crossover na Polia': 'Peito',
  'Crucifixo Invertido (Máquina)': 'Ombros',
  'Elevação Lateral (Máquina)': 'Ombros',
  'Desenvolvimento de Ombros (Halter)': 'Ombros',
  'Desenvolvimento (Halter)': 'Ombros',
  'Rosca Direta (Barra)': 'Bíceps',
  'Rosca Inclinada Sentado (Halter)': 'Bíceps',
  'Rosca Invertida (Cabo)': 'Antebraço',
  'Tríceps na Polia': 'Tríceps',
  'Tríceps Testa (Barra)': 'Tríceps',
  'Skullcrusher (Cable)': 'Tríceps',
  'Abdominal (Máquina)': 'Abdômen',
  'Cadeira Extensora (Máquina)': 'Quadríceps',
  'Agachamento (Barra)': 'Quadríceps',
  'Leg Press 45º (Máquina)': 'Quadríceps',
  'Cadeira Flexora (Máquina)': 'Posterior de coxa',
  'Levantamento Terra com Pernas Estendidas': 'Posterior de coxa',
  'Cadeira Adutora (Máquina)': 'Adutores',
  'Cadeira Abdutora (Máquina)': 'Abdutores',
  'Supino Reto (Barra)': 'Peito',
  'Supino Inclinado (Barra)': 'Peito',
  'Supino (Máquina)': 'Peito',
  'Crucifixo (Halter)': 'Peito',
  'Flexão': 'Peito',
  'Barra Fixa': 'Costas',
  'Remada Curvada (Halter)': 'Costas',
  'Remada Unilateral (Halter)': 'Costas',
  'Pulldown (Cabo)': 'Costas',
  'Desenvolvimento (Barra)': 'Ombros',
  'Desenvolvimento (Máquina)': 'Ombros',
  'Elevação Lateral (Halter)': 'Ombros',
  'Elevação Lateral (Cabo)': 'Ombros',
  'Elevação Frontal (Halter)': 'Ombros',
  'Face Pull': 'Ombros',
  'Encolhimento (Halter)': 'Trapézio',
  'Encolhimento (Barra)': 'Trapézio',
  'Rosca Direta (Halter)': 'Bíceps',
  'Rosca Direta (Cabo)': 'Bíceps',
  'Rosca Martelo (Halter)': 'Bíceps',
  'Rosca Scott (Barra)': 'Bíceps',
  'Tríceps Francês (Halter)': 'Tríceps',
  'Mergulho': 'Tríceps',
  'Prancha': 'Abdômen',
  'Abdominal': 'Abdômen',
  'Elevação de Pernas': 'Abdômen',
  'Hiperextensão': 'Lombar',
  'Agachamento Búlgaro': 'Quadríceps',
  'Agachamento Hack (Máquina)': 'Quadríceps',
  'Leg Press (Máquina)': 'Quadríceps',
  'Mesa Flexora (Máquina)': 'Posterior de coxa',
  'Levantamento Terra Romeno (Barra)': 'Posterior de coxa',
  'Levantamento Terra (Barra)': 'Costas',
  'Elevação Pélvica (Barra)': 'Glúteos',
  'Panturrilha em Pé (Máquina)': 'Panturrilhas',
  'Panturrilha Sentado (Máquina)': 'Panturrilhas',
};

// ───────────────────────────── Web App ─────────────────────────────

function doGet() {
  return json_({ ok: true, app: 'treinos-dashboard' });
}

function doPost(e) {
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');
    checkPassword_(body.password);
    switch (body.action) {
      case 'data': return json_(readAll_());
      case 'preview': return json_(previewImport_(body));
      case 'import': return json_(importCsv_(body));
      case 'classify': return json_(classify_(body.items));
      case 'settings': return json_(saveSettings_(body.settings));
      default: throw new Error('Ação desconhecida.');
    }
  } catch (err) {
    return json_({ error: String(err.message || err), code: err.code || null });
  }
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

/** Lê uma Propriedade do script sem espaços nas pontas nem caracteres invisíveis de copiar e colar. */
function prop_(name) {
  const raw = PropertiesService.getScriptProperties().getProperty(name);
  return raw == null ? '' : String(raw).replace(/[\u00AD\u200B-\u200F\u2060\uFEFF]/g, '').trim();
}

function checkPassword_(password) {
  const expected = prop_('APP_PASSWORD');
  if (!expected) throw new Error('APP_PASSWORD não configurada nas Propriedades do script.');
  if (expected.length < MIN_PASSWORD) {
    throw new Error('APP_PASSWORD precisa ter pelo menos ' + MIN_PASSWORD + ' caracteres.');
  }
  if (typeof password !== 'string' || password.trim() !== expected) {
    Utilities.sleep(1000); // atrasa tentativas de adivinhar a senha
    const err = new Error('Senha incorreta.');
    err.code = 'auth';
    throw err;
  }
}

// ───────────────────────────── Leitura do CSV do Hevy ─────────────────────────────

/** CSV → matriz de textos. Aceita aspas, quebras de linha dentro de campos, BOM e separador , ou ; */
function parseCsv_(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0];
  const sep = firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (src[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"') {
      quoted = true;
    } else if (c === sep) {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += c;
    }
  }
  if (quoted) throw new Error('O CSV parece cortado (aspas sem fechar). Exporte de novo no Hevy.');
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ''));
}

const MONTHS = { jan: 1, ene: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7,
  ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12, dic: 12 };

/** "15 jan 2030, 06:30" (ou em inglês, ou ISO) → "2030-01-15 06:30". Devolve null se não entender. */
function parseDate_(raw) {
  const s = String(raw || '').trim().toLowerCase();
  let y, mo, d, h, mi;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})[t ](\d{1,2}):(\d{2})/);
  if (iso) {
    [y, mo, d, h, mi] = iso.slice(1, 6).map(Number);
  } else {
    const time = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([ap])\.?\s?m\.?)?/);
    if (!time) return null;
    const rest = s.replace(time[0], ' ');
    const year = rest.match(/\b(\d{4})\b/);
    const day = rest.match(/\b(\d{1,2})\b/);
    const word = (rest.match(/[a-zà-ú]{3,}/g) || []).find(w => MONTHS[w.slice(0, 3)]);
    if (!year || !day || !word) return null;
    y = Number(year[1]); mo = MONTHS[word.slice(0, 3)]; d = Number(day[1]);
    h = Number(time[1]); mi = Number(time[2]);
    if (time[3]) h = (h % 12) + (time[3] === 'p' ? 12 : 0);
  }
  const check = new Date(Date.UTC(y, mo - 1, d, h, mi));
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) return null;
  return check.toISOString().slice(0, 16).replace('T', ' ');
}

function toNumber_(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(String(v).trim().replace(',', '.'));
  return isFinite(n) ? n : null;
}

function round3_(n) {
  return n === null ? null : Math.round(n * 1000) / 1000;
}

/** Texto padronizado, igual vindo do CSV ou da planilha (senão a comparação do merge falharia). */
function text_(v) {
  return String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim().replace(/^['\s]+/, '');
}

/** O Hevy exporta quebras de linha como \\n literal. */
function longText_(v) {
  return text_(String(v == null ? '' : v).replace(/\\n/g, '\n'));
}

/**
 * CSV do Hevy → treinos [{ start, end, title, description, exercises: [{ name, superset, notes, sets }] }].
 * Cada série é { index, type, kg, reps, km, seconds, rpe }.
 * Se uma linha não puder ser lida, para tudo: melhor não importar do que importar pela metade.
 */
function parseHevy_(csv) {
  if (String(csv || '').length > MAX_CSV_CHARS) throw new Error('Arquivo grande demais.');
  const rows = parseCsv_(csv);
  if (!rows.length) throw new Error('O arquivo está vazio.');
  const head = rows[0].map(h => h.trim().toLowerCase());
  const col = name => head.indexOf(name);
  const missing = ['title', 'start_time', 'exercise_title', 'set_index', 'reps'].filter(n => col(n) === -1);
  if (missing.length) {
    throw new Error('Este não parece ser o CSV de treinos do Hevy. Colunas que faltam: ' + missing.join(', ') + '.');
  }
  if (rows.length < 2) throw new Error('O CSV não tem nenhuma série.');

  const inLbs = col('weight_kg') === -1 && col('weight_lbs') !== -1;
  const inMiles = col('distance_km') === -1 && col('distance_miles') !== -1;
  // Um bloco = linhas seguidas do mesmo treino. Se o arquivo repetir um bloco idêntico, ele conta uma vez só.
  const blocks = [];

  rows.slice(1).forEach((row, i) => {
    const line = i + 2;
    if (row.length !== head.length) throw new Error('Registro ' + line + ' do CSV está incompleto. Exporte de novo no Hevy.');
    const get = name => (col(name) === -1 ? '' : row[col(name)]);
    // Campo preenchido que não é número para tudo: virar vazio apagaria um valor bom do histórico.
    const number = name => {
      const n = toNumber_(get(name).trim());
      if (n === null && get(name).trim() !== '') {
        throw new Error('Número não reconhecido no registro ' + line + ', coluna ' + name + ': "' + get(name) + '".');
      }
      return n;
    };
    const start = parseDate_(get('start_time'));
    if (!start) {
      throw new Error('Data não reconhecida no registro ' + line + ': "' + get('start_time') +
        '". Envie o arquivo original do Hevy, sem abrir e salvar no Excel.');
    }
    const name = text_(get('exercise_title'));
    if (!name) throw new Error('Registro ' + line + ' do CSV está sem o nome do exercício.');

    let session = blocks[blocks.length - 1];
    if (!session || session.start !== start) {
      session = {
        start: start,
        end: parseDate_(get('end_time')),
        title: text_(get('title')),
        description: longText_(get('description')),
        exercises: [],
      };
      blocks.push(session);
    }
    const kg = number((inLbs ? 'weight_lbs' : 'weight_kg'));
    const km = number((inMiles ? 'distance_miles' : 'distance_km'));
    const set = {
      index: number('set_index') || 0,
      type: text_(get('set_type')) || 'normal',
      kg: round3_(kg !== null && inLbs ? kg * 0.45359237 : kg),
      reps: number('reps'),
      km: round3_(km !== null && inMiles ? km * 1.609344 : km),
      seconds: number('duration_seconds'),
      rpe: number('rpe'),
    };
    // O mesmo exercício pode aparecer duas vezes no treino: a numeração das séries recomeça.
    const last = session.exercises[session.exercises.length - 1];
    if (last && last.name === name && set.index > last.sets[last.sets.length - 1].index) {
      last.sets.push(set);
    } else {
      session.exercises.push({
        name: name,
        superset: text_(get('superset_id')),
        notes: longText_(get('exercise_notes')),
        sets: [set],
      });
    }
  });

  const byStart = {};
  const seen = {};
  blocks.forEach(block => {
    const signature = JSON.stringify(block);
    if (seen[signature]) return;
    seen[signature] = true;
    if (byStart[block.start]) byStart[block.start].exercises = byStart[block.start].exercises.concat(block.exercises);
    else byStart[block.start] = block;
  });
  return Object.keys(byStart).sort().map(k => byStart[k]);
}

// ───────────────────────────── Merge ─────────────────────────────

function countSets_(session) {
  return session.exercises.reduce((n, ex) => n + ex.sets.length, 0);
}

function brief_(session) {
  return { start: session.start, title: session.title, sets: countSets_(session), exercises: session.exercises.length };
}

/** Mesmo nome de treino, ou metade ou mais dos exercícios em comum. */
function similar_(a, b) {
  if (a.title && a.title === b.title) return true;
  const namesA = a.exercises.map(x => x.name).filter((n, i, all) => all.indexOf(n) === i);
  const namesB = b.exercises.map(x => x.name).filter((n, i, all) => all.indexOf(n) === i);
  const common = namesA.filter(n => namesB.indexOf(n) !== -1).length;
  return common / (namesA.length + namesB.length - common) >= 0.5;
}

/**
 * Compara o histórico com o CSV. A identidade de um treino é a data e hora de início.
 * - início novo → entra
 * - início já existente e conteúdo diferente → vale a versão do CSV, inteira
 * - treino que só está no histórico → continua lá
 * `suspects`: treino novo parecido com um do mesmo dia que sumiu do CSV (horário alterado no Hevy?).
 */
function planMerge_(existing, incoming) {
  const old = {};
  existing.forEach(s => { old[s.start] = s; });
  const inCsv = {};
  incoming.forEach(s => { inCsv[s.start] = true; });

  const plan = { added: [], updated: [], same: [], suspects: [] };
  incoming.forEach(s => {
    const before = old[s.start];
    if (!before) plan.added.push(s);
    else if (JSON.stringify(before) === JSON.stringify(s)) plan.same.push(s);
    else plan.updated.push(s);
  });
  plan.added.forEach(s => {
    existing
      .filter(o => !inCsv[o.start] && o.start.slice(0, 10) === s.start.slice(0, 10) && similar_(o, s))
      .forEach(o => plan.suspects.push({ old: o, new: s }));
  });
  plan.onlyInHistory = existing.filter(s => !inCsv[s.start]).length;
  return plan;
}

function applyMerge_(existing, incoming, removeStarts) {
  const all = {};
  existing.forEach(s => { if (removeStarts.indexOf(s.start) === -1) all[s.start] = s; });
  incoming.forEach(s => { all[s.start] = s; });
  return Object.keys(all).sort().map(k => all[k]);
}

function previewImport_(body) {
  const incoming = parseHevy_(body.csv);
  const existing = readSessions_();
  const plan = planMerge_(existing, incoming);
  const before = {};
  existing.forEach(s => { before[s.start] = countSets_(s); });
  const known = readExercises_();
  const names = Object.create(null);
  incoming.forEach(s => s.exercises.forEach(x => { names[x.name] = true; }));
  return {
    added: plan.added.map(brief_),
    updated: plan.updated.map(s => Object.assign(brief_(s), { setsBefore: before[s.start] })),
    same: plan.same.length,
    onlyInHistory: plan.onlyInHistory,
    suspects: plan.suspects.map(p => ({ old: brief_(p.old), new: brief_(p.new) })),
    unknownExercises: Object.keys(names).filter(n => !(known[n] ? known[n].group : lookup_(n))),
  };
}

function importCsv_(body) {
  const incoming = parseHevy_(body.csv);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const existing = readSessions_();
    const plan = planMerge_(existing, incoming);
    const allowed = plan.suspects.map(p => p.old.start);
    const remove = (Array.isArray(body.replace) ? body.replace : []).filter(s => allowed.indexOf(s) !== -1);

    // Primeiro o backup: se o Drive falhar, a planilha nem é tocada.
    const fileName = text_(body.fileName).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120) || 'treinos.csv';
    const now = Utilities.formatDate(new Date(), timeZone_(), 'yyyy-MM-dd HH:mm');
    const file = backupFolder_().createFile(
      Utilities.newBlob(String(body.csv), 'text/csv', now.replace(' ', '_').replace(':', 'h') + '_' + fileName));

    const merged = applyMerge_(existing, incoming, remove);
    const total = merged.reduce((n, s) => n + countSets_(s), 0);
    if (plan.added.length || plan.updated.length) writeSessions_(merged);
    addMissingExercises_(merged);
    tab_('imports').appendRow([now, safe_(fileName), plan.added.length, plan.updated.length, plan.same.length,
      remove.length, total, file.getUrl()]);
    SpreadsheetApp.flush();

    return Object.assign(readAll_(), {
      result: { added: plan.added.length, updated: plan.updated.length, same: plan.same.length, replaced: remove.length },
    });
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── Planilha ─────────────────────────────

function timeZone_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
}

/** Aba pronta para uso: cria se faltar e recusa um cabeçalho alterado, para nunca gravar na coluna errada. */
function tab_(key) {
  const spec = TABS[key];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(spec.name);
  if (!sheet) sheet = ss.insertSheet(spec.name);
  const range = sheet.getRange(1, 1, 1, spec.header.length);
  const current = range.getValues()[0].map(v => String(v).trim());
  if (current.every(v => v === '') && sheet.getLastRow() === 0) {
    spec.formats.forEach((f, i) => sheet.getRange(1, i + 1, sheet.getMaxRows(), 1).setNumberFormat(f));
    range.setNumberFormat('@').setValues([spec.header]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  } else if (current.join('|') !== spec.header.join('|')) {
    throw new Error('O cabeçalho da aba "' + spec.name + '" foi alterado. Ele deve ser: ' + spec.header.join(', ') + '.');
  }
  return sheet;
}

function rows_(key) {
  const sheet = tab_(key);
  const last = sheet.getLastRow();
  return last < 2 ? [] : sheet.getRange(2, 1, last - 1, TABS[key].header.length).getValues();
}

/** Texto que começa com = + - @ viraria fórmula na planilha: o ' na frente impede isso. */
function safe_(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function dateCell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, timeZone_(), 'yyyy-MM-dd HH:mm');
  return parseDate_(v);
}

function readSessions_() {
  const byStart = {};
  rows_('sets').forEach((r, i) => {
    if (r.every(v => v === '')) return;
    const start = dateCell_(r[0]);
    if (!start) throw new Error('Aba "Séries", linha ' + (i + 2) + ': data de início inválida. Corrija ou apague a linha.');
    const session = byStart[start] || (byStart[start] = {
      start: start, end: dateCell_(r[1]), title: text_(r[2]), description: text_(r[3]), exercises: [], byOrder: {},
    });
    // Agrupa pela coluna Ordem, não pela vizinhança: a aba pode ter sido classificada pelo usuário.
    const order = Number(r[4]);
    const exercise = session.byOrder[order] || (session.byOrder[order] =
      { name: text_(r[5]), superset: text_(r[6]), notes: text_(r[7]), sets: [] });
    exercise.sets.push({
      index: toNumber_(r[8]) || 0, type: text_(r[9]) || 'normal', kg: toNumber_(r[10]), reps: toNumber_(r[11]),
      km: toNumber_(r[12]), seconds: toNumber_(r[13]), rpe: toNumber_(r[14]),
    });
  });
  return Object.keys(byStart).sort().map(k => {
    const session = byStart[k];
    session.exercises = Object.keys(session.byOrder).map(Number).sort((a, b) => a - b).map(o => session.byOrder[o]);
    session.exercises.forEach(x => x.sets.sort((a, b) => a.index - b.index));
    delete session.byOrder;
    return session;
  });
}

function writeSessions_(sessions) {
  const cell = v => (v === null ? '' : v);
  const values = [];
  sessions.forEach(s => s.exercises.forEach((x, order) => x.sets.forEach(set => values.push([
    s.start, cell(s.end), safe_(s.title), safe_(s.description), order + 1, safe_(x.name), safe_(x.superset), safe_(x.notes),
    set.index, safe_(set.type), cell(set.kg), cell(set.reps), cell(set.km), cell(set.seconds), cell(set.rpe),
  ]))));
  const sheet = tab_('sets');
  const width = TABS.sets.header.length;
  const lastBefore = sheet.getLastRow();
  const need = values.length + 1;
  if (sheet.getMaxRows() < need) sheet.insertRowsAfter(sheet.getMaxRows(), need - sheet.getMaxRows());
  // Uma gravação só, por cima da anterior; a sobra do fim é limpa depois.
  sheet.getRange(2, 1, values.length, width)
    .setNumberFormats(values.map(() => TABS.sets.formats))
    .setValues(values);
  if (lastBefore > need) sheet.getRange(need + 1, 1, lastBefore - need, width).clearContent();
}

function lookup_(name) {
  return Object.prototype.hasOwnProperty.call(KNOWN_EXERCISES, name) ? KNOWN_EXERCISES[name] : '';
}

function readExercises_() {
  const map = Object.create(null);
  rows_('exercises').forEach(r => {
    const name = text_(r[0]);
    if (name) map[name] = { group: text_(r[1]), equipment: text_(r[2]) };
  });
  return map;
}

function addMissingExercises_(sessions) {
  const known = readExercises_();
  const fresh = [];
  sessions.forEach(s => s.exercises.forEach(x => {
    if (known[x.name]) return;
    known[x.name] = true;
    const equipment = x.name.match(/\(([^()]+)\)\s*$/);
    fresh.push([safe_(x.name), lookup_(x.name), equipment ? safe_(equipment[1]) : '']);
  }));
  if (!fresh.length) return;
  const sheet = tab_('exercises');
  const first = sheet.getLastRow() + 1;
  const missing = first + fresh.length - 1 - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
  sheet.getRange(first, 1, fresh.length, 3).setNumberFormat('@').setValues(fresh);
}

function classify_(items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Nenhum exercício informado.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const names = rows_('exercises').map(r => text_(r[0]));
    const changes = items.map(item => {
      const row = names.indexOf(text_(item.name));
      if (row === -1) throw new Error('Exercício não encontrado: ' + item.name);
      if (GROUPS.indexOf(item.group) === -1) throw new Error('Grupo muscular inválido: ' + item.group);
      return { row: row + 2, group: item.group };
    });
    const sheet = tab_('exercises');
    changes.forEach(c => sheet.getRange(c.row, 2).setValue(c.group));
    SpreadsheetApp.flush();
    return { exercises: readExercises_() };
  } finally {
    lock.releaseLock();
  }
}

function readSettings_() {
  const out = {};
  rows_('settings').forEach(r => {
    const spec = Object.prototype.hasOwnProperty.call(SETTINGS, r[0]) ? SETTINGS[r[0]] : null;
    if (!spec) return;
    const value = text_(r[1]);
    out[r[0]] = spec.list ? value.split(',').map(v => v.trim()).filter(v => v) : value;
  });
  return out;
}

/** Grava só as chaves recebidas; as outras linhas da aba ficam como estão. */
function saveSettings_(input) {
  const changes = Object.keys(input || {}).map(key => {
    const spec = Object.prototype.hasOwnProperty.call(SETTINGS, key) ? SETTINGS[key] : null;
    if (!spec) throw new Error('Configuração desconhecida: ' + key);
    if (spec.list && !Array.isArray(input[key])) throw new Error('Valor inválido em ' + key + '.');
    const values = spec.list ? input[key].map(String) : [String(input[key])];
    if (values.some(v => spec.values.indexOf(v) === -1) || (spec.required && !values.length)) {
      throw new Error('Valor inválido em ' + key + '.');
    }
    return [key, values.join(', ')];
  });
  if (!changes.length) throw new Error('Nenhuma configuração informada.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = tab_('settings');
    changes.forEach(change => {
      const row = rows_('settings').map(r => String(r[0])).indexOf(change[0]);
      if (row === -1) sheet.appendRow(change);
      else sheet.getRange(row + 2, 2).setValue(change[1]);
    });
    SpreadsheetApp.flush();
    return { settings: readSettings_() };
  } finally {
    lock.releaseLock();
  }
}

function readAll_() {
  return {
    sessions: readSessions_(),
    exercises: readExercises_(),
    groups: GROUPS,
    settings: readSettings_(),
    imports: rows_('imports').filter(r => r[0] !== '').reverse().slice(0, 20).map(r => ({
      date: dateCell_(r[0]), file: text_(r[1]), added: toNumber_(r[2]) || 0, updated: toNumber_(r[3]) || 0,
      same: toNumber_(r[4]) || 0, replaced: toNumber_(r[5]) || 0, url: text_(r[7]),
    })),
    sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  };
}

// ───────────────────────────── Drive e menu ─────────────────────────────

function backupFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('BACKUP_FOLDER_ID');
  if (id) {
    try {
      const folder = DriveApp.getFolderById(id);
      if (!folder.isTrashed()) return folder;
    } catch (err) {
      console.warn('Pasta de backup não encontrada, criando outra: ' + err);
    }
  }
  const folder = DriveApp.createFolder(BACKUP_FOLDER_NAME);
  props.setProperty('BACKUP_FOLDER_ID', folder.getId());
  return folder;
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🏋️ Treinos')
    .addItem('Preparar e testar', 'prepararETestar')
    .addToUi();
}

/** Cria as abas e a pasta, pede as autorizações do Google e confere a senha. */
function prepararETestar() {
  const ui = SpreadsheetApp.getUi();
  try {
    Object.keys(TABS).forEach(tab_);
    const folder = backupFolder_();
    const password = prop_('APP_PASSWORD');
    if (password.length < MIN_PASSWORD) {
      ui.alert('Falta a senha', 'As abas e a pasta estão prontas. Agora crie a propriedade APP_PASSWORD com pelo menos ' +
        MIN_PASSWORD + ' caracteres (Apps Script → Configurações do projeto → Propriedades do script).', ui.ButtonSet.OK);
      return;
    }
    ui.alert('Tudo certo!', 'Abas criadas, senha configurada e pasta de backup pronta no Drive:\n' + folder.getUrl(), ui.ButtonSet.OK);
  } catch (err) {
    ui.alert('Algo falhou', String(err.message || err), ui.ButtonSet.OK);
  }
}
