import { describe, expect, it } from 'vitest';
import { CATALOG, patternOf } from '../src/catalog.js';
import { demoData } from '../src/demo.js';
import { DEFAULTS, EQUIPMENT, GOALS, LIMITS, preferences, setsTarget } from '../src/goals.js';
import { analyze, condense, fullWeeks, stall, weeklySets } from '../src/insights.js';
import { bests, exerciseHistory, latestRecords, oneRepMax, records } from '../src/progress.js';
import { addDays, dayKey, enrich } from '../src/stats.js';
import { loadGas } from './gas.js';

const now = new Date(2030, 1, 20, 12); // quarta-feira
const set = (kg, reps, type = 'normal') => ({ index: 0, type, kg, reps, km: null, seconds: null, rpe: null });
/** Treino `ago` dias antes de `now`: { Exercício: [[kg, reps], …] } */
const workout = (ago, exercises) => enrich({
  start: `${dayKey(addDays(now, -ago))} 07:00`, end: null, title: 'T', description: '',
  exercises: Object.entries(exercises).map(([name, sets]) => ({ name, superset: '', notes: '', sets: sets.map(s => set(...s)) })),
});
const groupsOf = map => Object.fromEntries(Object.entries(map).map(([n, group]) => [n, { group }]));
const titles = r => r.insights.map(i => i.title);

describe('evolução e recordes', () => {
  it('1RM estimado', () => {
    expect(oneRepMax(set(100, 1))).toBe(100);
    expect(oneRepMax(set(60, 10))).toBeCloseTo(80);
    expect([oneRepMax(set(60, 13)), oneRepMax(set(null, 10)), oneRepMax(set(0, 10))]).toEqual([null, null, null]);
  });

  it('junta o exercício repetido no mesmo treino e ignora aquecimento', () => {
    const s = workout(1, { A: [[100, 5, 'warmup'], [50, 10]] });
    s.exercises.push({ name: 'A', sets: [set(60, 5)] });
    expect(exerciseHistory([s]).get('A')).toMatchObject([{ kg: 60, repsAtTop: 5, volume: 800 }]);
  });

  it('a primeira vez não é recorde; depois valem carga, 1RM e repetições', () => {
    const list = records(exerciseHistory([
      workout(20, { A: [[50, 8]], B: [[null, 10]] }), workout(15, { A: [[50, 10]], B: [[null, 9]] }),
      workout(10, { A: [[55, 5]], B: [[null, 12]] }), workout(5, { A: [[55, 5]] }),
    ]));
    expect(list.map(r => [r.name, r.kind, r.before])).toEqual([['A', 'kg', 50], ['B', 'reps', 10], ['A', 'oneRm', 50 * (1 + 8 / 30)]]);
    expect(latestRecords(list).map(r => r.name)).toEqual(['A', 'B']);
  });

  it('melhores marcas apontam a primeira vez que aconteceram', () => {
    const b = bests(exerciseHistory([workout(9, { A: [[50, 8]] }), workout(2, { A: [[50, 8]] })]).get('A'));
    expect(dayKey(b.kg.date)).toBe('2030-02-11');
  });
});

describe('médias semanais', () => {
  it('usa até 4 semanas completas, sem a atual e sem um começo no meio da semana', () => {
    expect(fullWeeks([workout(100, {})], now).count).toBe(4);
    expect(fullWeeks([workout(16, {})], now).count).toBe(2); // começou na segunda
    expect(fullWeeks([workout(13, {})], now).count).toBe(1); // começou na quinta
    expect(fullWeeks([workout(1, {})], now).count).toBe(0);
  });

  it('conta meia série para o músculo que trabalha junto', () => {
    const list = [workout(9, { 'Supino Reto (Barra)': [[50, 8], [50, 8]] }), workout(8, { 'Supino Reto (Barra)': [[50, 8], [50, 8]] })];
    const r = weeklySets(list, groupsOf({ 'Supino Reto (Barra)': 'Peito' }), { ...fullWeeks([workout(16, {})], now) });
    const get = g => r.find(x => x.group === g);
    expect(get('Peito')).toMatchObject({ direct: 2, indirect: 0 });
    expect(get('Tríceps')).toMatchObject({ direct: 0, indirect: 1, total: 1 });
  });
});

describe('estagnação', () => {
  const history = kgs => exerciseHistory(kgs.map((k, i) => workout((kgs.length - 1 - i) * 7 + 1, { A: [[k, 8]] }))).get('A');
  it('só acusa com 5 treinos em 4 semanas e sem marca nova', () => {
    expect(stall('A', history([50, 52, 52, 52, 52]))).toMatchObject({ drop: 0 });
    expect(stall('A', history([50, 52, 50, 50, 54]))).toBeNull();
    expect(stall('A', history([52, 52, 52, 52]))).toBeNull();
    // Mais carga com menos repetições: o 1RM estimado cai, mas não é estagnação
    const heavier = exerciseHistory([[50, 10], [50, 10], [50, 10], [50, 10], [55, 6]].map((s, i) => workout((4 - i) * 7 + 1, { A: [s] }))).get('A');
    expect(stall('A', heavier)).toBeNull();
    expect(stall('A', history([50, 60, 50, 50, 50])).drop).toBeGreaterThan(0.05);
  });
});

describe('casos apontados na revisão neutra', () => {
  const weekly = (name, list) => list.map((sets, i) => workout((list.length - 1 - i) * 7 + 1, { [name]: [sets, sets] }));
  const run = (name, list, prefs = {}) => analyze({ exercises: {}, sessions: weekly(name, list) }, preferences(prefs), now);
  const judged = r => titles(r).filter(t => /^(Estagnado|Queda)/.test(t));

  it('progresso acima de 12 repetições não é estagnação, e vira recorde', () => {
    expect(judged(run('A', [[50, 10], [50, 10], [50, 10], [50, 10], [50, 10], [60, 14], [60, 15], [60, 16]], { goal: 'condicionamento' }))).toEqual([]);
    expect(judged(run('A', [[50, 11], [50, 11], [50, 12], [50, 13], [50, 14], [50, 15]], { goal: 'condicionamento' }))).toEqual([]);
    expect(run('A', [[20, 15], [20, 16]]).records).toMatchObject([{ kind: 'reps', value: 16, before: 15, kg: 20 }]);
  });

  it('parado acima de 12 repetições é avaliado', () => {
    const r = run('A', Array(8).fill([20, 15]), { goal: 'condicionamento' });
    expect(r.canJudgeStall).toBe(true);
    expect(r.insights.find(i => i.title === 'Estagnado: A').text).toContain('20 kg × 15 no melhor');
  });

  it('não compara com carga e sem carga, nem faixas de repetições diferentes', () => {
    expect(judged(run('Barra Fixa', [[20, 5], [20, 5], [null, 12], [null, 12], [null, 12]]))).toEqual([]);
    expect(judged(run('A', [[60, 10], [60, 10], [60, 10], [40, 16], [40, 16], [40, 16]]))).toEqual([]);
  });

  it('assistido não gera recorde nem conselho de carga', () => {
    const r = run('Barra Fixa (Assistida)', [[30, 12], [35, 12], [40, 12], [40, 12], [40, 12]]);
    expect([r.records, r.insights.filter(i => /Barra Fixa/.test(i.title))]).toEqual([[], []]);
  });

  it('RPE baixo dentro da faixa indica folga', () => {
    const s = workout(1, { A: [[50, 8], [50, 8]] });
    const get = rpe => { s.exercises[0].sets.forEach(x => { x.rpe = rpe; }); return titles(analyze({ exercises: {}, sessions: [s] }, preferences(), now)); };
    expect([get(7), get(9), get(null)]).toEqual([['Suba a carga: A'], [], []]);
  });

  it('depois de uma pausa só orienta a volta', () => {
    const list = [60, 58, 53, 51, 46, 44, 30].map(d => workout(d, { 'Supino Reto (Barra)': [[50, 9]] }));
    const r = analyze({ exercises: {}, sessions: list }, preferences({ days: 1 }), now);
    expect([titles(r), r.suggestions, r.groups]).toEqual([['30 dias sem treinar'], [], []]);
    expect(r.insights[0].text).toContain('menos carga');
  });

  it('na pausa não manda subir carga nem acusa estagnação', () => {
    const list = [55, 48, 41, 34, 27, 20].map(d => workout(d, { A: [[50, 12], [50, 12]] }));
    expect(titles(analyze({ exercises: {}, sessions: list }, preferences(), now))).toEqual(['20 dias sem treinar']);
  });

  it('queda de repetições com a mesma carga é queda; série de apoio não conta', () => {
    const cond = { goal: 'condicionamento' };
    expect(judged(run('A', [[20, 19], [20, 19], [20, 19], [20, 19], [20, 13], [20, 13], [20, 13]], cond))).toEqual(['Queda: A']);
    const mixed = [12, 12, 12, 8, 8, 8].map((r, i) => workout((5 - i) * 7 + 1, { A: [[60, 14], [40, r]] }));
    expect(judged(analyze({ exercises: {}, sessions: mixed }, preferences(cond), now))).toEqual(['Estagnado: A']);
  });

  it('semana leve não é folga para subir a carga', () => {
    const light = workout(1, { A: [[40, 8], [40, 8]] });
    light.exercises[0].sets.forEach(x => { x.rpe = 6; });
    expect(titles(analyze({ exercises: {}, sessions: [workout(4, { A: [[60, 8], [60, 8]] }), light] }, preferences(), now))).toEqual([]);
  });

  it('nomes parecidos com flexão de braço e remada', () => {
    expect(['Flexão', 'Flexão de Braço', 'Flexão Nórdica', 'Flexão Plantar', 'Flexão de Punho', 'Upright Row', 'Bent Over Row'].map(n => patternOf(n)?.id))
      .toEqual(['supino-reto', 'supino-reto', 'flexora', 'panturrilha-em-pe', undefined, undefined, 'remada']);
  });

  it('cada limitação tira os movimentos que mais exigem a articulação', () => {
    const allowed = limit => new Set(CATALOG.filter(c => !c.stress.includes(limit)).map(c => c.pattern));
    for (const p of ['supino-reto', 'supino-inclinado', 'crucifixo', 'desenvolvimento', 'elevacao-lateral', 'mergulho']) expect(allowed('Ombro')).not.toContain(p);
    for (const p of ['agachamento', 'leg-press', 'unilateral-pernas', 'extensora']) expect(allowed('Joelho')).not.toContain(p);
    for (const p of ['terra-romeno', 'leg-press']) expect(allowed('Lombar')).not.toContain(p);
    for (const p of ['mergulho', 'triceps-frances']) expect(allowed('Cotovelo ou punho')).not.toContain(p);
  });
});

describe('insights', () => {
  const exercises = groupsOf({ 'Supino Reto (Barra)': 'Peito', 'Puxada Alta (Cabo)': 'Costas' });
  const base = [16, 14, 9, 7, 1].map(d => workout(d, { 'Supino Reto (Barra)': [[50, 9], [50, 8]] }));

  it('manda subir a carga só quando todas as séries chegam ao topo da faixa', () => {
    const run = (reps, goal = 'hipertrofia') => titles(analyze({ exercises, sessions: [...base, workout(0, { 'Supino Reto (Barra)': reps })] }, preferences({ goal }), now));
    expect(run([[50, 12], [50, 12]])).toContain('Suba a carga: Supino Reto (Barra)');
    expect(run([[50, 12], [50, 11]])).not.toContain('Suba a carga: Supino Reto (Barra)');
    expect(run([[50, 6], [50, 6]], 'forca')).toContain('Suba a carga: Supino Reto (Barra)');
    expect(run([[80, 4], [80, 3]])).toContain('Carga alta para o objetivo: Supino Reto (Barra)');
  });

  it('frequência, séries abaixo da meta e sugestões seguem as preferências', () => {
    const r = analyze({ exercises, sessions: base }, preferences({ days: 4 }), now);
    expect(titles(r)).toContain('Treinos abaixo da meta semanal');
    const low = r.insights.find(i => i.title.includes('poucas séries'));
    expect(low.text).toMatch(/Costas, 0 de 10/);
    expect(titles(analyze({ exercises, sessions: base }, preferences({ days: 2 }), now))).toContain('Meta de treinos cumprida');
    expect(r.suggestions.length).toBeGreaterThan(0);
    expect(r.suggestions.length).toBeLessThanOrEqual(6);
  });

  it('nunca sugere exercício já feito, sem equipamento ou que force uma limitação', () => {
    for (const equipment of EQUIPMENT) for (const limit of LIMITS) {
      const r = analyze({ exercises, sessions: base }, preferences({ equipment: [equipment], limits: [limit] }), now);
      for (const s of r.suggestions) {
        expect(s.equipment).toBe(equipment);
        expect(s.stress).not.toContain(limit);
        expect(s.name).not.toBe('Supino Reto (Barra)');
      }
    }
  });

  it('não sugere outra versão de um movimento que a pessoa já faz', () => {
    const r = analyze({ exercises, sessions: base }, preferences(), now);
    expect(r.suggestions.map(s => s.pattern)).not.toContain('supino-reto');
  });

  it('média exata na meta não conta como abaixo', () => {
    const list = [16, 14, 12, 9, 8, 7].map(d => workout(d, { 'Puxada Alta (Cabo)': Array(d === 16 || d === 9 ? 4 : 3).fill([50, 8]) }));
    const range = fullWeeks([workout(30, {})], now);
    const costas = weeklySets(list, exercises, { ...range, count: 3 }).find(g => g.group === 'Costas');
    expect(costas.direct * 3).toBe(20);
    expect(analyze({ exercises, sessions: list }, preferences(), now).groups.find(g => g.group === 'Costas').status).toBe('ok');
  });

  it('com pouco histórico não tira conclusões sobre semanas', () => {
    const r = analyze({ exercises, sessions: [workout(1, { 'Supino Reto (Barra)': [[50, 8]] })] }, preferences(), now);
    expect([r.enough, r.groups, r.suggestions, r.insights]).toEqual([false, [], [], []]);
  });

  it('junta avisos repetidos só na lista', () => {
    const many = Object.fromEntries(['A', 'B', 'C', 'D', 'E'].map(n => [n, [[50, 12], [50, 12]]]));
    const run = m => analyze({ exercises, sessions: [workout(1, m)] }, preferences(), now).insights;
    expect(run(many)).toHaveLength(5);
    expect(condense(run(many))).toMatchObject([{ title: 'Suba a carga em 5 exercícios', text: expect.stringContaining('e mais 1') }]);
    delete many.D; delete many.E;
    expect(condense(run(many))).toHaveLength(3);
  });

  it('avisa sobre uma semana sem treinar', () => {
    expect(titles(analyze({ exercises, sessions: base.slice(0, 3) }, preferences(), now))[0]).toBe('9 dias sem treinar');
  });

  it('funciona com o demo em todos os objetivos', () => {
    const demo = demoData(now);
    for (const goal of Object.keys(GOALS)) {
      const r = analyze({ ...demo, sessions: demo.sessions.map(enrich) }, preferences({ goal }), now);
      expect(r.insights.length).toBeGreaterThan(0);
      expect(JSON.stringify([r.insights, r.suggestions])).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

describe('catálogo e preferências', () => {
  it('cada exercício do catálogo é reconhecido pelo próprio movimento', () => {
    for (const c of CATALOG) expect([c.name, patternOf(c.name)?.id]).toEqual([c.name, c.pattern]);
  });

  it('preferências inválidas voltam ao padrão', () => {
    expect(preferences(undefined)).toEqual(DEFAULTS);
    expect(preferences({ goal: 'toString', days: '9', equipment: [], limits: ['x', 'Joelho'] })).toEqual({ ...DEFAULTS, limits: ['Joelho'] });
    expect(setsTarget('Bíceps', 'hipertrofia')).toEqual([6, 12]);
  });

  it('o Apps Script grava, atualiza e valida', () => {
    const gas = loadGas();
    expect(gas.call('data').settings).toEqual({});
    const all = { goal: 'forca', days: 3, equipment: ['Halter', 'Cabo'], limits: ['Cotovelo ou punho'] };
    expect(preferences(gas.call('settings', { settings: all }).settings)).toEqual(all);
    expect(gas.call('settings', { settings: { limits: [], days: 5 } }).settings).toEqual({ goal: 'forca', days: '5', equipment: ['Halter', 'Cabo'], limits: [] });
    expect(gas.sheets['Configurações'].getLastRow()).toBe(5);
    for (const bad of [{ goal: 'x' }, { equipment: [] }, { limits: 'Joelho' }, { constructor: 'x' }, {}, undefined]) {
      expect(gas.call('settings', { settings: bad }).error).toBeTruthy();
    }
    expect(gas.call('settings', { settings: all }, 'errada').code).toBe('auth');
  });

  it('objetivos e listas do site e do Apps Script são os mesmos', () => {
    const gas = loadGas();
    for (const goal of Object.keys(GOALS)) expect(gas.call('settings', { settings: { goal } }).error).toBeUndefined();
    expect(gas.call('settings', { settings: { equipment: EQUIPMENT, limits: LIMITS } }).error).toBeUndefined();
  });
});
