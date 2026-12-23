// Desenho do corpo com o músculo trabalhado em destaque. Só metade é desenhada; a outra é o espelho.
import { patternOf } from './catalog.js';
import { moveArt } from './moves.js';
import { helpers } from './workouts.js';

const FRONT = {
  Trapézio: ['M3 24 5 30 17 34 6 35 2 33Z'],
  Ombros: ['M18 34C25 34 30 39 31 48 30 52 27 54 25 53 24 46 22 41 16 37Z'],
  Peito: ['M1 37C7 35 14 36 18 39 22 43 23 48 21 53 15 58 6 58 1 54Z'],
  Bíceps: ['M25 55C28 55 31 53 32 51 34 58 34 66 32 72 29 73 27 72 26 70 24 65 24 60 25 55Z'],
  Antebraço: ['M26 74C28 75 31 75 33 74 36 81 37 90 36 98L32 98C29 91 26 83 26 74Z'],
  Abdômen: ['M1 58 10 59 10 67 1 67Z', 'M1 69 10.5 69 10.500 77 1 77Z', 'M1 79 10 79 9.500 87 1 87Z', 'M1 89 9 89C8 96 5 101 1 103Z', 'M13 59 20 56C19 66 18 75 19 87 17 91 14 93 12 94 13 82 13 70 13 59Z'],
  Abdutores: ['M21 89C25 94 27 101 26 112L23 110C23 102 22 96 19 93Z'],
  Quadríceps: ['M10 103C14 101 18 98 20 95 23 104 23 116 22 126 20 134 17 138 15 138 11 128 9 114 10 103Z', 'M7 112C9 122 11 131 14 140 12 146 8 146 6 143 5 133 5 122 7 112Z', 'M23 122C23 131 22 139 20 145 18 146 17 143 17 140 20 135 22 129 23 122Z'],
  Adutores: ['M1 106C4 105 7 104 8 104 8 109 6 114 5 121 4 126 4 130 4 134 2 126 1 116 1 106Z'],
  Panturrilhas: ['M7 155C9 160 9 170 9 180 7 174 5 164 7 155Z', 'M20 154C23 162 22 173 18 183 18 173 18 163 20 154Z'],
};
const BACK = {
  Trapézio: ['M1 22 4 27C7 32 13 34 18 35 12 42 6 52 1 63Z'],
  Ombros: ['M18 35C25 34 30 39 31 48 30 52 27 54 25 53 24 47 21 43 15 40Z'],
  Costas: ['M13 42C18 43 22 48 23 54 22 63 19 71 16 78 12 82 7 83 5 80 4 74 3 68 3 63 7 56 10 48 13 42Z'],
  Lombar: ['M1 66C3 74 4 82 9 86 8 91 5 94 1 96Z'],
  Tríceps: ['M25 55C28 55 31 53 32 51 35 58 35 66 32 72 29 73 27 72 26 70 24 65 24 60 25 55Z'],
  Antebraço: ['M26 74C28 75 31 75 33 74 36 81 37 90 36 98L32 98C29 91 26 83 26 74Z'],
  Abdutores: ['M19 88C24 92 26 98 26 106L22 99C21 95 19 92 17 91Z'],
  Glúteos: ['M1 99C6 93 13 91 18 93 23 98 24 107 22 114 16 120 6 120 1 115Z'],
  Adutores: ['M1 119C3 120 4 121 5 122 5 128 5 133 4 138 2 132 1 126 1 119Z'],
  'Posterior de coxa': ['M6 122C9 123 12 123 14 122 14 133 13 143 11 151 8 150 7 146 6 142 6 135 5 128 6 122Z', 'M16 122C19 121 21 119 23 117 24 129 22 141 19 151 16 151 14 149 14 146 16 138 16 130 16 122Z'],
  Panturrilhas: ['M7 156C9 153 12 153 13.500 155 13.500 164 13.500 172 12 179 9 178 6 170 7 156Z', 'M15 155C17 153 20 153 21 156 23 164 21 173 17 179 15 178 15 164 15 155Z'],
};
const OUTLINE = 'M0 3C6 3 9 8 9 14 9 19 7 23 5 25 5 29 8 32 17 33 27 33 32 39 33 49 36 58 36 68 35 73 38 81 39 91 38 99 40 104 39 111 36 113 32 113 31 107 31 101 28 92 25 83 24 74 23 69 22 64 22 60 21 70 20 78 21 86 26 93 28 102 27 114 27 127 25 139 23 149 25 159 24 171 20 183 19 188 20 193 23 197 23 200 12 200 10 198 10 193 11 187 10 180 6 170 4 160 6 149 4 137 1 122 0 109Z';

// Centro vertical do recorte de cada grupo, na vista em que ele aparece melhor
const SHOW = {
  Peito: [FRONT, 48], Costas: [BACK, 58], Ombros: [FRONT, 46], Bíceps: [FRONT, 56], Tríceps: [BACK, 56], Antebraço: [FRONT, 80],
  Trapézio: [BACK, 42], Abdômen: [FRONT, 78], Lombar: [BACK, 78], Quadríceps: [FRONT, 122], 'Posterior de coxa': [BACK, 132],
  Glúteos: [BACK, 106], Adutores: [FRONT, 118], Abdutores: [BACK, 102], Panturrilhas: [BACK, 164],
};
const ALL = new Set(Object.keys(SHOW));

function node(tag, attrs, children = []) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
}

function figure(view, main, extra, x = 0) {
  const half = () => [node('path', { d: OUTLINE, class: 'body-skin' }),
    ...Object.entries(view).flatMap(([group, paths]) => paths.map(d =>
      node('path', { d, class: main.has(group) ? 'body-main' : extra.has(group) ? 'body-extra' : 'body-muscle' })))];
  return node('g', { transform: `translate(${x} 0)` }, [node('g', {}, half()), node('g', { transform: 'scale(-1 1)' }, half())]);
}

/** Recorte no músculo principal. `back`: força a vista de costas (ombro posterior). O texto ao lado já diz o grupo. */
function muscleArt(group, { also = [], back = false } = {}) {
  const main = new Set(group === 'Corpo inteiro' ? ALL : [group]);
  const [view, center] = SHOW[group] ?? [FRONT, 100];
  const box = SHOW[group] ? `-45 ${center - 30} 90 60` : group === 'Corpo inteiro' ? '-60 18 120 80' : '-45 18 90 60';
  if (group === 'Cardio') {
    return node('svg', { viewBox: '-45 -30 90 60', class: 'body-art', 'aria-hidden': 'true' }, [
      node('path', { d: 'M0 20C-32 0-22-20-10-20-4-20 0-15 0-12 0-15 4-20 10-20 22-20 32 0 0 20Z', class: 'body-main' }),
      node('path', { d: 'M-34 0H-9L-4-9 3 9 8 0H34', class: 'body-pulse' })]);
  }
  return node('svg', { viewBox: box, class: 'body-art', 'aria-hidden': 'true' }, [figure(back && BACK[group] ? BACK : view, main, new Set(also))]);
}

/** Desenho de um exercício: a posição final do movimento ou, se ainda não houver, os músculos. */
export const exerciseArt = (name, group) => moveArt(name, group) ??
  muscleArt(group, { also: helpers(name, group), back: patternOf(name)?.id === 'posterior-ombro' || /posterior/i.test(name) });

/** Frente e costas lado a lado, com todos os grupos de um treino. */
export function bodyMap(groups, also = []) {
  const main = new Set(groups.includes('Corpo inteiro') ? ALL : groups);
  return node('svg', { viewBox: '-42 0 168 203', class: 'body-map', 'aria-hidden': 'true' },
    [figure(FRONT, main, new Set(also)), figure(BACK, main, new Set(also), 84)]);
}
