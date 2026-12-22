import { demoData } from './demo.js';
import { payload, workoutsOf } from './workouts.js';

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
  if (data.error === 'Ação desconhecida.') throw new Error('O Apps Script está na versão antiga. Cole o Code.gs novo e publique uma nova versão (está no guia).');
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
  const saved = isDemo ? { settings } : await post('settings', { settings });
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

const merged = (data, changes) => {
  const next = { ...data, ...changes };
  setCached(next);
  return next;
};

export async function saveExercise(exercise, isNew, data) {
  const { name, ...info } = exercise;
  return merged(data, isDemo ? { exercises: { ...data.exercises, [name]: info } } : await post('saveExercise', { exercise, isNew }));
}

export async function deleteExercise(name, data) {
  if (!isDemo) return merged(data, await post('deleteExercise', { name }));
  const { [name]: _, ...exercises } = data.exercises;
  return merged(data, { exercises });
}

/** Antes da primeira gravação, os treinos deduzidos do histórico vão junto, para não sumirem da tela. */
const seed = data => (data.workouts ? undefined : workoutsOf(data).map(w => payload(w, data.exercises)));

export async function saveWorkout(workout, data) {
  const full = payload(workout, data.exercises);
  if (!isDemo) return merged(data, await post('saveWorkout', { workout: full, seed: seed(data) }));
  const list = workoutsOf(data);
  const exercises = { ...data.exercises };
  for (const { name, group, equipment, type } of full.exercises) exercises[name] ??= { group, equipment, type };
  return merged(data, { exercises, workouts: list.some(w => w.id === workout.id) ? list.map(w => (w.id === workout.id ? workout : w)) : [...list, workout] });
}

export async function deleteWorkout(id, data) {
  return merged(data, isDemo ? { workouts: workoutsOf(data).filter(w => w.id !== id) } : await post('deleteWorkout', { id, seed: seed(data) }));
}
