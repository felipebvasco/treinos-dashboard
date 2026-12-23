// Boneco articulado das execuções. Cada pose diz onde ficam quadril, mãos e pés, ou os ângulos dos membros;
// joelhos e cotovelos são calculados, para braços e pernas terem sempre o mesmo tamanho.
// Ângulos em graus: 0 aponta para baixo, 90 para a direita, 180 para cima. O tronco é o contrário: 0 é em pé.

const [SHIN, THIGH, TORSO, ARM] = [38, 40, 44, 25];
const f = v => v.toFixed(1);
const go = ([x, y], deg, l) => [x + Math.sin((deg * Math.PI) / 180) * l, y + Math.cos((deg * Math.PI) / 180) * l];
const along = ([x, y], [u, v], t) => [x + (u - x) * t, y + (v - y) * t];
const shift = ([x, y], dx, dy) => [x + dx, y + dy];

/** Junta entre `a` e `b`, para dois ossos de tamanho l1 e l2. `side` escolhe para que lado dobra. */
export function joint(a, b, l1, l2, side) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const y = Math.sqrt(Math.max(0, l1 * l1 - x * x)) * side;
  return [a[0] + (dx * x - dy * y) / d, a[1] + (dy * x + dx * y) / d];
}

const circle = ([x, y], r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const path = points => `M${points.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;

/** Forma alongada de pontas redondas: raio r1 em `a` e r2 em `b`. `off` desloca para o lado. */
function limb(a, b, r1, r2, off = 0) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [u, v] = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
  const p = ([x, y], r) => `${f(x + u * (off + r))} ${f(y + v * (off + r))}`;
  return `M${p(a, r1)}A${r1} ${r1} 0 0 1 ${p(a, -r1)}L${p(b, -r2)}A${r2} ${r2} 0 0 1 ${p(b, r2)}Z`;
}
/** Músculo: um trecho do osso, para a frente (off negativo) ou para trás (positivo). */
const belly = (a, b, from, to, off, r1, r2) => limb(along(a, b, from), along(a, b, to), r1, r2, off);

// Equipamentos: cada um devolve camadas [classe, caminho]
export const plate = (at, r = 15) => [['gear', circle(at, r)], ['gear-in', circle(at, r * 0.7)]];
export const hub = at => [['gear-dot', circle(at, 2.6)]];
export const bar = (...points) => [['gear-line', path(points)]];
export const cable = (a, b) => [['gear-cable', path([a, b])]];
export const pad = (a, b, r = 3) => [['gear', limb(a, b, r, r)]];
export const roller = (at, r = 5.5) => [['gear', circle(at, r)]];
/** Halter visto de ponta. */
export const bellEnd = at => [['gear', circle(at, 6.5)], ['gear-dot', circle(at, 2.4)]];
/** Halter visto de lado, na direção do ângulo. */
export const bell = (at, deg) => [-1, 1].flatMap(s => pad(go(at, deg, s * 8), go(at, deg, s * 11), 5.5)).concat(pad(go(at, deg, -8), go(at, deg, 8), 1.8));
/** Assento com pé, na altura do quadril, e encosto atrás do tronco. */
export const seat = j => [...pad([j.hip[0] - 16, j.hip[1] + 13], [j.hip[0] + 20, j.hip[1] + 13]), ...bar([j.hip[0], j.hip[1] + 16], [j.hip[0], 157])];
export const backrest = j => pad(j.behind(0, 13.5), j.behind(TORSO + 12, 13.5));

function leg(hip, p) {
  if (p.leg) {
    const knee = go(hip, p.leg[0], THIGH);
    const foot = go(knee, p.leg[1], SHIN);
    return { knee, foot, toe: go(foot, p.toe ?? p.leg[1] + 77, 13) };
  }
  return { knee: joint(hip, p.foot, THIGH, SHIN, -1), foot: p.foot, toe: go(p.foot, p.toe ?? 77, 13) };
}
function arm(shoulder, p) {
  const [l1, l2] = p.bones ?? [ARM, ARM];
  if (p.arm) {
    const elbow = go(shoulder, p.arm[0], l1);
    return { elbow, hand: go(elbow, p.arm[1], l2) };
  }
  const hand = p.hold ? shift(shoulder, ...p.hold) : p.hand;
  return { elbow: joint(shoulder, hand, l1, l2, p.elbow ?? 1), hand };
}
const legPaths = ({ knee, foot, toe }, hip) => [limb(hip, knee, 8.5, 6), limb(knee, foot, 6, 3.6), limb(foot, toe, 3.6, 2.6)];

/** De lado, virado para a direita. */
function side(p) {
  const up = [Math.sin((p.torso * Math.PI) / 180), -Math.cos((p.torso * Math.PI) / 180)];
  const at = (base, k) => shift(base, up[0] * k, up[1] * k);
  const { hip } = p;
  const shoulder = at(hip, TORSO);
  const head = go(shoulder, 180 - (p.head ?? p.torso), 18);
  const near = leg(hip, p);
  const farHip = shift(hip, 5, -2);
  const far = p.far?.foot || p.far?.leg ? leg(farHip, p.far)
    : { knee: shift(near.knee, 5, -2), foot: shift(near.foot, 5, -2), toe: shift(near.toe, 5, -2) };
  const { elbow, hand } = arm(shoulder, p);
  const farArm = p.far?.hand && arm(shift(shoulder, 5, -2), { hand: p.far.hand, elbow: p.far.elbow });
  const j = { hip, shoulder, head, elbow, hand, ...near, farFoot: far.foot, behind: (k, back) => shift(at(hip, k), up[1] * back, -up[0] * back) };
  const muscles = {
    Peito: ['torso', () => belly(shoulder, hip, 0.16, 0.4, -5, 6, 4.5)],
    Costas: ['torso', () => belly(shoulder, hip, 0.18, 0.62, 5.5, 5.5, 3.5)],
    Lombar: ['torso', () => belly(shoulder, hip, 0.6, 0.95, 4.5, 4, 4)],
    Trapézio: ['torso', () => belly(head, hip, 0.2, 0.42, 5, 3, 4)],
    Abdômen: ['torso', () => belly(shoulder, hip, 0.5, 0.92, -4.5, 3.6, 3.6)],
    Glúteos: ['hip', () => belly(hip, shoulder, -0.08, 0.12, -4.5, 6, 5)],
    Quadríceps: ['leg', () => belly(hip, near.knee, 0.25, 0.8, -3.2, 4.8, 3.4)],
    'Posterior de coxa': ['leg', () => belly(hip, near.knee, 0.28, 0.85, 3.4, 4.4, 3)],
    Adutores: ['leg', () => belly(hip, near.knee, 0.2, 0.6, 0, 4, 3)],
    Abdutores: ['leg', () => belly(hip, near.knee, 0, 0.3, 0, 5, 4)],
    Panturrilhas: ['leg', () => belly(near.knee, near.foot, 0.15, 0.55, 2.4, 4, 2.6)],
    Ombros: ['arm', () => belly(shoulder, elbow, 0, 0.34, 0, 6, 4.2)],
    Bíceps: ['arm', () => belly(shoulder, elbow, 0.38, 0.75, -1.8, 3.6, 3)],
    Tríceps: ['arm', () => belly(shoulder, elbow, 0.3, 0.78, 1.8, 3.4, 2.8)],
    Antebraço: ['arm', () => belly(elbow, hand, 0.12, 0.6, 0, 3.8, 3)],
  };
  const skin = d => ['move-skin', d];
  return { j, muscles, parts: [
    [null, [...legPaths(far, farHip).map(d => ['move-far', d]),
      ...(farArm ? [['move-far', limb(shift(shoulder, 5, -2), farArm.elbow, 6, 4.8)], ['move-far', limb(farArm.elbow, farArm.hand, 4.6, 3.4)]] : []),
      skin(limb(at(hip, 46), along(shoulder, head, 0.7), 4.5, 4)), skin(circle(head, 8.5)),
      skin(limb(at(shoulder, -5), at(hip, 14), 10.5, 8)), skin(limb(at(hip, 16), hip, 8, 9.5))]],
    ['torso', []],
    ['leg', legPaths(near, hip).map(skin)],
    ['hip', []],
    ['arm', [['move-edge', limb(shoulder, elbow, 7, 5.8)], ['move-edge', limb(elbow, hand, 5.6, 4.4)], skin(limb(shoulder, elbow, 6, 4.8)), skin(limb(elbow, hand, 4.6, 3.4))]],
    [null, [skin(circle(hand, 3.8))]],
  ] };
}

/**
 * De frente (ou de costas, que tem a mesma silhueta). `y` desce o corpo; `arm` e `leg` são os pontos do lado direito,
 * [cotovelo, mão] e [joelho, pé], medidos a partir do centro e da altura dos ombros. `left` muda só o braço esquerdo.
 */
function front(p) {
  const y = p.y ?? 0;
  const sy = 37 + y;
  const place = (s, [dx, dy]) => [100 + s * dx, sy + dy];
  const [knee, foot] = p.leg ?? [[10, 81], [11, 117]];
  const sides = [-1, 1].map(s => {
    const [elbow, hand] = (s < 0 && p.left) || p.arm;
    return { s, shoulder: place(s, [18, 0]), elbow: place(s, elbow), hand: place(s, hand), hip: place(s, [8, 48]), knee: place(s, knee), foot: place(s, foot) };
  });
  const j = { sides, y, sy, hands: sides.map(x => x.hand) };
  const both = fn => () => sides.map(fn).join('');
  const muscles = {
    Peito: ['torso', both(x => limb(place(x.s, [6, 7]), place(x.s, [12, 6]), 6, 5.5))],
    Abdômen: ['torso', () => limb([100, sy + 20], [100, sy + 40], 6, 5)],
    Costas: ['torso', both(x => limb(place(x.s, [10, 12]), place(x.s, [7, 26]), 6, 4))],
    Trapézio: ['torso', both(x => limb(place(x.s, [4, -6]), place(x.s, [11, -3]), 3.5, 3))],
    Quadríceps: ['leg', both(x => belly(x.hip, x.knee, 0.25, 0.8, 0, 4.8, 3.6))],
    Adutores: ['leg', both(x => belly(x.hip, x.knee, 0.15, 0.75, x.s * 3.2, 4, 3))],
    Abdutores: ['leg', both(x => belly(x.hip, x.knee, 0, 0.5, x.s * -3.2, 4, 3))],
    Ombros: ['arm', both(x => limb(x.shoulder, along(x.shoulder, x.elbow, 0.42), 6.4, 3.8))],
    Bíceps: ['arm', both(x => belly(x.shoulder, x.elbow, 0.45, 0.8, 0, 3.4, 3))],
    Tríceps: ['arm', both(x => belly(x.shoulder, x.elbow, 0.5, 0.85, 0, 3.2, 2.8))],
  };
  const skin = d => ['move-skin', d];
  const d = n => f(n + y);
  const torso = [skin(limb([100, 30 + y], [100, 24 + y], 4.5, 4)), skin(circle([100, 14 + y], 8.5)),
    skin(`M82 ${d(32)}Q100 ${d(25)} 118 ${d(32)}Q117 ${d(52)} 111 ${d(64)}L113 ${d(84)}Q100 ${d(92)} 87 ${d(84)}L89 ${d(64)}Q83 ${d(52)} 82 ${d(32)}Z`)];
  const arms = ['arm', sides.flatMap(x => [['move-edge', limb(x.shoulder, x.elbow, 7, 5.8)], ['move-edge', limb(x.elbow, x.hand, 5.6, 4.4)],
    skin(limb(x.shoulder, x.elbow, 6, 4.8)), skin(limb(x.elbow, x.hand, 4.6, 3.4))])];
  const hands = [null, sides.map(x => skin(circle(x.hand, 3.8)))];
  const legs = ['leg', sides.flatMap(x => [skin(limb(x.hip, x.knee, 8, 6)), skin(limb(x.knee, x.foot, 5.8, 3.6)), skin(limb(x.foot, shift(x.foot, x.s * 4, 3), 3.6, 2.8))])];
  return { j, muscles, parts: p.armsBehind ? [arms, hands, [null, torso], ['torso', []], legs] : [[null, torso], ['torso', []], legs, arms, hands] };
}

/** Camadas [classe, caminho] de uma pose, com o músculo principal e os que ajudam em destaque. */
export function layers(move, pose, main, also = []) {
  const { j, muscles, parts } = (move.front ? front : side)(pose);
  const [behind, ahead = []] = move.gear?.(j, pose) ?? [[]];
  const paint = where => [...also.map(m => [m, 'move-also']), [main, 'move-main']]
    .filter(([m]) => muscles[m]?.[0] === where).map(([m, cls]) => [cls, muscles[m][1]()]);
  return [['move-ground', path([[22, 159], [178, 159]])], ...behind,
    ...parts.flatMap(([where, skin]) => (where ? [...skin, ...paint(where)] : skin)), ...ahead];
}
