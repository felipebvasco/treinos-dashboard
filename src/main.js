import './style.css';
import { fetchData, getCached, getPassword, isDemo, login, logout } from './api.js';
import { h, hideTooltip, icon, toast } from './dom.js';
import { enrich } from './stats.js';
import { calculatorsView } from './views/calculators.js';
import { exercisesView } from './views/exercises.js';
import { historyView } from './views/history.js';
import { importView } from './views/import.js';
import { insightsView } from './views/insights.js';
import { overviewView, skeletonView } from './views/overview.js';
import { reportView } from './views/report.js';
import { settingsView } from './views/settings.js';
import { workoutsView } from './views/workouts.js';

const app = document.getElementById('app');
// `extra`: fora da barra do celular, que só comporta seis. Lá, o acesso é por links nas outras telas
const ROUTES = {
  '': { label: 'Visão geral', short: 'Início', icon: 'home', view: overviewView },
  exercicios: { label: 'Exercícios', icon: 'chart', view: exercisesView },
  treinos: { label: 'Treinos', icon: 'dumbbell', view: workoutsView },
  insights: { label: 'Insights', icon: 'bulb', view: insightsView },
  historico: { label: 'Histórico', icon: 'history', view: historyView },
  relatorio: { label: 'Relatório mensal', icon: 'calendar', view: reportView, extra: true, parent: '' },
  calculadoras: { label: 'Calculadoras', icon: 'calculator', view: calculatorsView, extra: true, parent: 'exercicios' },
  importar: { label: 'Importar', icon: 'upload', view: importView, extra: true, parent: '' },
  config: { label: 'Configurações', short: 'Ajustes', icon: 'settings', view: settingsView },
};

let data = null;
let cleanup = null;
let shown = null;

const ctx = {
  get data() { return data; },
  setData(next, { render: again = true } = {}) {
    data = { ...next, sessions: next.sessions.map(enrich) };
    if (again) render();
  },
  onError(err) {
    if (err.code === 'auth') { signOut(); toast('A senha mudou. Entre de novo.'); } else toast(err.message);
  },
  signOut,
  onTheme: () => render(),
};

function signOut() {
  logout();
  data = null;
  renderLogin();
}

function route() {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  return { path: ROUTES[path] ? path : '', params: new URLSearchParams(query) };
}

function shell(content, path) {
  return h('div', { class: 'shell' },
    h('nav', { class: 'nav', 'aria-label': 'Seções' },
      h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand-mark' }, icon('dumbbell')), h('span', {}, 'Treinos')),
      Object.entries(ROUTES).map(([key, r]) =>
        h('a', { class: `nav-link${r.extra ? ' extra' : ''}${ROUTES[path].parent === key ? ' parent' : ''}`, href: `#/${key}`, 'aria-current': key === path ? 'page' : null }, icon(r.icon), h('span', { class: r.short && 'long' }, r.label), r.short && h('span', { class: 'short', 'aria-hidden': 'true' }, r.short)))),
    h('main', { class: 'main', id: 'main' },
      isDemo && h('p', { class: 'notice' }, 'Modo demo com treinos fictícios. Configure ', h('code', {}, 'VITE_API_URL'), ' para usar os seus.'),
      content));
}

function render() {
  cleanup?.();
  cleanup = null;
  hideTooltip();
  if (!isDemo && !getPassword()) return renderLogin();
  const { path, params } = route();
  document.title = `${ROUTES[path].label} · Treinos`;
  if (!data) return app.replaceChildren(shell(skeletonView(), path));
  const { el, destroy, mounted } = ROUTES[path].view(ctx, params);
  app.replaceChildren(shell(el, path));
  cleanup = destroy;
  mounted?.();
  const place = path + params;
  if (shown !== null && shown !== place) scrollTo(0, 0);
  shown = place;
}

function renderLogin() {
  cleanup?.();
  cleanup = null;
  document.title = 'Entrar · Treinos';
  const error = h('p', { class: 'form-error', role: 'alert' });
  const button = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Entrar');
  const password = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
  const remember = h('input', { type: 'checkbox', name: 'remember' });
  app.replaceChildren(h('main', { class: 'login' },
    h('form', {
      class: 'card login-card',
      async onsubmit(e) {
        e.preventDefault();
        button.disabled = true;
        button.textContent = 'Entrando…';
        error.textContent = '';
        try {
          ctx.setData(await login(password.value, remember.checked));
        } catch (err) {
          error.textContent = err.message;
          button.disabled = false;
          button.textContent = 'Entrar';
        }
      },
    },
    h('span', { class: 'brand-mark big' }, icon('dumbbell')),
    h('h1', {}, 'Treinos'),
    h('label', { class: 'field' }, h('span', {}, 'Senha'), password),
    h('label', { class: 'check' }, remember, h('span', {}, 'Lembrar neste aparelho')),
    error, button)));
  password.focus();
}

async function start() {
  if (!isDemo && !getPassword()) return renderLogin();
  const cached = isDemo ? null : getCached();
  if (cached) ctx.setData(cached); else render();
  const before = JSON.stringify(cached);
  try {
    const fresh = await fetchData();
    // Não redesenha à toa nem apaga uma importação ou edição em andamento
    const busy = () => route().path === 'importar' || document.querySelector('.editor');
    if (JSON.stringify(fresh) !== before) ctx.setData(fresh, { render: !cached || !busy() });
  } catch (err) {
    if (data || err.code === 'auth') return ctx.onError(err);
    app.replaceChildren(shell(h('div', { class: 'card empty' }, h('h2', {}, 'Não deu para carregar'), h('p', {}, err.message),
      h('button', { class: 'btn btn-primary', type: 'button', onclick: () => location.reload() }, 'Tentar de novo')), route().path));
  }
}

addEventListener('hashchange', render);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => data && render());
start();
