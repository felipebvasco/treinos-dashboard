import { describe, expect, it } from 'vitest';
import { demoData } from '../src/demo.js';
import { minutes, setText, volume } from '../src/format.js';
import { dayKey, enrich, inRange, periodStart, perWeek, previousTotals, muscleShare, monthKey, monthReport, monthsOf, streak, topSet, totals, weekly, weekStart } from '../src/stats.js';

const set = (kg, reps, type = 'normal') => ({ index: 0, type, kg, reps, km: null, seconds: null, rpe: null });
const workout = (start, sets = [set(50, 10)], end = null) => enrich({ start, end, title: 'A', exercises: [{ name: 'X', sets }] });
const now = new Date(2030, 0, 16, 12); // quarta-feira

describe('métricas', () => {
  it('volume e séries ignoram o aquecimento', () => {
    const s = workout('2030-01-14 07:00', [set(20, 10, 'warmup'), set(50, 10), set(60, 5, 'failure'), set(null, 12)], '2030-01-14 08:10');
    expect([s.sets, s.volume, s.minutes]).toEqual([3, 800, 70]);
  });

  it('a semana começa na segunda-feira', () => {
    expect(dayKey(weekStart(new Date(2030, 0, 13, 23)))).toBe('2030-01-07'); // domingo
    expect(dayKey(weekStart(new Date(2030, 0, 14, 0)))).toBe('2030-01-14'); // segunda
  });

  it('semanas sem treino aparecem zeradas', () => {
    const list = [workout('2030-01-02 07:00'), workout('2030-01-15 07:00')];
    expect(weekly(list, periodStart(list, 12, now), now).map(w => w.workouts)).toEqual([1, 0, 1]);
  });

  it('sequência tolera a semana atual vazia, mas não um buraco', () => {
    expect(streak([workout('2029-12-20 07:00'), workout('2030-01-02 07:00'), workout('2030-01-08 07:00')], now)).toBe(2);
    expect(streak([workout('2029-12-20 07:00')], now)).toBe(0);
  });

  it('compara com o período anterior só quando há histórico, e até o mesmo ponto', () => {
    const list = [workout('2030-01-07 07:00'), workout('2030-01-12 07:00'), workout('2030-01-14 07:00')];
    expect(previousTotals(list, 1, now).workouts).toBe(1); // o treino do dia 12 é depois do ponto equivalente
    expect(previousTotals(list, 4, now)).toBeNull();
  });

  it('frequência semanal usa os dias decorridos', () => {
    const list = [workout('2030-01-07 07:00'), workout('2030-01-14 07:00')];
    expect(perWeek(list, periodStart(list, 4, now), now)).toBeCloseTo(2 / (10 / 7));
  });

  it('séries por grupo e melhor série', () => {
    expect(muscleShare([workout('2030-01-14 07:00', [set(1, 1), set(1, 1)])], { X: { group: 'Peito' } })).toEqual([{ group: 'Peito', value: 2, share: 1 }]);
    expect(muscleShare([workout('2030-01-14 07:00')], {})[0].group).toBe('Sem grupo');
    expect(topSet({ sets: [set(50, 8), set(60, 5), set(60, 6)] })).toMatchObject({ kg: 60, reps: 6 });
  });
});

it('formatos', () => {
  expect([volume(9500), volume(12340), minutes(65), minutes(59.6), setText(set(52.5, 8))]).toEqual(['9.500 kg', '12,3 t', '1h05', '1h00', '52,5 kg × 8']);
});

it('demo nunca cria treinos no futuro', () => {
  const sessions = demoData(now).sessions.map(enrich);
  expect(sessions.length).toBeGreaterThan(60);
  expect(inRange(sessions, now, new Date(2031, 0, 1))).toHaveLength(0);
  expect(totals(sessions).volume).toBeGreaterThan(0);
});
