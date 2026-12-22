const nf = digits => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits });
const int = nf(0);
const dec1 = nf(1);
const dec2 = nf(2);

export const num = n => int.format(n);
export const num1 = n => dec1.format(n);
export const kg = n => `${dec2.format(n)} kg`;
/** Para valores estimados, em que mais de uma casa seria falsa precisão. */
export const kg1 = n => `${dec1.format(n)} kg`;
/** Volume: em kg até 10 mil, em toneladas a partir daí. */
export const volume = n => (n < 10000 ? `${int.format(n)} kg` : `${dec1.format(n / 1000)} t`);
export const plural = (n, one, many) => `${int.format(n)} ${n === 1 ? one : many}`;

export function minutes(n) {
  if (n == null) return '–';
  const m = Math.round(n);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
}

/** "2030-01-15 06:30" → Date no horário local (é o horário que o Hevy exportou). */
export function toDate(text) {
  const [y, mo, d, h = 0, mi = 0] = text.split(/[- :]/).map(Number);
  return new Date(y, mo - 1, d, h, mi);
}

const df = options => new Intl.DateTimeFormat('pt-BR', options);
const full = df({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const short = df({ day: 'numeric', month: 'short' });
const month = df({ month: 'long', year: 'numeric' });
const monthShort = df({ month: 'short' });
const clean = s => s.replaceAll('.', '').replaceAll(' de ', ' ');

export const dateFull = d => clean(full.format(d));
export const dateYear = d => `${clean(short.format(d))} ${d.getFullYear()}`;
export const dateShort = d => clean(short.format(d));
export const monthLong = d => month.format(d);
export const monthTiny = d => clean(monthShort.format(d));
export const time = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Texto de uma série: "66 kg × 10", "12 repetições", "5 km · 30 min". */
export function setText(set) {
  const parts = [];
  if (set.kg != null && set.reps != null) parts.push(`${kg(set.kg)} × ${num1(set.reps)}`);
  else if (set.reps != null) parts.push(plural(set.reps, 'repetição', 'repetições'));
  else if (set.kg != null) parts.push(kg(set.kg));
  if (set.km != null) parts.push(`${dec2.format(set.km)} km`);
  if (set.seconds != null) parts.push(set.seconds < 60 ? `${set.seconds} s` : minutes(set.seconds / 60));
  return parts.join(' · ') || '–';
}
