import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/catalog.js';
import { joint, layers } from '../src/figure.js';
import { exerciseInfo, isKnown } from '../src/library.js';
import { MOVES, moveOf } from '../src/moves.js';

const names = MOVES.flatMap(m => m.names);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('desenhos da execução', () => {
  it('usa só nomes do banco, sem repetir', () => {
    expect(names.filter(n => !isKnown(n))).toEqual([]);
    expect(new Set(names).size).toBe(names.length);
  });

  it('cobre os exercícios que o site sugere', () => {
    // Este se faz com os braços para os lados e o tronco inclinado: de lado ou de frente não se entende
    expect(CATALOG.map(c => c.name).filter(n => !moveOf(n))).toEqual(['Crucifixo Invertido (Halter)']);
  });

  it('não inventa desenho para nome desconhecido', () => {
    expect(moveOf('Supino do Zé')).toBeNull();
    expect(moveOf('constructor')).toBeNull();
  });

  it.each(MOVES.flatMap(m => ['a', 'b'].filter(k => m[k]).map(k => [`${m.names[0]} (${k})`, m, m[k]])))('%s: caminhos válidos e músculo em destaque', (_, move, pose) => {
    for (const name of move.names) {
      const drawn = layers(move, pose, exerciseInfo(name).group);
      expect(drawn.every(([cls, d]) => cls && d.startsWith('M') && !/NaN|undefined|Infinity/.test(d))).toBe(true);
      expect(drawn.some(([cls]) => cls === 'move-main')).toBe(true);
    }
  });

  it.each(MOVES.filter(m => !m.front).map(m => [m.names[0], m]))('%s: mãos e pés ao alcance do corpo', (_, move) => {
    for (const pose of [move.a, move.b].filter(Boolean)) {
      const shoulder = [pose.hip[0] + Math.sin(pose.torso * Math.PI / 180) * 44, pose.hip[1] - Math.cos(pose.torso * Math.PI / 180) * 44];
      if (pose.foot) expect(dist(pose.hip, pose.foot)).toBeLessThan(78.6);
      if (pose.hand) expect(dist(shoulder, pose.hand)).toBeLessThan((pose.bones ?? [25, 25]).reduce((a, b) => a + b) + 0.8);
    }
  });

  it.each(MOVES.filter(m => m.front).map(m => [m.names[0], m]))('%s: braços de frente nunca passam do tamanho real', (_, move) => {
    for (const [elbow, hand] of [move.a.arm, move.b.arm, move.a.left, move.b.left].filter(Boolean)) {
      expect(dist([18, 0], elbow)).toBeLessThan(26);
      expect(dist(elbow, hand)).toBeLessThan(26);
    }
  });

  it('não troca início e fim', () => {
    const { a: benchUp, b: benchDown } = moveOf('Supino Reto (Barra)');
    expect(benchUp.hand[1]).toBeLessThan(benchDown.hand[1]);
    const { a: dumbbellDown, b: dumbbellUp } = moveOf('Supino Reto (Halter)');
    expect(dumbbellUp.hand[1]).toBeLessThan(dumbbellDown.hand[1]);
    const squat = moveOf('Agachamento (Barra)');
    expect(squat.b.hip[1]).toBeGreaterThan(squat.a.hip[1]);
    const pullUp = moveOf('Barra Fixa');
    expect(pullUp.b.hip[1]).toBeLessThan(pullUp.a.hip[1]);
    const raise = moveOf('Elevação Lateral (Halter)');
    expect(raise.b.arm[1][1]).toBeLessThan(raise.a.arm[1][1]);
  });

  it('calcula a junta sem mudar o tamanho dos ossos', () => {
    const k = joint([0, 0], [30, 40], 40, 38, 1);
    expect(dist([0, 0], k)).toBeCloseTo(40);
    expect(dist([30, 40], k)).toBeCloseTo(38);
  });

  it('tem passo a passo em todos', () => {
    expect(MOVES.every(m => m.steps.length >= 3 && m.steps.every(s => s.endsWith('.')))).toBe(true);
  });
});
