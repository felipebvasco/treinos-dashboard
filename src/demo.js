// Treinos fictícios do modo demo, sempre relativos à data de hoje.
import { addDays, dayKey, weekStart } from './stats.js';

const PLAN = [
  { day: 0, title: 'Peito e tríceps', exercises: [['Supino Reto (Barra)', 'Peito', 60, 1.5], ['Supino Inclinado (Halter)', 'Peito', 20, 0.5], ['Crucifixo (Máquina)', 'Peito', 40, 0.8], ['Tríceps na Polia', 'Tríceps', 25, 0.5]] },
  { day: 1, title: 'Costas e bíceps', exercises: [['Puxada Alta (Cabo)', 'Costas', 50, 1], ['Remada Curvada (Barra)', 'Costas', 45, 1], ['Rosca Direta (Barra)', 'Bíceps', 25, 0.4], ['Crucifixo Invertido (Máquina)', 'Ombros', 30, 0.5]] },
  { day: 3, title: 'Pernas', exercises: [['Agachamento (Barra)', 'Quadríceps', 70, 2], ['Cadeira Flexora (Máquina)', 'Posterior de coxa', 40, 0.8], ['Panturrilha em Pé (Máquina)', 'Panturrilhas', 60, 1], ['Abdominal (Máquina)', 'Abdômen', 35, 0.5]] },
  { day: 5, title: 'Ombros e braços', exercises: [['Desenvolvimento (Halter)', 'Ombros', 18, 0.4], ['Elevação Lateral (Halter)', 'Ombros', 8, 0.2], ['Rosca Martelo (Halter)', 'Bíceps', 12, 0.3], ['Exercício sem grupo (exemplo)', '', 20, 0.3]] },
];
const WEEKS = 26;

export function demoData(now = new Date()) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sessions = [];
  const exercises = {};
  const first = addDays(weekStart(now), -7 * (WEEKS - 1));
  for (let w = 0; w < WEEKS; w++) {
    for (const workout of PLAN) {
      const skipped = random() < 0.13;
      const minute = Math.floor(random() * 50);
      const length = 50 + Math.floor(random() * 25);
      const date = addDays(first, w * 7 + workout.day);
      const list = workout.exercises.map(([name, group, base, gain]) => {
        exercises[name] = { group, equipment: name.match(/\((.+)\)$/)?.[1] ?? '' };
        const kg = Math.round((base + gain * w) * 2) / 2;
        return {
          name, superset: '', notes: '',
          sets: [0, 1, 2].map(index => ({
            index, type: index === 2 && random() < 0.2 ? 'failure' : 'normal',
            kg, reps: 12 - index - Math.floor(random() * 3), km: null, seconds: null, rpe: 8 + index / 2,
          })),
        };
      });
      const start = `${dayKey(date)} 07:${String(minute).padStart(2, '0')}`;
      const endMin = 7 * 60 + minute + length;
      const end = `${dayKey(date)} 0${Math.floor(endMin / 60)}:${String(endMin % 60).padStart(2, '0')}`;
      const finished = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, endMin);
      if (!skipped && finished <= now) sessions.push({ start, end, title: workout.title, description: '', exercises: list });
    }
  }
  return {
    sessions, exercises, imports: [], sheetUrl: null,
    workouts: null,
    groups: ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Antebraço', 'Trapézio', 'Abdômen', 'Lombar', 'Quadríceps',
      'Posterior de coxa', 'Glúteos', 'Adutores', 'Abdutores', 'Panturrilhas', 'Corpo inteiro', 'Cardio', 'Outros'],
  };
}
