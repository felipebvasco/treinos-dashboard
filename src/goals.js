// Objetivos e preferências escolhidos em Configurações.

/**
 * reps: faixa de repetições por série. sets: séries por semana para os grupos grandes.
 * São pontos de partida usuais, não regras: a resposta ao treino varia de pessoa para pessoa.
 */
export const GOALS = {
  hipertrofia: { label: 'Hipertrofia', note: 'Ganhar massa muscular', reps: [6, 12], sets: [10, 20] },
  forca: { label: 'Força', note: 'Levantar mais carga', reps: [3, 6], sets: [8, 15] },
  emagrecimento: { label: 'Emagrecimento', note: 'Manter músculo enquanto perde gordura', reps: [8, 15], sets: [8, 15] },
  condicionamento: { label: 'Condicionamento', note: 'Resistência e disposição', reps: [12, 20], sets: [6, 12] },
};

export const EQUIPMENT = ['Barra', 'Halter', 'Máquina', 'Cabo', 'Peso corporal'];
export const LIMITS = ['Joelho', 'Lombar', 'Ombro', 'Cotovelo ou punho'];

export const DEFAULTS = { goal: 'hipertrofia', days: 4, equipment: EQUIPMENT, limits: [] };

/** Preferências completas e válidas a partir do que veio da planilha (que pode ser antiga ou editada à mão). */
export function preferences(raw = {}) {
  const list = (value, allowed, fallback) => (Array.isArray(value) ? value.filter(v => allowed.includes(v)) : fallback);
  const days = Number(raw?.days);
  const equipment = list(raw?.equipment, EQUIPMENT, DEFAULTS.equipment);
  return {
    goal: Object.hasOwn(GOALS, raw?.goal ?? '') ? raw.goal : DEFAULTS.goal,
    days: Number.isInteger(days) && days >= 1 && days <= 7 ? days : DEFAULTS.days,
    equipment: equipment.length ? equipment : DEFAULTS.equipment,
    limits: list(raw?.limits, LIMITS, DEFAULTS.limits),
  };
}

const SMALL = ['Bíceps', 'Tríceps', 'Panturrilhas', 'Abdômen', 'Glúteos'];
export const MAIN_GROUPS = ['Peito', 'Costas', 'Ombros', 'Quadríceps', 'Posterior de coxa', ...SMALL];

/** Faixa de séries semanais de um grupo: os pequenos também trabalham nos exercícios compostos, então a meta é 60%. */
export function setsTarget(group, goal) {
  const factor = SMALL.includes(group) ? 0.6 : 1;
  return GOALS[goal].sets.map(n => Math.round(n * factor));
}
