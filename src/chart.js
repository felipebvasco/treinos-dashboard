import { BarController, BarElement, CategoryScale, Chart, LinearScale, LineController, LineElement, PointElement } from 'chart.js';
import { hideTooltip, showTooltip } from './dom.js';
import { addDays } from './stats.js';
import { dateShort } from './format.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, LineController, LineElement, PointElement);

/** Cor de um token do CSS já resolvida para o tema atual (o canvas não entende var() nem light-dark()). */
function token(name) {
  const probe = document.createElement('span');
  probe.style.color = `var(${name})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

const leave = { id: 'leave', afterEvent(_, { event }) { if (event.type === 'mouseout') hideTooltip(); } };

export function weeklyChart(canvas, weeks, metric) {
  const ink = token('--ink-2');
  const accent = token('--accent');
  const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact' });
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels: weeks.map(w => dateShort(w.start)),
      datasets: [{
        data: weeks.map(metric.get), backgroundColor: accent, hoverBackgroundColor: token('--accent-strong'),
        maxBarThickness: 24, borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: 'bottom',
      }],
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      onHover(event, items) {
        if (!items.length) return hideTooltip();
        const w = weeks[items[0].index];
        const box = canvas.getBoundingClientRect();
        showTooltip(box.x + items[0].element.x, box.y + items[0].element.y,
          `${dateShort(w.start)} a ${dateShort(addDays(w.start, 6))}`, [[metric.format(metric.get(w)), metric.label.toLowerCase()]]);
      },
      scales: {
        x: { grid: { display: false }, border: { color: token('--axis') }, ticks: { color: ink, maxRotation: 0, autoSkipPadding: 16 } },
        y: {
          beginAtZero: true, border: { display: false }, grid: { color: token('--grid') },
          ticks: { color: ink, maxTicksLimit: 5, precision: 0, callback: v => (Math.max(...weeks.map(metric.get)) >= 10000 ? compact.format(v) : v.toLocaleString('pt-BR')) },
        },
      },
    },
    plugins: [leave],
  });
}

/** Linha com um ponto por treino. O eixo não começa no zero: aqui importa a variação, e a posição (não a altura) é lida. */
export function progressChart(canvas, points, metric) {
  const accent = token('--accent');
  const ink = token('--ink-2');
  const label = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return new Chart(canvas, {
    type: 'line',
    data: {
      labels: points.map(p => dateShort(p.date)),
      datasets: [{
        data: points.map(p => p.value), borderColor: accent, borderWidth: 2, borderJoinStyle: 'round', spanGaps: true,
        pointRadius: points.length > 40 ? 0 : 5, pointHoverRadius: 6, pointBackgroundColor: accent,
        pointBorderColor: token('--surface'), pointBorderWidth: 2, clip: 8,
      }],
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      layout: { padding: { right: 8, top: 8 } },
      interaction: { mode: 'index', intersect: false },
      onHover(event, items) {
        if (!items.length) return hideTooltip();
        const p = points[items[0].index];
        const box = canvas.getBoundingClientRect();
        showTooltip(box.x + items[0].element.x, box.y + items[0].element.y, dateShort(p.date), [[metric.format(p.value), metric.label]]);
      },
      scales: {
        x: { grid: { display: false }, border: { color: token('--axis') }, ticks: { color: ink, maxRotation: 0, autoSkipPadding: 16 } },
        y: { grace: '10%', border: { display: false }, grid: { color: token('--grid') }, ticks: { color: ink, maxTicksLimit: 5, callback: label } },
      },
    },
    plugins: [leave],
  });
}
