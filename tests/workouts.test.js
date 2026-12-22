import { describe, expect, it } from 'vitest';
import { CATALOG, patternOf } from '../src/catalog.js';
import { demoData } from '../src/demo.js';
import { EQUIPMENT_ALL, exerciseInfo, LIBRARY, matches, similarNames, TYPES } from '../src/library.js';
import { enrich } from '../src/stats.js';
import { fromHistory, helpers, lastDone, musclesOf, payload, workoutsOf } from '../src/workouts.js';
import { hevyCsv, loadGas } from './gas.js';

const set = (kg, reps, extra = {}) => ({ index: 0, type: 'normal', kg, reps, km: null, seconds: null, rpe: null, ...extra });
const session = (start, title, exercises) => enrich({ start, end: null, title, description: '',
  exercises: Object.entries(exercises).map(([name, sets]) => ({ name, superset: '', notes: '', sets })) });
const names = LIBRARY.map(x => x.name);

describe('banco de exercícios', () => {
  const gas = loadGas();
  const groups = gas.call('data').groups;

  it('não tem nomes repetidos nem valores fora das listas', () => {
    expect(new Set(names).size).toBe(names.length);
    for (const x of LIBRARY) {
      expect(groups, x.name).toContain(x.group);
      expect(EQUIPMENT_ALL, x.name).toContain(x.equipment);
      expect(Object.keys(TYPES), x.name).toContain(x.type);
      expect(names.filter(n => n !== x.name && similarNames(x.name, [n]).same), x.name).toEqual([]);
    }
  });

  it('combina com os exercícios que o site já sugeria', () => {
    for (const c of CATALOG) expect(exerciseInfo(c.name), c.name).toMatchObject({ group: c.group, equipment: c.equipment });
  });

  it('o servidor aceita todos', () => {
    const own = loadGas();
    for (let i = 0; i < LIBRARY.length; i += 40) {
      const exercises = LIBRARY.slice(i, i + 40).map(x => ({ name: x.name, sets: 3, reps: '', rest: 0, notes: '' }));
      expect(own.call('saveWorkout', { workout: payload({ id: `t${i}`, name: `T${i}`, exercises }, {}) }).error).toBeUndefined();
    }
    expect(Object.keys(own.call('data').exercises)).toHaveLength(LIBRARY.length);
  });

  it('busca em português e em inglês, sem acento e em qualquer ordem', () => {
    const find = q => LIBRARY.filter(x => matches(x, q)).map(x => x.name);
    expect(find('triceps corda')).toContain('Tríceps na Polia com Corda');
    expect(find('press bench barbell')).toContain('Supino Reto (Barra)');
    expect(find('gluteos cabo')).toContain('Coice na Polia');
    expect(find('em pé')).toContain('Panturrilha em Pé (Máquina)');
    expect(find('em pé')).not.toContain('Crossover na Polia');
    expect(find('pull up')).toContain('Barra Fixa');
    expect(find('push-up')).toContain('Flexão');
    expect(find('ito')).toEqual([]);
    expect(find('zzz')).toEqual([]);
    expect(find('')).toHaveLength(LIBRARY.length);
  });

  it('reconhece nomes iguais e parecidos', () => {
    expect(similarNames('supino reto  barra', names).same).toBe('Supino Reto (Barra)');
    expect(similarNames('Supino Reto', names)).toMatchObject({ same: null });
    expect(similarNames('Supino Reto', names).close).toContain('Supino Reto (Barra)');
    expect(similarNames('Voador Maluco', names)).toEqual({ same: null, close: [] });
    expect(similarNames('', names)).toEqual({ same: null, close: [] });
  });

  it('o que está na planilha vale mais que o banco', () => {
    expect(exerciseInfo('Prancha', { Prancha: { group: 'Lombar', equipment: '', type: '' } })).toEqual({ name: 'Prancha', group: 'Lombar', equipment: 'Peso corporal', type: 'tempo' });
    expect(exerciseInfo('constructor', {})).toEqual({ name: 'constructor', group: '', equipment: '', type: 'carga' });
  });

  it('entende o equipamento escrito em inglês pelo Hevy', () => {
    const own = equipment => ({ group: '', equipment, type: '' });
    expect(exerciseInfo('Skullcrusher (Cable)', { 'Skullcrusher (Cable)': own('Cable') }).equipment).toBe('Cabo');
    expect(exerciseInfo('X (Machine)', { 'X (Machine)': own('Machine') }).equipment).toBe('Máquina');
    expect(exerciseInfo('X (Trenó)', { 'X (Trenó)': own('Trenó') }).equipment).toBe('Trenó');
  });

  it('músculos que ajudam seguem o movimento certo', () => {
    expect(helpers('Supino Reto (Barra)', 'Peito')).toEqual(['Tríceps', 'Ombros']);
    expect(helpers('Flexão de Parada de Mão', 'Ombros')).toEqual([]);
    expect(patternOf('Panturrilha no Leg Press (Máquina)').group).toBe('Panturrilhas');
    expect(patternOf('Tríceps Coice (Halter)')).toBeNull();
  });
});

describe('treinos a partir do histórico', () => {
  it('usa a vez mais recente de cada nome, sem aquecimento', () => {
    const [push, ...rest] = fromHistory([
      session('2030-01-01 07:00', 'Push', { Velho: [set(10, 10)] }),
      session('2030-01-08 07:00', 'push ', { 'Supino Reto (Barra)': [set(20, 15, { type: 'warmup' }), set(60, 12), set(60, 8)], Prancha: [set(null, null, { seconds: 45 })], Esteira: [set(null, null, { seconds: 1200 })] }),
    ]);
    expect(rest).toEqual([]);
    expect(push).toMatchObject({ id: 'historico-push', name: 'push' });
    expect(push.exercises.map(x => [x.name, x.sets, x.reps])).toEqual([['Supino Reto (Barra)', 2, '8-12'], ['Prancha', 1, '45 s'], ['Esteira', 1, '20 min']]);
  });

  it('junta o exercício repetido, ignora treinos antigos e não repete códigos', () => {
    const list = fromHistory([
      session('2029-01-01 07:00', 'Antigo', { A: [set(1, 1)] }),
      session('2030-01-01 07:00', 'Dia!', { A: [set(10, 10)], B: [set(10, 5, { type: 'warmup' })] }),
      session('2030-01-02 07:00', 'Dia?', { A: [set(10, 10)] }),
      session('2030-01-03 07:00', '', { A: [set(10, 10)] }),
    ]);
    expect(list.map(w => w.id)).toEqual(['historico-dia', 'historico-dia-2']);
    expect(list[0].exercises.map(x => x.name)).toEqual(['A']);
    expect(fromHistory([])).toEqual([]);
  });

  it('o que foi gravado vale, mesmo vazio', () => {
    const { sessions, ...rest } = demoData(new Date(2030, 0, 15, 12));
    const data = { ...rest, sessions: sessions.map(enrich) };
    expect(workoutsOf(data)).toHaveLength(4);
    expect(workoutsOf({ ...data, workouts: [] })).toEqual([]);
    const push = workoutsOf(data).find(w => w.name === 'Peito e tríceps');
    expect(musclesOf(push, data.exercises)).toEqual({ main: ['Peito', 'Tríceps'], also: ['Ombros'] });
    expect(lastDone(push, data.sessions).title).toBe('Peito e tríceps');
  });
});

describe('treinos e exercícios na planilha', () => {
  const item = (name, extra = {}) => ({ name, group: 'Peito', equipment: 'Barra', type: 'carga', sets: 3, reps: '8-12', rest: 90, notes: '', ...extra });
  const push = { id: 'p', name: 'Push', exercises: [item('Supino Reto (Barra)'), item('Crossover na Polia', { reps: '=1+1', notes: '+ devagar' })] };

  it('grava, atualiza e apaga', () => {
    const gas = loadGas();
    expect(gas.call('data').workouts).toBeNull();
    const saved = gas.call('saveWorkout', { workout: push });
    expect(saved.workouts).toEqual([{ id: 'p', name: 'Push', exercises: push.exercises.map(({ name, sets, reps, rest, notes }) => ({ name, sets, reps, rest, notes })) }]);
    expect(saved.exercises['Supino Reto (Barra)']).toEqual({ group: 'Peito', equipment: 'Barra', type: 'carga' });
    gas.call('saveWorkout', { workout: { id: 'q', name: 'Pull', exercises: [item('Barra Fixa')] } });
    const edited = gas.call('saveWorkout', { workout: { ...push, name: 'Push A', exercises: [item('Flexão')] } });
    expect(edited.workouts.map(w => [w.name, w.exercises.length])).toEqual([['Push A', 1], ['Pull', 1]]);
    gas.call('deleteWorkout', { id: 'p' });
    expect(gas.call('deleteWorkout', { id: 'q' }).workouts).toEqual([]);
    expect(gas.call('data').workouts).toEqual([]);
  });

  it('a primeira gravação leva junto os treinos do histórico', () => {
    const gas = loadGas();
    const seed = [push, { id: 'h', name: 'Pull', exercises: [item('Barra Fixa')] }];
    expect(gas.call('saveWorkout', { workout: { ...push, name: 'Outro' }, seed }).workouts.map(w => w.name)).toEqual(['Outro', 'Pull']);
    expect(gas.call('deleteWorkout', { id: 'h', seed }).workouts.map(w => w.name)).toEqual(['Outro']);
    const other = loadGas();
    expect(other.call('deleteWorkout', { id: 'p', seed }).workouts.map(w => w.name)).toEqual(['Pull']);
  });

  it('recusa treinos inválidos sem mexer na planilha', () => {
    const gas = loadGas();
    const bad = changes => gas.call('saveWorkout', { workout: { ...push, ...changes } }).error;
    expect(bad({ name: ' ' })).toMatch(/nome do treino/);
    expect(bad({ id: '' })).toMatch(/código/);
    expect(bad({ exercises: [] })).toMatch(/pelo menos um/);
    expect(bad({ exercises: [item('A', { sets: 0 })] })).toMatch(/Séries/);
    expect(bad({ exercises: [item('A', { sets: 2.5 })] })).toMatch(/Séries/);
    expect(bad({ exercises: [item('')] })).toMatch(/sem nome/);
    expect(gas.call('data').workouts).toBeNull();
  });

  it('um grupo mudado à mão ou um nome diferente do Hevy não impede de salvar nem duplica o exercício', () => {
    const gas = loadGas();
    const long = 'Remada '.repeat(20).trim();
    gas.call('import', { fileName: 'a.csv', csv: hevyCsv([{ exercise_title: 'Meu  Supino' }, { exercise_title: long }]) });
    gas.sheets['Exercícios'].cells[1][1] = 'Pernas';
    const saved = gas.call('saveWorkout', { workout: push, seed: [{ id: 'h', name: 'H', exercises: [item('Meu  Supino', { group: 'Pernas' }), item(long)] }] });
    expect(saved.workouts.map(w => w.name)).toEqual(['H', 'Push']);
    expect(saved.workouts[0].exercises[0].name).toBe('Meu  Supino');
    expect(Object.keys(saved.exercises)).toEqual(['Meu  Supino', long, 'Supino Reto (Barra)', 'Crossover na Polia']);
    const fixed = gas.call('saveExercise', { exercise: { name: 'Meu  Supino', group: 'Peito', equipment: '', type: 'carga' } });
    expect(fixed.exercises['Meu  Supino'].group).toBe('Peito');
    expect(gas.call('saveExercise', { exercise: { name: long + ' x', group: 'Peito', equipment: 'Barra', type: 'carga' }, isNew: true }).error).toMatch(/100/);
  });

  it('cria, corrige e apaga exercícios', () => {
    const gas = loadGas();
    gas.call('import', { fileName: 'a.csv', csv: hevyCsv([{}]) });
    const voador = { name: 'Voador', group: 'Peito', equipment: 'Máquina', type: 'carga' };
    expect(gas.call('saveExercise', { exercise: voador, isNew: true }).exercises.Voador).toEqual({ group: 'Peito', equipment: 'Máquina', type: 'carga' });
    expect(gas.call('saveExercise', { exercise: { ...voador, name: ' VOADÔR ' }, isNew: true }).error).toMatch(/já existe: Voador/);
    expect(gas.call('saveExercise', { exercise: { ...voador, equipment: 'Trator' } }).error).toMatch(/Equipamento/);
    expect(gas.call('saveExercise', { exercise: { ...voador, type: 'corpo' } }).exercises.Voador.type).toBe('corpo');
    expect(gas.call('saveExercise', { exercise: { ...voador, name: 'Nada' } }).error).toMatch(/não encontrado/);
    expect(gas.call('deleteExercise', { name: 'Agachamento (Barra)' }).error).toMatch(/histórico/);
    gas.call('saveWorkout', { workout: { id: 'p', name: 'Push', exercises: [item('Voador')] } });
    expect(gas.call('deleteExercise', { name: 'Voador' }).error).toMatch(/Push/);
    gas.call('deleteWorkout', { id: 'p' });
    expect(gas.call('deleteExercise', { name: 'Voador' }).exercises).not.toHaveProperty('Voador');
  });

  it('acrescenta a coluna Tipo a uma planilha antiga e recusa uma coluna ocupada', () => {
    const old = [['Exercício', 'Grupo muscular', 'Equipamento'], ['Prancha', 'Abdômen', '']];
    const open = cells => { const gas = loadGas(); gas.call('data'); gas.sheets['Exercícios'].cells = structuredClone(cells); return gas; };
    const gas = open(old);
    expect(gas.call('data').exercises).toEqual({ Prancha: { group: 'Abdômen', equipment: '', type: '' } });
    expect(gas.sheets['Exercícios'].cells[0]).toEqual(['Exercício', 'Grupo muscular', 'Equipamento', 'Tipo']);
    expect(open([old[0], [...old[1], 'minha nota']]).call('data').error).toMatch(/cabeçalho/);
  });

  it('exige a senha e guarda os treinos no backup', () => {
    const gas = loadGas();
    for (const action of ['saveWorkout', 'deleteWorkout', 'saveExercise', 'deleteExercise']) expect(gas.call(action, {}, 'errada-errada').code).toBe('auth');
  });
});
