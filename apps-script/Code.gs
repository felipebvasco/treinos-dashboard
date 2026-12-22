/**
 * Treinos Dashboard — API em Google Apps Script
 *
 * - doPost → todas as ações, inclusive leitura, exigem a senha
 *     data      devolve treinos, exercícios e importações
 *     preview   analisa um CSV do Hevy e diz o que mudaria, sem gravar nada
 *     import    guarda o CSV original no Drive e faz o merge na planilha
 *     classify  define o grupo muscular de exercícios
 *     saveExercise, deleteExercise  cria, corrige ou apaga um exercício
 *     saveWorkout, deleteWorkout    grava ou apaga um treino planejado
 *     settings  grava objetivo, preferências e lembrete
 *     testReminder, telegramLink, telegramConfirm, backup → botões da tela de Configurações
 * - doGet  → só confirma que a API está no ar (nunca devolve dados)
 * - Menu "🏋️ Treinos" na planilha → preparar e testar a configuração
 *
 * Propriedades do script (Configurações do projeto → Propriedades do script):
 *   APP_PASSWORD → senha do site, com pelo menos 10 caracteres
 *   TELEGRAM_TOKEN → opcional, token do bot criado no @BotFather
 *   GITHUB_TOKEN, GITHUB_REPO → opcionais, backup semanal num repositório privado (usuario/repositorio)
 *   BACKUP_FOLDER_ID → preenchida sozinha com a pasta dos CSVs no Drive
 *   As demais (AUTOMATION_RUN, SENT_EMAIL, BACKUP_OK…) são controladas pelo script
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
    header: ['Exercício', 'Grupo muscular', 'Equipamento', 'Tipo'],
    formats: ['@', '@', '@', '@'],
    before: 3, // colunas da versão anterior: as que faltam são criadas sozinhas
  },
  workouts: {
    name: 'Treinos planejados',
    header: ['Código', 'Treino', 'Ordem', 'Exercício', 'Séries', 'Repetições', 'Descanso (s)', 'Observações'],
    formats: ['@', '@', '0', '@', '0', '@', '0', '@'],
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

const EQUIPMENT = ['Barra', 'Halter', 'Máquina', 'Cabo', 'Peso corporal', 'Kettlebell', 'Elástico', 'Outro'];
/** O que se anota em cada série: carga e repetições, repetições com carga opcional, tempo, ou tempo e distância. */
const TYPES = ['carga', 'corpo', 'tempo', 'distancia'];

/** Preferências aceitas. Listas ficam na planilha separadas por vírgula. */
const SETTINGS = {
  goal: { values: ['hipertrofia', 'forca', 'emagrecimento', 'condicionamento'] },
  days: { values: ['1', '2', '3', '4', '5', '6', '7'] },
  equipment: { values: ['Barra', 'Halter', 'Máquina', 'Cabo', 'Peso corporal'], list: true, required: true },
  limits: { values: ['Joelho', 'Lombar', 'Ombro', 'Cotovelo ou punho'], list: true },
  reminder: { values: ['on', 'off'] },
  reminderDay: { values: ['0', '1', '2', '3', '4', '5', '6'] },
  reminderHour: { values: Array.from({ length: 24 }, (_, i) => String(i)) },
  reminderRepeat: { values: ['on', 'off'] },
  telegram: { values: ['on', 'off'] },
  email: { pattern: /^(|[A-Za-z0-9][\w.+-]*@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+)$/ },
  siteUrl: { pattern: /^(|https?:\/\/[A-Za-z0-9.-]+(:\d+)?)$/ },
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
      case 'saveExercise': return json_(saveExercise_(body.exercise, body.isNew === true));
      case 'deleteExercise': return json_(deleteExercise_(body.name));
      case 'saveWorkout': return json_(saveWorkout_(body.workout, body.seed));
      case 'deleteWorkout': return json_(deleteWorkout_(body.id, body.seed));
      case 'settings': return json_(saveSettings_(body.settings));
      case 'testReminder': return json_(testReminder_());
      case 'telegramLink': return json_(telegramLink_());
      case 'telegramConfirm': return json_(telegramConfirm_());
      case 'backup': return json_(backup_());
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

/** Valor vazio apaga a propriedade: a tela do Google não deixa salvar nada enquanto houver uma vazia. */
function setProp_(name, value) {
  const props = PropertiesService.getScriptProperties();
  if (value === '') props.deleteProperty(name);
  else props.setProperty(name, value);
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
  } else if (spec.before && current.slice(0, spec.before).join('|') === spec.header.slice(0, spec.before).join('|') &&
    sheet.getRange(1, spec.before + 1, sheet.getLastRow(), spec.header.length - spec.before).getValues().every(r => r.every(v => v === ''))) {
    sheet.getRange(1, spec.before + 1, 1, spec.header.length - spec.before)
      .setValues([spec.header.slice(spec.before)]).setFontWeight('bold');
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
    const type = text_(r[3]);
    if (name) map[name] = { group: text_(r[1]), equipment: text_(r[2]), type: TYPES.indexOf(type) === -1 ? '' : type };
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
    fresh.push([x.name, lookup_(x.name), equipment ? equipment[1] : '', '']);
  }));
  appendExercises_(fresh);
}

function appendExercises_(fresh) {
  if (!fresh.length) return;
  const sheet = tab_('exercises');
  const first = sheet.getLastRow() + 1;
  const missing = first + fresh.length - 1 - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
  sheet.getRange(first, 1, fresh.length, 4).setNumberFormat('@').setValues(fresh.map(r => r.map(safe_)));
}

/** Para comparar nomes sem diferença de acento, maiúscula ou espaço. */
function fold_(name) {
  return String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function checkExercise_(input) {
  const x = input || {};
  const out = { name: text_(x.name), group: text_(x.group), equipment: text_(x.equipment), type: text_(x.type) };
  if (!out.name) throw new Error('O exercício está sem nome.');
  if (out.group && GROUPS.indexOf(out.group) === -1) throw new Error('Grupo muscular inválido: ' + out.group);
  if (out.type && TYPES.indexOf(out.type) === -1) throw new Error('Tipo de exercício inválido: ' + out.type);
  return out;
}

function saveExercise_(input, isNew) {
  const x = checkExercise_(input);
  // Só nos novos: um nome que já veio do Hevy precisa continuar idêntico
  if (isNew) x.name = x.name.replace(/\s+/g, ' ');
  if (!x.group) throw new Error('Escolha o grupo muscular.');
  if (!x.type) throw new Error('Escolha o que anotar em cada série.');
  return locked_(() => {
    const rows = rows_('exercises');
    const names = rows.map(r => text_(r[0]));
    const row = names.indexOf(x.name);
    if (isNew) {
      if (x.name.length > 100) throw new Error('O nome do exercício pode ter até 100 letras.');
      if (EQUIPMENT.indexOf(x.equipment) === -1) throw new Error('Equipamento inválido: ' + x.equipment);
      const same = names.filter(n => fold_(n) === fold_(x.name))[0];
      if (same) throw new Error('Esse exercício já existe: ' + same + '.');
      appendExercises_([[x.name, x.group, x.equipment, x.type]]);
    } else {
      if (row === -1) throw new Error('Exercício não encontrado: ' + x.name);
      // O Hevy pode ter trazido um equipamento fora da lista: ele pode ficar como está
      if (EQUIPMENT.indexOf(x.equipment) === -1 && x.equipment !== text_(rows[row][2])) throw new Error('Equipamento inválido: ' + x.equipment);
      tab_('exercises').getRange(row + 2, 2, 1, 3).setValues([[x.group, safe_(x.equipment), x.type]]);
    }
    return { exercises: readExercises_() };
  });
}

function deleteExercise_(input) {
  const name = text_(input);
  return locked_(() => {
    const row = rows_('exercises').map(r => text_(r[0])).indexOf(name);
    if (row === -1) throw new Error('Exercício não encontrado: ' + name);
    if (rows_('sets').some(r => text_(r[5]) === name)) throw new Error('Este exercício tem treinos no histórico e não pode ser apagado.');
    const used = (readWorkouts_() || []).filter(w => w.exercises.some(x => x.name === name)).map(w => w.name);
    if (used.length) throw new Error('Este exercício está em: ' + used.join(', ') + '. Tire-o de lá primeiro.');
    tab_('exercises').deleteRow(row + 2);
    return { exercises: readExercises_() };
  });
}

function locked_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const result = work();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── Treinos planejados ─────────────────────────────

/** null enquanto nada foi gravado: o site então mostra os treinos deduzidos do histórico. */
function readWorkouts_() {
  const byId = {};
  const list = [];
  rows_('workouts').forEach(r => {
    const name = text_(r[1]);
    const id = text_(r[0]) || name;
    if (!id || !text_(r[3])) return;
    // Prefixo: um código só de números mudaria a ordem das chaves, e "__proto__" quebraria o objeto
    const workout = byId['#' + id] || (byId['#' + id] = { id: id, name: name || 'Treino', exercises: [] });
    if (list.indexOf(workout) === -1) list.push(workout);
    workout.exercises.push({ order: toNumber_(r[2]) || 0, name: text_(r[3]), sets: toNumber_(r[4]) || 1, reps: text_(r[5]), rest: toNumber_(r[6]) || 0, notes: text_(r[7]) });
  });
  if (!list.length && !prop_('WORKOUTS_SAVED')) return null;
  list.forEach(w => {
    w.exercises.sort((a, b) => a.order - b.order);
    w.exercises.forEach(x => { delete x.order; });
  });
  return list;
}

/** Dados para cadastrar um exercício do banco. Um grupo mudado à mão na planilha não pode impedir de salvar o treino. */
function exerciseHint_(input) {
  const x = input || {};
  if (!text_(x.name)) throw new Error('Há um exercício sem nome no treino.');
  const allowed = (v, list) => (list.indexOf(text_(v)) === -1 ? '' : text_(v));
  return { group: allowed(x.group, GROUPS), equipment: text_(x.equipment), type: allowed(x.type, TYPES) };
}

function checkWorkout_(input) {
  const w = input || {};
  const whole = (v, min, max, label) => {
    const n = Number(v);
    if (!(Math.floor(n) === n && n >= min && n <= max)) throw new Error(label + ' deve ser um número de ' + min + ' a ' + max + '.');
    return n;
  };
  const id = text_(w.id);
  const name = text_(w.name).replace(/\s+/g, ' ');
  if (!id || id.length > 100) throw new Error('Treino sem código.');
  if (!name || name.length > 60) throw new Error('O nome do treino precisa ter de 1 a 60 letras.');
  if (!Array.isArray(w.exercises) || !w.exercises.length) throw new Error('Adicione pelo menos um exercício.');
  if (w.exercises.length > 40) throw new Error('O treino pode ter até 40 exercícios.');
  return {
    id: id,
    name: name,
    exercises: w.exercises.map(x => ({
      info: exerciseHint_(x),
      name: text_(x.name),
      sets: whole(x.sets, 1, 20, 'Séries'),
      reps: text_(x.reps).slice(0, 20),
      rest: whole(x.rest || 0, 0, 900, 'Descanso'),
      notes: text_(x.notes).slice(0, 500),
    })),
  };
}

function writeWorkouts_(list) {
  const values = [];
  list.forEach(w => w.exercises.forEach((x, i) => values.push(
    [safe_(w.id), safe_(w.name), i + 1, safe_(x.name), x.sets, safe_(x.reps), x.rest || '', safe_(x.notes)])));
  const sheet = tab_('workouts');
  const width = TABS.workouts.header.length;
  const lastBefore = sheet.getLastRow();
  const need = values.length + 1;
  if (sheet.getMaxRows() < need) sheet.insertRowsAfter(sheet.getMaxRows(), need - sheet.getMaxRows());
  if (values.length) {
    sheet.getRange(2, 1, values.length, width).setNumberFormats(values.map(() => TABS.workouts.formats)).setValues(values);
  }
  if (lastBefore > need) sheet.getRange(need + 1, 1, lastBefore - need, width).clearContent();
  setProp_('WORKOUTS_SAVED', 'on');
}

/** Lista atual. Na primeira gravação, começa pelos treinos deduzidos do histórico (`seed`), que o site estava mostrando. */
function currentWorkouts_(seed) {
  return readWorkouts_() || (Array.isArray(seed) ? seed.slice(0, 100).map(checkWorkout_) : []);
}

function saveWorkout_(input, seed) {
  const workout = checkWorkout_(input);
  return locked_(() => {
    const list = currentWorkouts_(seed);
    const at = list.map(w => w.id).indexOf(workout.id);
    if (at === -1) list.push(workout); else list[at] = workout;
    if (list.length > 100) throw new Error('O limite é de 100 treinos.');
    // Exercícios que vieram do banco do site entram na aba Exercícios
    const known = readExercises_();
    const fresh = [];
    list.forEach(w => w.exercises.forEach(x => {
      if (known[x.name] || !x.info) return;
      known[x.name] = true;
      fresh.push([x.name, x.info.group || lookup_(x.name), x.info.equipment, x.info.type]);
    }));
    appendExercises_(fresh);
    writeWorkouts_(list);
    return { workouts: readWorkouts_(), exercises: readExercises_() };
  });
}

function deleteWorkout_(id, seed) {
  return locked_(() => {
    writeWorkouts_(currentWorkouts_(seed).filter(w => w.id !== text_(id)));
    return { workouts: readWorkouts_(), exercises: readExercises_() };
  });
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
    if (values.some(v => (spec.pattern ? !spec.pattern.test(v) : spec.values.indexOf(v) === -1)) || (spec.required && !values.length)) {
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
    if (changes.some(c => /^(reminder|email|telegram)/.test(c[0]))) setProp_('REMINDER_ERROR', '');
    return { settings: readSettings_(), automation: automationStatus_() };
  } finally {
    lock.releaseLock();
  }
}

function readAll_() {
  return {
    sessions: readSessions_(),
    exercises: readExercises_(),
    workouts: readWorkouts_(),
    groups: GROUPS,
    settings: readSettings_(),
    automation: automationStatus_(),
    imports: rows_('imports').filter(r => r[0] !== '').reverse().slice(0, 20).map(r => ({
      date: dateCell_(r[0]), file: text_(r[1]), added: toNumber_(r[2]) || 0, updated: toNumber_(r[3]) || 0,
      same: toNumber_(r[4]) || 0, replaced: toNumber_(r[5]) || 0, url: text_(r[7]),
    })),
    sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  };
}

// ───────────────────────────── Lembrete ─────────────────────────────

const HOUR_MS = 3600000;
const DAY_MS = 24 * HOUR_MS;
const SEND_WINDOW = 4 * HOUR_MS;

/** Hora local como número. Só serve para comparar com outros valores desta função ou de localMs_. */
function localNow_(date) {
  return localMs_(Utilities.formatDate(date || new Date(), timeZone_(), 'yyyy-MM-dd HH:mm'));
}

function localMs_(text) {
  return text ? Date.parse(String(text).replace(' ', 'T') + ':00Z') : null;
}

function localText_(ms) {
  return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
}

function reminderConfig_() {
  const s = readSettings_();
  return {
    on: s.reminder !== 'off',
    day: Number(s.reminderDay || 0),
    hour: Number(s.reminderHour || 19),
    repeat: s.reminderRepeat !== 'off',
    email: s.email || '',
    telegram: s.telegram === 'on',
    siteUrl: s.siteUrl || '',
  };
}

function lastImport_() {
  const dates = rows_('imports').map(r => localMs_(dateCell_(r[0]))).filter(v => v);
  return dates.length ? Math.max.apply(null, dates) : null;
}

/**
 * Qual lembrete cabe agora, ou null. O segundo sai 24 horas depois do primeiro.
 * Uma importação vale para a semana se foi feita até 5 dias antes do lembrete, ou depois dele. Assim, quem importa
 * só no dia do segundo lembrete ainda recebe o da semana seguinte.
 */
function dueReminder_(cfg, now, lastImport) {
  if (!cfg.on) return null;
  const d = new Date(now);
  let slot = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), cfg.hour) - ((d.getUTCDay() - cfg.day + 7) % 7) * DAY_MS;
  if (slot > now) slot -= 7 * DAY_MS;
  if (lastImport !== null && lastImport >= slot - 5 * DAY_MS) return null;
  // Só a data identifica o lembrete: mudar o horário depois do envio não manda outro no mesmo dia
  const id = localText_(slot).slice(0, 10);
  const age = now - slot;
  if (age < SEND_WINDOW) return { id: id + ' #1', second: false };
  if (cfg.repeat && age >= DAY_MS && age < DAY_MS + SEND_WINDOW) return { id: id + ' #2', second: true };
  return null;
}

/** Sem nenhum dado dos treinos: só a data da última importação. */
function reminderText_(cfg, now, lastImport, second) {
  const days = lastImport === null ? null : Math.floor(now / DAY_MS) - Math.floor(lastImport / DAY_MS);
  return [
    second ? 'Segundo lembrete: os treinos da semana ainda não foram importados.' : 'Hora de importar os treinos da semana!',
    '',
    days === null ? 'Ainda não há nenhuma importação.'
      : 'Última importação: ' + (days === 0 ? 'hoje' : days === 1 ? 'ontem' : 'há ' + days + ' dias') + '.',
    '',
    '1. No Hevy: Perfil → Configurações → Exportar e importar dados → Exportar dados → treinos.',
    '2. Abra ' + (cfg.siteUrl ? cfg.siteUrl + '/#/importar' : 'o site') + ' e envie o arquivo.',
  ].join('\n');
}

function channels_(cfg) {
  const out = [];
  if (cfg.email) out.push({ key: 'EMAIL', name: 'E-mail', send: (subject, text) => MailApp.sendEmail(cfg.email, subject, text, { name: 'Treinos' }) });
  if (cfg.telegram) {
    out.push({
      key: 'TELEGRAM', name: 'Telegram',
      send: (subject, text) => {
        const chat = prop_('TELEGRAM_CHAT_ID');
        if (!chat) throw new Error('conecte o Telegram em Configurações.');
        telegram_('sendMessage', { chat_id: chat, text: '🏋️ ' + text, link_preview_options: { is_disabled: true } });
      },
    });
  }
  return out;
}

/** Envia por todos os canais. Com `id`, não repete num canal que já recebeu. Um canal com erro não impede o outro. */
function notify_(cfg, subject, text, id) {
  return channels_(cfg).map(c => {
    if (id && prop_('SENT_' + c.key) === id) return { name: c.name, ok: true, repeated: true };
    try {
      c.send(subject, text);
      if (id) setProp_('SENT_' + c.key, id);
      return { name: c.name, ok: true };
    } catch (err) {
      return { name: c.name, ok: false, error: String(err.message || err) };
    }
  });
}

function testReminder_() {
  const cfg = reminderConfig_();
  if (!channels_(cfg).length) throw new Error('Salve um e-mail ou ligue o Telegram antes de testar.');
  if (Date.now() - Number(prop_('TEST_AT')) < 60000) throw new Error('Espere um minuto antes de enviar outro teste.');
  setProp_('TEST_AT', String(Date.now()));
  const results = notify_(cfg, 'Teste do lembrete de treinos', 'Teste: o lembrete está funcionando!\n\n' + reminderText_(cfg, localNow_(), lastImport_(), false));
  if (results.every(r => r.ok)) setProp_('REMINDER_ERROR', '');
  return { results: results, automation: automationStatus_() };
}

// ───────────────────────────── Telegram ─────────────────────────────

/** Chama um serviço externo sem deixar o token aparecer em mensagens de erro. */
function fetchJson_(url, options, secret) {
  let res;
  try {
    res = UrlFetchApp.fetch(url, Object.assign({ muteHttpExceptions: true }, options));
  } catch (err) {
    throw new Error(String(err.message || err).split(secret).join('***'));
  }
  let data = null;
  try { data = JSON.parse(res.getContentText()); } catch (err) { /* resposta que não é JSON: vale o código HTTP */ }
  return { status: res.getResponseCode(), data: data };
}

function telegram_(method, payload) {
  const token = prop_('TELEGRAM_TOKEN');
  if (!token) throw new Error('TELEGRAM_TOKEN não configurado nas Propriedades do script.');
  const r = fetchJson_('https://api.telegram.org/bot' + token + '/' + method,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload || {}) }, token);
  if (r.data && r.data.ok) return r.data.result;
  if (r.status === 401 || r.status === 404) throw new Error('o Telegram recusou o TELEGRAM_TOKEN. Confira o valor nas Propriedades do script.');
  if (r.status === 403) throw new Error('o bot foi bloqueado na conversa. Desbloqueie e conecte de novo.');
  throw new Error('o Telegram respondeu com erro ' + r.status + (r.data && r.data.description ? ': ' + r.data.description : '.'));
}

/** Passo 1: link que abre o bot com um código. Só quem abrir esse link é aceito, e não qualquer pessoa que ache o bot. */
function telegramLink_() {
  const bot = telegram_('getMe');
  const code = Utilities.getUuid().replace(/-/g, '');
  setProp_('TELEGRAM_CODE', code + ' ' + Date.now());
  return { url: 'https://t.me/' + bot.username + '?start=' + code };
}

/** Passo 2: procura a mensagem com o código e guarda a conversa. */
function telegramCode_() {
  const parts = prop_('TELEGRAM_CODE').split(' ');
  return parts[0] && Date.now() - Number(parts[1]) < HOUR_MS ? parts[0] : '';
}

function telegramConfirm_() {
  const code = telegramCode_();
  if (!code) throw new Error('O link venceu. Clique em Conectar Telegram de novo.');
  const found = telegram_('getUpdates', { offset: -100, allowed_updates: ['message'] })
    .map(u => u.message)
    .filter(m => m && m.chat.type === 'private' && m.text === '/start ' + code)[0];
  if (!found) throw new Error('Ainda não recebi a mensagem. No Telegram, toque em Iniciar na conversa com o bot e confirme de novo.');
  setProp_('TELEGRAM_CHAT_ID', String(found.chat.id));
  setProp_('TELEGRAM_CODE', '');
  return saveSettings_({ telegram: 'on' });
}

// ───────────────────────────── Backup no GitHub ─────────────────────────────

function csvText_(rows) {
  return rows.map(r => r.map(v => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\n') + '\n';
}

/** Histórico no formato do Hevy: para restaurar, basta importar este arquivo no site. */
function sessionsCsv_(sessions) {
  const rows = [['title', 'start_time', 'end_time', 'description', 'exercise_title', 'superset_id', 'exercise_notes',
    'set_index', 'set_type', 'weight_kg', 'reps', 'distance_km', 'duration_seconds', 'rpe']];
  sessions.forEach(s => s.exercises.forEach(x => x.sets.forEach(set => rows.push([
    s.title, s.start, s.end, s.description, x.name, x.superset, x.notes,
    set.index, set.type, set.kg, set.reps, set.km, set.seconds, set.rpe,
  ]))));
  return csvText_(rows);
}

function backupFiles_(sessions) {
  const cells = key => rows_(key).filter(r => r.some(v => v !== '')).map(r => r.map(v => (v instanceof Date ? dateCell_(v) : v)));
  return {
    'treinos.csv': sessionsCsv_(sessions),
    'exercicios.csv': csvText_([TABS.exercises.header].concat(cells('exercises'))),
    'treinos-planejados.csv': csvText_([TABS.workouts.header].concat(cells('workouts'))),
    'importacoes.csv': csvText_([TABS.imports.header].concat(cells('imports'))),
    'configuracoes.csv': csvText_([TABS.settings.header].concat(cells('settings').filter(r => r[0] !== 'email'))),
  };
}

/** O mesmo código que o Git calcula para um arquivo: serve para não gravar o que não mudou. */
function gitSha_(bytes) {
  const head = Utilities.newBlob('blob ' + bytes.length + '\u0000').getBytes();
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, head.concat(bytes))
    .map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

function github_(method, path, payload) {
  const token = prop_('GITHUB_TOKEN');
  const repo = prop_('GITHUB_REPO').replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/*$/, '');
  if (!token || !repo) throw new Error('GITHUB_TOKEN e GITHUB_REPO precisam estar nas Propriedades do script.');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('GITHUB_REPO deve ser no formato usuario/repositorio.');
  const options = { method: method, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } };
  if (payload) { options.contentType = 'application/json'; options.payload = JSON.stringify(payload); }
  const r = fetchJson_('https://api.github.com/repos/' + repo + path, options, token);
  if (r.status === 401) throw new Error('O GitHub recusou o GITHUB_TOKEN. Ele pode ter vencido: gere outro e troque nas Propriedades do script.');
  if ((r.status === 403 || r.status === 429) && /rate limit/i.test((r.data && r.data.message) || '')) throw new Error('O GitHub pediu para esperar. O backup será tentado de novo mais tarde.');
  if (r.status === 403) throw new Error('O GITHUB_TOKEN não tem permissão. Ele precisa de Contents: Read and write nesse repositório.');
  return r;
}

/** Lê tudo com a planilha travada, para não pegar uma importação pela metade. */
function snapshot_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sessions = readSessions_();
    if (!sessions.length) throw new Error('Ainda não há treinos para guardar.');
    return backupFiles_(sessions);
  } finally {
    lock.releaseLock();
  }
}

function backup_() {
  const now = localText_(localNow_());
  setProp_('BACKUP_TRY', now);
  try {
    const files = snapshot_();
    const repo = github_('get', '');
    if (repo.status !== 200) throw new Error('O repositório de GITHUB_REPO não foi encontrado, ou o token não tem acesso a ele.');
    if (repo.data.private !== true) throw new Error('O repositório de backup é público. Torne-o privado: os treinos não serão enviados enquanto isso.');
    // A lista da pasta traz o SHA de cada arquivo sem baixar o conteúdo. 404 = repositório ainda vazio
    const list = github_('get', '/contents/');
    if (list.status !== 200 && list.status !== 404) throw new Error('O GitHub respondeu com erro ' + list.status + ' ao listar os arquivos.');
    const shas = {};
    if (list.status === 200) list.data.forEach(f => { shas[f.name] = f.sha; });
    let changed = 0;
    Object.keys(files).forEach(name => {
      const bytes = Utilities.newBlob(files[name]).getBytes();
      const sha = shas[name];
      if (sha === gitSha_(bytes)) return;
      const body = { message: 'Backup de ' + now + ': ' + name, content: Utilities.base64Encode(bytes) };
      if (sha) body.sha = sha;
      const saved = github_('put', '/contents/' + name, body);
      if (saved.status !== 200 && saved.status !== 201) throw new Error('O GitHub respondeu com erro ' + saved.status + ' ao gravar ' + name + '.');
      changed++;
    });
    setProp_('BACKUP_OK', now);
    setProp_('BACKUP_ERROR', '');
    return { changed: changed, automation: automationStatus_() };
  } catch (err) {
    setProp_('BACKUP_ERROR', String(err.message || err));
    throw err;
  }
}

/** Uma vez por semana. Se falhar, tenta de novo no dia seguinte e avisa no máximo uma vez por semana. */
function weeklyBackup_(cfg, now) {
  if (!prop_('GITHUB_TOKEN') || !prop_('GITHUB_REPO')) return;
  const since = name => { const at = localMs_(prop_(name)); return at === null ? Infinity : now - at; };
  if (since('BACKUP_OK') < 7 * DAY_MS - HOUR_MS || since('BACKUP_TRY') < DAY_MS - HOUR_MS) return;
  if (!rows_('sets').length) return;
  try {
    backup_();
  } catch (err) {
    if (since('BACKUP_WARNED') < 7 * DAY_MS) return;
    const sent = notify_(cfg, 'O backup dos treinos falhou', 'O backup semanal dos treinos falhou.\n\n' + String(err.message || err));
    if (sent.some(r => r.ok)) setProp_('BACKUP_WARNED', localText_(now));
  }
}

// ───────────────────────────── Gatilho de hora em hora ─────────────────────────────

/** Chamada pelo gatilho. O horário escolhido no site é conferido aqui, então mudá-lo não exige mexer no Google. */
function rodarAutomacao() {
  runAutomation_(localNow_());
}

function runAutomation_(now) {
  setProp_('AUTOMATION_RUN', localText_(now));
  const cfg = reminderConfig_();
  const last = lastImport_();
  const due = dueReminder_(cfg, now, last);
  if (due) {
    const failed = notify_(cfg, due.second ? 'Segundo lembrete: importe os treinos da semana' : 'Importe os treinos da semana',
      reminderText_(cfg, now, last, due.second), due.id).filter(r => !r.ok);
    setProp_('REMINDER_ERROR', failed.map(r => r.name + ': ' + r.error).join(' '));
  }
  weeklyBackup_(cfg, now);
}

function installTrigger_() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'rodarAutomacao')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('rodarAutomacao').timeBased().everyHours(1).create();
  setProp_('AUTOMATION_RUN', localText_(localNow_()));
}

/** Situação para a tela de Configurações. Nunca inclui tokens nem o número da conversa. */
function automationStatus_() {
  const run = localMs_(prop_('AUTOMATION_RUN'));
  return {
    trigger: run === null ? 'missing' : localNow_() - run > 6 * HOUR_MS ? 'stopped' : 'ok',
    telegramToken: !!prop_('TELEGRAM_TOKEN'),
    telegramLinked: !!prop_('TELEGRAM_CHAT_ID'),
    telegramPending: !!telegramCode_(),
    reminderError: prop_('REMINDER_ERROR'),
    backupReady: !!prop_('GITHUB_TOKEN') && !!prop_('GITHUB_REPO'),
    backupLast: prop_('BACKUP_OK') || null,
    backupError: prop_('BACKUP_ERROR'),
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

/** Cria as abas, a pasta e o gatilho, pede as autorizações do Google e confere a senha. */
function prepararETestar() {
  const ui = SpreadsheetApp.getUi();
  try {
    Object.keys(TABS).forEach(tab_);
    const folder = backupFolder_();
    installTrigger_();
    // Limpa as vazias deixadas pela versão anterior
    ['REMINDER_ERROR', 'BACKUP_ERROR', 'TELEGRAM_CODE'].forEach(name => { if (!prop_(name)) setProp_(name, ''); });
    const password = prop_('APP_PASSWORD');
    if (password.length < MIN_PASSWORD) {
      ui.alert('Falta a senha', 'As abas e a pasta estão prontas. Agora crie a propriedade APP_PASSWORD com pelo menos ' +
        MIN_PASSWORD + ' caracteres (Apps Script → Configurações do projeto → Propriedades do script).', ui.ButtonSet.OK);
      return;
    }
    ui.alert('Tudo certo!', 'Abas criadas, senha configurada, verificação automática ligada e pasta de backup pronta no Drive:\n' + folder.getUrl(), ui.ButtonSet.OK);
  } catch (err) {
    ui.alert('Algo falhou', String(err.message || err), ui.ButtonSet.OK);
  }
}
