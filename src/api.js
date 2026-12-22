import { demoData } from './demo.js';

const API_URL = (import.meta.env.VITE_API_URL || '').trim();
const PASSWORD = 'td:password';
const CACHE = 'td:data:v1';

export const isDemo = !API_URL;

const read = (store, key) => { try { return store.getItem(key); } catch { return null; } };

export const getPassword = () => read(localStorage, PASSWORD) || read(sessionStorage, PASSWORD);

/** Com "lembrar", senha e cópia dos treinos ficam no aparelho; sem, só até fechar a aba. */
function savePassword(password, remember) {
  try { (remember ? localStorage : sessionStorage).setItem(PASSWORD, password); } catch { /* navegação privada */ }
}

export function logout() {
  try {
    localStorage.removeItem(PASSWORD);
    localStorage.removeItem(CACHE);
    sessionStorage.removeItem(PASSWORD);
  } catch { /* nada a limpar */ }
}

export function getCached() {
  try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; }
}

export function setCached(data) {
  if (isDemo || !read(localStorage, PASSWORD)) return;
  try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch { /* cota cheia: segue sem cache */ }
}

/** O Content-Type text/plain evita o "preflight" de CORS, que o Apps Script não suporta. */
async function post(action, payload = {}, password = getPassword()) {
  let data;
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, action, password }),
    });
    data = await res.json();
  } catch {
    throw new Error('Não consegui falar com a planilha. Confira a internet e a URL do Apps Script.');
  }
  if (data.error) throw Object.assign(new Error(data.error), { code: data.code });
  return data;
}

export async function login(password, remember) {
  const data = await post('data', {}, password);
  savePassword(password, remember);
  setCached(data);
  return data;
}

export async function fetchData() {
  if (isDemo) return demoData();
  const data = await post('data');
  setCached(data);
  return data;
}

export const previewCsv = csv => post('preview', { csv });

export async function importCsv(csv, fileName, replace) {
  const { result, ...data } = await post('import', { csv, fileName, replace });
  setCached(data);
  return { result, data };
}

export async function saveSettings(settings, data) {
  let saved = { settings };
  if (!isDemo) {
    try {
      saved = await post('settings', { settings });
    } catch (err) {
      if (err.message !== 'Ação desconhecida.') throw err;
      throw new Error('O Apps Script está na versão antiga. Cole o Code.gs novo e publique uma nova versão (está no guia).');
    }
  }
  const next = { ...data, ...saved, settings: { ...data.settings, ...saved.settings } };
  setCached(next);
  return next;
}

export const testReminder = () => post('testReminder');
export const telegramLink = () => post('telegramLink');
export const backupNow = () => post('backup');

export async function telegramConfirm(data) {
  const next = { ...data, ...await post('telegramConfirm') };
  setCached(next);
  return next;
}

export async function classify(items, data) {
  const exercises = isDemo
    ? { ...data.exercises, ...Object.fromEntries(items.map(i => [i.name, { ...data.exercises[i.name], group: i.group }])) }
    : (await post('classify', { items })).exercises;
  const next = { ...data, exercises };
  setCached(next);
  return next;
}
