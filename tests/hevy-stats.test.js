import { describe, expect, it } from 'vitest';
import { estimate, loadBar, parseNumber, repTable, warmup } from '../src/calculators.js';
import { bestSet, exerciseHistory, mostSessionReps, repRecords, trend } from '../src/progress.js';
import { compareShares, enrich, groupOrder, monthKey, monthReport, monthsOf, muscleShare } from '../src/stats.js';

const set = (kg, reps, type = 'normal') => ({ index: 0, type, kg, reps, km: null, seconds: null, rpe: null });
const workout = (start, exercises, end = null) => enrich({ start, end, title: start, exercises: Object.entries(exercises).map(([name, sets]) => ({ name, sets })) });

describe('calculadoras', () => {
  it('1RM e a tabela concordam', () => {
    const rm = estimate(60, 8);
    expect(rm).toBeCloseTo(76);
    const table = repTable(rm);
    expect(table).toHaveLength(12);
    expect(table[7].kg).toBeCloseTo(60);
    expect(table[0].kg).toBe(rm);
    expect([estimate(60, 13), estimate(null, 8), estimate(60, 2.5)]).toEqual([null, null, null]);
  });

  it('lê vírgula e ponto, e recusa o resto', () => {
    expect(['82,5', ' 60.25 ', '', '0', '-5', 'abc', '1e999', '1001'].map(parseNumber)).toEqual([82.5, 60.25, null, null, null, null, null, null]);
  });

  it('monta a barra com o menor número de anilhas', () => {
    expect(loadBar(100, 20, [25, 20, 15, 10, 5, 2.5, 1.25])).toEqual({ side: [25, 15], total: 100, exact: true });
    expect(loadBar(80, 20, [20, 15]).side).toEqual([15, 15]); // pegar sempre a maior falharia
    expect(loadBar(20, 20, [20])).toEqual({ side: [], total: 20, exact: true });
  });

  it('sem carga exata, diz a mais próxima', () => {
    expect(loadBar(81, 20, [20, 10, 5])).toMatchObject({ total: 80, exact: false });
    expect(loadBar(89, 20, [20, 10, 5])).toMatchObject({ total: 90, exact: false });
    expect(loadBar(80, 20, [])).toMatchObject({ side: [], total: 20, exact: false });
    expect(loadBar(9999, 20, [20])).toBeNull();
  });

  it('nenhuma combinação chega mais perto (conferido por força bruta)', () => {
    const plates = [15, 10, 2.5, 1.25];
    const sums = new Set([0]);
    for (let i = 0; i < 9; i++) for (const s of [...sums]) for (const p of plates) if (s + p <= 45) sums.add(s + p);
    for (let target = 20; target <= 90; target += 0.5) {
      const r = loadBar(target, 20, plates);
      const nearest = Math.min(...[...sums].map(s => Math.abs(20 + 2 * s - target)));
      expect(Math.abs(r.total - target)).toBeCloseTo(nearest);
      expect(20 + 2 * r.side.reduce((a, b) => a + b, 0)).toBeCloseTo(r.total);
    }
  });

  it('aquecimento arredonda e tira séries sem sentido', () => {
    expect(warmup(100, 2.5)).toEqual([{ share: 0.4, reps: 5, kg: 40 }, { share: 0.6, reps: 5, kg: 60 }, { share: 0.8, reps: 3, kg: 80 }]);
    expect(warmup(6, 5).map(s => s.kg)).toEqual([5]);
    expect(warmup(2, 5)).toEqual([]);
  });
});

describe('marcas por exercício', () => {
  const entries = exerciseHistory([
    workout('2030-01-02 07:00', { A: [set(100, 1, 'warmup'), set(50, 10), set(60, 5)] }),
    workout('2030-01-04 07:00', { A: [set(55, 10), set(60, 5), set(null, 20)] }),
  ]).get('A');

  it('maior carga em cada número de repetições, sem aquecimento e com a primeira data', () => {
    expect(repRecords(entries).map(r => [r.reps, r.kg, r.date.getDate()])).toEqual([[5, 60, 2], [10, 55, 4]]);
  });

  it('melhor série e treino com mais repetições', () => {
    expect(bestSet(entries)).toMatchObject({ volume: 550, set: { kg: 55, reps: 10 } });
    expect(mostSessionReps(entries).total).toBe(35);
  });
});

describe('tendência do cartão', () => {
  const of = list => trend(exerciseHistory(list.map((s, i) => workout(`2030-01-${String(i + 1).padStart(2, '0')} 07:00`, { A: [s] }))).get('A'));

  it('um treino leve de muitas repetições não apaga a evolução', () => {
    const r = of([set(40, 10), set(50, 10), set(30, 15)]);
    expect(r.values).toHaveLength(2);
    expect(r.pct).toBeCloseTo(25);
  });

  it('não mistura repetições sem carga com carga', () => {
    expect(of([set(null, 8), set(null, 12), set(10, 15)])).toMatchObject({ values: [], pct: null });
    expect(of([set(20, 5), set(null, 8), set(null, 12)])).toMatchObject({ values: [8, 12], pct: 50 });
    expect(of([set(50, 10)]).pct).toBeNull();
  });
});

describe('grupos', () => {
  it('ordem oficial, desconhecidos depois e sem grupo no fim', () => {
    expect(groupOrder(['Sem grupo', 'Zumba', 'Costas', 'Peito', 'Costas'], ['Peito', 'Costas', 'Ombros'])).toEqual(['Peito', 'Costas', 'Zumba', 'Sem grupo']);
    expect(groupOrder(['B', 'A'])).toEqual(['A', 'B']);
  });
});

describe('relatório mensal', () => {
  const exercises = { A: { group: 'Peito' }, B: { group: 'Costas' } };
  const list = [
    workout('2029-12-01 07:00', { A: [set(50, 10)] }, '2029-12-01 08:00'),
    workout('2029-12-20 07:00', { A: [set(50, 10)] }, '2029-12-20 08:00'),
    workout('2030-01-05 07:00', { A: [set(50, 10), set(50, 10)], B: [set(100, 10)] }, '2030-01-05 08:30'),
    workout('2030-01-05 18:00', { B: [set(20, 10)] }),
  ];
  const january = new Date(2030, 0, 1);

  it('mês em andamento compara até o mesmo ponto do anterior', () => {
    const r = monthReport(list, january, new Date(2030, 0, 10, 12));
    expect(r).toMatchObject({ ongoing: true, days: 1, reps: 40, minutes: 90, totals: { workouts: 2, sets: 4, volume: 2200 }, before: { workouts: 1, minutes: 60 } });
    expect(r.best.start).toBe('2030-01-05 07:00');
    expect(r.top).toEqual([{ name: 'A', sets: 2 }, { name: 'B', sets: 2 }]);
  });

  it('mês encerrado compara com o anterior inteiro', () => {
    expect(monthReport(list, january, new Date(2030, 1, 3)).before.workouts).toBe(2);
  });

  it('não compara com um mês que o histórico não cobre', () => {
    expect(monthReport(list, new Date(2029, 11, 1), new Date(2030, 0, 10)).before).toBeNull();
    expect(monthReport(list.slice(1), january, new Date(2030, 0, 10)).before).toBeNull();
  });

  it('dia 31 comparado com um mês mais curto usa o mês inteiro', () => {
    const march = [workout('2030-01-30 07:00', { A: [set(1, 1)] }), workout('2030-02-28 20:00', { A: [set(1, 1)] }), workout('2030-03-02 07:00', { A: [set(1, 1)] })];
    expect(monthReport(march, new Date(2030, 2, 1), new Date(2030, 2, 31, 12)).before.workouts).toBe(1);
  });

  it('lista os meses do atual ao primeiro treino, na virada do ano', () => {
    expect(monthsOf(list, new Date(2030, 1, 28)).map(monthKey)).toEqual(['2030-02', '2030-01', '2029-12']);
  });

  it('grupo que deixou de ser treinado aparece na comparação', () => {
    const before = [{ group: 'Pernas', value: 6, share: 0.75 }, { group: 'Peito', value: 2, share: 0.25 }];
    expect(compareShares([{ group: 'Peito', value: 4, share: 1 }], before)).toEqual([
      { group: 'Peito', value: 4, share: 1, change: 0.75 }, { group: 'Pernas', value: 0, share: 0, change: -0.75 }]);
  });

  it('a ajuda de um exercício assistido não é volume', () => {
    const s = workout('2030-01-05 07:00', { 'Barra Fixa (Assistida)': [set(40, 10)], A: [set(50, 10)] });
    expect([s.volume, s.sets]).toEqual([500, 2]);
    expect(muscleShare([s], exercises, 'volume').map(g => g.group)).toEqual(['Peito']);
  });

  it('treinos só no futuro não quebram', () => {
    expect(monthsOf(list, new Date(2029, 5, 3)).map(monthKey)).toEqual(['2029-06']);
  });

  it('distribuição por séries e por volume soma 100%', () => {
    expect(muscleShare(list.slice(2), exercises)).toEqual([{ group: 'Costas', value: 2, share: 0.5 }, { group: 'Peito', value: 2, share: 0.5 }]);
    expect(muscleShare(list.slice(2), exercises, 'volume').map(g => g.value)).toEqual([1200, 1000]);
  });
});
