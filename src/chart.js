import { BarController, BarElement, CategoryScale, Chart, LinearScale } from 'chart.js';
import { hideTooltip, showTooltip } from './dom.js';
import { addDays } from './stats.js';
import { dateShort } from './format.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale);

/** Cor de um token do CSS já resolvida para o tema atual (o canvas não entende var() nem light-dark()). */
function token(name) {
  const probe = document.createElement('span');
  probe.style.color = `var(${name})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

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
    plugins: [{ id: 'leave', afterEvent(_, { event }) { if (event.type === 'mouseout') hideTooltip(); } }],
  });
}
