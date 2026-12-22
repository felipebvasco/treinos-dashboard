import { describe, expect, it } from 'vitest';
import { hevyCsv, loadGas } from './gas.js';

const day = (d, extra = {}) => ({ start_time: `${d} jan 2030, 07:00`, end_time: `${d} jan 2030, 08:00`, ...extra });

describe('leitura do CSV', () => {
  const { parseDate_, parseCsv_, parseHevy_ } = loadGas();

  it.each([
    ['15 dez 2030, 06:30', '2030-12-15 06:30'],
    ['5 fev 2030, 17:05', '2030-02-05 17:05'],
    ['15 de dezembro de 2030 06:30', '2030-12-15 06:30'],
    ['15 Dec 2030, 06:30', '2030-12-15 06:30'],
    ['Dec 15, 2030, 6:30 PM', '2030-12-15 18:30'],
    ['Dec 15, 2030, 12:05 AM', '2030-12-15 00:05'],
    ['2030-12-15T06:30:00', '2030-12-15 06:30'],
    ['31 fev 2030, 06:30', null],
    ['15/12/2030 06:30', null],
    ['', null],
  ])('data %s → %s', (raw, expected) => expect(parseDate_(raw)).toBe(expected));

  it('entende aspas, vírgulas e quebras de linha dentro de campos', () => {
    expect(parseCsv_('\uFEFFa,b\r\n"x, ""y""","l1\nl2"\r\n')).toEqual([['a', 'b'], ['x, "y"', 'l1\nl2']]);
    expect(() => parseCsv_('a,b\n"x')).toThrow(/cortado/);
  });

  it('agrupa em treinos, exercícios e séries', () => {
    const [s] = parseHevy_(hevyCsv([
      { set_index: 0, rpe: 9.5 }, { set_index: 1, set_type: 'failure' },
      { exercise_title: 'Prancha', weight_kg: null, reps: null, duration_seconds: 60 },
      { set_index: 0 }, // mesmo exercício de novo, mais tarde no treino
    ]));
    expect(s.start).toBe('2030-01-01 07:00');
    expect(s.exercises.map(x => [x.name, x.sets.length])).toEqual([['Agachamento (Barra)', 2], ['Prancha', 1], ['Agachamento (Barra)', 1]]);
    expect(s.exercises[0].sets[0]).toEqual({ index: 0, type: 'normal', kg: 50, reps: 10, km: null, seconds: null, rpe: 9.5 });
    expect(s.exercises[1].sets[0]).toMatchObject({ kg: null, reps: null, seconds: 60 });
  });

  it('separa o mesmo exercício feito duas vezes seguidas', () => {
    const [s] = parseHevy_(hevyCsv([{ set_index: 0 }, { set_index: 1 }, { set_index: 0 }]));
    expect(s.exercises.map(x => x.sets.length)).toEqual([2, 1]);
  });

  it('ignora um treino repetido dentro do mesmo arquivo', () => {
    const list = parseHevy_(hevyCsv([day(1), day(2), day(1)]));
    expect(list).toHaveLength(2);
    expect(list[0].exercises).toHaveLength(1);
  });

  it('converte libras e milhas', () => {
    const csv = hevyCsv([{ weight_lbs: 100, distance_miles: 1 }],
      ['title', 'start_time', 'exercise_title', 'set_index', 'reps', 'weight_lbs', 'distance_miles']);
    expect(parseHevy_(csv)[0].exercises[0].sets[0]).toMatchObject({ kg: 45.359, km: 1.609 });
  });

  it('recusa arquivos errados com mensagens claras', () => {
    expect(() => parseHevy_('nome,idade\nx,1')).toThrow(/não parece ser o CSV/);
    expect(() => parseHevy_('')).toThrow(/vazio/);
    expect(() => parseHevy_(hevyCsv([{ start_time: '01/02/2030' }]))).toThrow(/registro 2/);
  });
});

describe('importação e merge', () => {
  it('importa, guarda o original e devolve o histórico', () => {
    const gas = loadGas();
    const csv = hevyCsv([day(1), day(3, { exercise_title: 'Exercício Novo (Halter)' })]);
    const out = gas.call('import', { csv, fileName: 'workout_data.csv' });
    expect(out.error).toBeUndefined();
    expect(out.result).toEqual({ added: 2, updated: 0, same: 0, replaced: 0 });
    expect(out.sessions.map(s => s.start)).toEqual(['2030-01-01 07:00', '2030-01-03 07:00']);
    expect(gas.files[0].data).toBe(csv);
    expect(gas.files[0].name).toMatch(/workout_data\.csv$/);
    expect(out.exercises['Agachamento (Barra)'].group).toBe('Quadríceps');
    expect(out.exercises['Exercício Novo (Halter)']).toEqual({ group: '', equipment: 'Halter', type: '' });
    expect(out.imports[0]).toMatchObject({ file: 'workout_data.csv', added: 2 });
  });

  it('reimportar o mesmo arquivo não duplica nem regrava', () => {
    const gas = loadGas();
    const csv = hevyCsv([day(1, { exercise_notes: "=1+1 'aspas'\\n+2", description: '-leve' }), day(2, { weight_kg: 63.5, rpe: 8.5 })]);
    const first = gas.call('import', { csv });
    const writes = gas.sheets['Séries'].writes;
    const second = gas.call('import', { csv });
    expect(second.result).toEqual({ added: 0, updated: 0, same: 2, replaced: 0 });
    expect(second.sessions).toEqual(first.sessions);
    expect(gas.sheets['Séries'].writes).toBe(writes);
    expect(second.sessions[0].exercises[0].notes).toBe("=1+1 'aspas'\n+2");
  });

  it('mantém o que só está no histórico, acrescenta o novo e troca o alterado por inteiro', () => {
    const gas = loadGas();
    gas.call('import', { csv: hevyCsv([day(1), day(2, { set_index: 0 }), day(2, { set_index: 1 })]) });
    const csv = hevyCsv([day(2, { weight_kg: 60 }), day(5)]);
    const preview = gas.call('preview', { csv });
    expect(preview.added.map(s => s.start)).toEqual(['2030-01-05 07:00']);
    expect(preview.updated).toMatchObject([{ start: '2030-01-02 07:00', sets: 1, setsBefore: 2 }]);
    expect(preview.onlyInHistory).toBe(1);
    const out = gas.call('import', { csv });
    expect(out.sessions.map(s => s.start.slice(8, 10))).toEqual(['01', '02', '05']);
    expect(out.sessions[1].exercises[0].sets).toMatchObject([{ kg: 60 }]);
  });

  it('limpa as linhas que sobram quando o histórico encolhe', () => {
    const gas = loadGas();
    gas.call('import', { csv: hevyCsv([0, 1, 2, 3].map(i => day(1, { set_index: i }))) });
    const out = gas.call('import', { csv: hevyCsv([day(1)]) });
    expect(out.sessions[0].exercises[0].sets).toHaveLength(1);
    expect(gas.sheets['Séries'].getLastRow()).toBe(2);
  });

  it('cresce a planilha quando faltam linhas', () => {
    const gas = loadGas();
    const rows = Array.from({ length: 200 }, (_, i) => day(1 + (i % 28), { set_index: 0, exercise_title: 'E' + i }));
    expect(gas.call('import', { csv: hevyCsv(rows) }).error).toBeUndefined();
  });

  it('dois treinos no mesmo dia não se perdem', () => {
    const gas = loadGas();
    const out = gas.call('import', { csv: hevyCsv([{}, { start_time: '1 jan 2030, 18:00', title: 'Treino B' }]) });
    expect(out.sessions).toHaveLength(2);
  });

  it('avisa sobre horário alterado e só substitui se for pedido', () => {
    const moved = hevyCsv([{ start_time: '1 jan 2030, 07:15' }]);
    const gas = loadGas();
    gas.call('import', { csv: hevyCsv([{}]) });
    expect(gas.call('preview', { csv: moved }).suspects).toMatchObject([{ old: { start: '2030-01-01 07:00' }, new: { start: '2030-01-01 07:15' } }]);
    expect(gas.call('import', { csv: moved }).sessions).toHaveLength(2);

    const other = loadGas();
    other.call('import', { csv: hevyCsv([{}, day(9)]) });
    const out = other.call('import', { csv: moved, replace: ['2030-01-01 07:00', '2030-01-09 07:00'] });
    expect(out.sessions.map(s => s.start)).toEqual(['2030-01-01 07:15', '2030-01-09 07:00']); // dia 9 não era suspeito
  });

  it('prévia não grava treinos nem cria backup', () => {
    const gas = loadGas();
    gas.call('preview', { csv: hevyCsv([{}]) });
    expect(gas.files).toHaveLength(0);
    expect(gas.sheets['Séries'].getLastRow()).toBe(1);
  });

  it('se o backup no Drive falhar, a planilha não muda', () => {
    const gas = loadGas({ driveFails: true });
    expect(gas.call('import', { csv: hevyCsv([{}]) }).error).toMatch(/Drive/);
    expect(gas.sheets['Séries'].getLastRow()).toBe(1);
  });

  it('recusa cabeçalho alterado', () => {
    const gas = loadGas();
    gas.call('import', { csv: hevyCsv([{}]) });
    gas.sheets['Séries'].cells[0][0] = 'Data';
    expect(gas.call('data').error).toMatch(/cabeçalho/);
  });
});

describe('casos apontados na revisão neutra', () => {
  it.each([{ weight_kg: '1.234,5' }, { reps: 'dez' }, { rpe: 'alto' }])('número ilegível cancela tudo: %o', bad => {
    const gas = loadGas();
    const first = gas.call('import', { csv: hevyCsv([{}]) });
    expect(gas.call('import', { csv: hevyCsv([bad]) }).error).toMatch(/Número não reconhecido no registro 2/);
    expect(gas.call('data').sessions).toEqual(first.sessions);
  });

  it('aguenta a aba Séries reordenada', () => {
    const gas = loadGas();
    const csv = hevyCsv([0, 1, 2].flatMap(i => [{ set_index: i, weight_kg: 60 - i }]).concat([0, 1].map(i => ({ exercise_title: 'Prancha', set_index: i, weight_kg: 70 + i }))));
    const before = gas.call('import', { csv }).sessions;
    const cells = gas.sheets['Séries'].cells;
    cells.splice(1, cells.length, ...cells.slice(1).sort((a, b) => a[10] - b[10]));
    expect(gas.call('data').sessions).toEqual(before);
    expect(gas.call('preview', { csv }).same).toBe(1);
  });

  it('apóstrofos e nomes especiais não geram falsa atualização', () => {
    const gas = loadGas();
    const csv = hevyCsv([{ exercise_title: 'constructor', exercise_notes: "\\n' nota" }]);
    expect(Object.keys(gas.call('import', { csv }).exercises)).toEqual(['constructor']);
    expect(gas.call('import', { csv }).result.same).toBe(1);
  });
});

describe('segurança e classificação', () => {
  it('nada é devolvido sem a senha', () => {
    const gas = loadGas();
    for (const action of ['data', 'preview', 'import', 'classify']) {
      expect(gas.call(action, {}, 'errada')).toEqual({ error: 'Senha incorreta.', code: 'auth' });
    }
    expect(JSON.parse(gas.doGet().text)).toEqual({ ok: true, app: 'treinos-dashboard' });
  });

  it('exige senha configurada e longa', () => {
    expect(loadGas({ password: '' }).call('data').error).toMatch(/não configurada/);
    expect(loadGas({ password: 'curta' }).call('data').error).toMatch(/10 caracteres/);
  });

  it('classifica e lembra o grupo muscular', () => {
    const gas = loadGas();
    const csv = hevyCsv([{ exercise_title: 'Misterioso' }]);
    expect(gas.call('preview', { csv }).unknownExercises).toEqual(['Misterioso']);
    gas.call('import', { csv });
    expect(gas.call('classify', { items: [{ name: 'Misterioso', group: 'Inventado' }] }).error).toMatch(/inválido/);
    gas.call('classify', { items: [{ name: 'Misterioso', group: 'Costas' }] });
    expect(gas.call('preview', { csv }).unknownExercises).toEqual([]);
    expect(gas.call('import', { csv }).exercises.Misterioso.group).toBe('Costas');
  });
});
