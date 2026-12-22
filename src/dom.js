/** Cria elementos sem innerHTML: textos do CSV nunca são interpretados como HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key === 'style') for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter(c => c != null && c !== false));
  return el;
}

/** Enter num campo não envia o formulário; no celular, fecha o teclado. */
export function hideKeyboard(e) {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  e.preventDefault();
  if (matchMedia('(pointer: coarse)').matches) e.target.blur();
}

const ICONS = {
  home: 'M4 20V10M12 20V4M20 20v-7',
  history: 'M5 4h14v16H5zM9 9h6M9 13h6',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  chart: 'M4 17l5-6 4 4 7-9M15 6h5v5',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.500 1 2.500h6c0-1 .2-1.700 1-2.500A6 6 0 0 0 12 3',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  calculator: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4',
  dumbbell: 'M9 12h6M8 8v8M16 8v8M5 10v4M19 10v4',
};

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4000);
}

/** Tooltip único da página. `lines`: [valor, rótulo][] com o título em cima. */
export function showTooltip(x, y, title, lines) {
  const el = document.getElementById('tooltip');
  el.replaceChildren(h('div', { class: 'tooltip-title' }, title),
    ...lines.map(([value, label]) => h('div', {}, h('strong', {}, value), ' ', label)));
  el.hidden = false;
  const { width, height } = el.getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(x - width / 2, innerWidth - width - 8))}px`;
  el.style.top = `${y - height - 12 < 8 ? y + 20 : y - height - 12}px`;
}

export function hideTooltip() {
  document.getElementById('tooltip').hidden = true;
}

/** Mostra o tooltip no mouse, no toque e no foco do teclado. */
export function withTooltip(el, title, lines) {
  el.addEventListener('pointermove', e => showTooltip(e.clientX, e.clientY, title, lines));
  el.addEventListener('pointerleave', hideTooltip);
  el.addEventListener('focus', () => {
    const r = el.getBoundingClientRect();
    showTooltip(r.x + r.width / 2, r.y, title, lines);
  });
  el.addEventListener('blur', hideTooltip);
  return el;
}
