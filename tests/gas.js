// Carrega o Code.gs em Node com uma imitação em memória dos serviços do Google.
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';

const source = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');

class Range {
  constructor(sheet, r, c, h = 1, w = 1) { Object.assign(this, { sheet, r, c, h, w }); }
  getValues() {
    return Array.from({ length: this.h }, (_, i) => Array.from({ length: this.w }, (_, j) =>
      this.sheet.cells[this.r - 1 + i]?.[this.c - 1 + j] ?? ''));
  }
  setValues(values) {
    if (values.length !== this.h || values.some(v => v.length !== this.w)) throw new Error('dimensões erradas');
    if (this.r + this.h - 1 > this.sheet.maxRows) throw new Error('fora da planilha');
    values.forEach((row, i) => row.forEach((v, j) => {
      if (typeof v === 'string' && /^[=+]/.test(v)) throw new Error('virou fórmula: ' + v);
      const line = (this.sheet.cells[this.r - 1 + i] ??= []);
      line[this.c - 1 + j] = typeof v === 'string' ? v.replace(/^'/, '') : v; // o Sheets engole o ' inicial
    }));
    this.sheet.writes++;
    return this;
  }
  setValue(v) { return this.setValues([[v]]); }
  setNumberFormat() { return this; }
  setNumberFormats(f) { if (f.length !== this.h) throw new Error('formatos'); return this; }
  setFontWeight() { return this; }
  clearContent() { for (let i = 0; i < this.h; i++) this.sheet.cells[this.r - 1 + i] = []; return this; }
}

class Sheet {
  constructor() { this.cells = []; this.maxRows = 20; this.writes = 0; }
  getRange(r, c, h, w) { return new Range(this, r, c, h, w); }
  getLastRow() {
    for (let i = this.cells.length; i > 0; i--) if (this.cells[i - 1]?.some(v => v !== '' && v != null)) return i;
    return 0;
  }
  getMaxRows() { return this.maxRows; }
  insertRowsAfter(_, n) { this.maxRows += n; }
  deleteRow(r) { this.cells.splice(r - 1, 1); this.maxRows--; }
  setFrozenRows() {}
  appendRow(row) { this.maxRows = Math.max(this.maxRows, this.getLastRow() + 1); this.getRange(this.getLastRow() + 1, 1, 1, row.length).setValues([row]); }
}

export function loadGas({ password = 'senha-de-teste', driveFails = false, fetch = () => { throw new Error('sem rede'); } } = {}) {
  const props = { APP_PASSWORD: password };
  const sheets = {};
  const files = [];
  const mails = [];
  const triggers = [];
  const alerts = [];
  const folder = {
    getId: () => 'pasta', isTrashed: () => false, getUrl: () => 'https://drive/pasta',
    createFile: blob => {
      if (driveFails) throw new Error('Drive fora do ar');
      files.push(blob);
      return { getUrl: () => 'https://drive/' + randomUUID() };
    },
  };
  const ss = {
    getSheetByName: n => sheets[n] ?? null,
    insertSheet: n => (sheets[n] = new Sheet()),
    getSpreadsheetTimeZone: () => 'America/Sao_Paulo',
    getUrl: () => 'https://sheets/x',
  };
  const services = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {}, getUi: () => ({ ButtonSet: {}, alert: (...a) => alerts.push(a) }) },
    MailApp: { sendEmail: (to, subject, body) => { mails.push({ to, subject, body }); } },
    UrlFetchApp: {
      fetch: (url, options) => {
        const { status = 200, data } = fetch(url, options);
        return { getResponseCode: () => status, getContentText: () => (typeof data === 'string' ? data : JSON.stringify(data)) };
      },
    },
    ScriptApp: {
      getProjectTriggers: () => [...triggers],
      deleteTrigger: t => { triggers.splice(triggers.indexOf(t), 1); },
      newTrigger: name => ({ timeBased: () => ({ everyHours: hours => ({ create: () => { triggers.push({ hours, getHandlerFunction: () => name }); } }) }) }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    DriveApp: { getFolderById: () => folder, createFolder: () => folder },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
    Utilities: {
      sleep() {},
      newBlob: (data, type, name) => ({ data, type, name, getBytes: () => [...new Int8Array(Buffer.from(data))] }),
      base64Encode: bytes => Buffer.from(Int8Array.from(bytes)).toString('base64'),
      DigestAlgorithm: { SHA_1: 'sha1' },
      computeDigest: (algorithm, bytes) => [...new Int8Array(createHash(algorithm).update(Buffer.from(Int8Array.from(bytes))).digest())],
      getUuid: randomUUID,
      formatDate: d => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 16).replace('T', ' '),
    },
  };
  const api = new Function(...Object.keys(services),
    source + '\nreturn { doGet, doPost, parseCsv_, parseDate_, parseHevy_, planMerge_, dueReminder_, runAutomation_, localMs_, prepararETestar, sessionsCsv_, readSessions_ };')(...Object.values(services));
  const call = (action, payload = {}, pass = password) =>
    JSON.parse(api.doPost({ postData: { contents: JSON.stringify({ action, password: pass, ...payload }) } }).text);
  return { ...api, call, sheets, files, props, mails, triggers, alerts };
}

const COLUMNS = ['title', 'start_time', 'end_time', 'description', 'exercise_title', 'superset_id', 'exercise_notes',
  'set_index', 'set_type', 'weight_kg', 'reps', 'distance_km', 'duration_seconds', 'rpe'];

/** Monta um CSV fictício no formato do Hevy. */
export function hevyCsv(rows, columns = COLUMNS) {
  const base = { title: 'Treino A', start_time: '1 jan 2030, 07:00', end_time: '1 jan 2030, 08:00', set_index: 0, set_type: 'normal', exercise_title: 'Agachamento (Barra)', weight_kg: 50, reps: 10 };
  const q = v => (typeof v === 'string' ? `"${v.replaceAll('"', '""')}"` : v ?? '');
  return [columns.map(q).join(','), ...rows.map(r => columns.map(c => q({ ...base, ...r }[c])).join(','))].join('\n');
}
