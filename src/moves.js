// Execução dos exercícios: um boneco articulado que vai da posição inicial (a) à final (b).
// Só as pontas (quadril, mão, pé) ou os ângulos são definidos; joelhos e cotovelos são calculados.

const rad = d => (d * Math.PI) / 180;
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : typeof a === 'number' ? a + (b - a) * t : a);
const along = ([x, y], [u, v], t) => [x + (u - x) * t, y + (v - y) * t];
const n = v => v.toFixed(1);

/** Junta do meio entre `a` e `b`, para dois ossos de tamanho l1 e l2. `side` escolhe para que lado dobra. */
export function joint(a, b, l1, l2, side) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const y = Math.sqrt(Math.max(0, l1 * l1 - x * x)) * side;
  return [a[0] + (dx * x - dy * y) / d, a[1] + (dy * x + dx * y) / d];
}

const circle = ([x, y], r) => `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const line = (...p) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`;

/** Membro: do raio r1 em `a` ao r2 em `b`, com pontas redondas. */
function limb(a, b, r1, r2) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [u, v] = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
  return `M${n(a[0] + u * r1)} ${n(a[1] + v * r1)}A${r1} ${r1} 0 0 1 ${n(a[0] - u * r1)} ${n(a[1] - v * r1)}L${n(b[0] - u * r2)} ${n(b[1] - v * r2)}A${r2} ${r2} 0 0 1 ${n(b[0] + u * r2)} ${n(b[1] + v * r2)}Z`;
}

/** Músculo em destaque: um trecho do osso, deslocado para um lado. */
function belly(a, b, from, to, shift, r1, r2) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const off = ([x, y]) => [x - ((b[1] - a[1]) / d) * shift, y + ((b[0] - a[0]) / d) * shift];
  return limb(off(along(a, b, from)), off(along(a, b, to)), r1, r2);
}

const [SHIN, THIGH, TORSO, ARM] = [38, 40, 44, 25];

/** Corpo de lado, virado para a direita. */
function side(p, move) {
  const lean = [Math.sin(rad(p.torso)), -Math.cos(rad(p.torso))];
  const at = (base, k) => [base[0] + lean[0] * k, base[1] + lean[1] * k];
  const shoulder = at(p.hip, TORSO);
  const look = [Math.sin(rad(p.head ?? p.torso)), -Math.cos(rad(p.head ?? p.torso))];
  const head = [shoulder[0] + look[0] * 18, shoulder[1] + look[1] * 18];
  const knee = joint(p.hip, p.foot, THIGH, SHIN, -1);
  let { hand } = p;
  let elbow;
  if (p.arm) {
    const step = (from, deg) => [from[0] + Math.sin(rad(deg)) * ARM, from[1] + Math.cos(rad(deg)) * ARM];
    elbow = step(shoulder, p.arm[0]);
    hand = step(elbow, p.arm[1]);
  } else {
    if (p.hold) hand = [shoulder[0] + p.hold[0], shoulder[1] + p.hold[1]];
    elbow = joint(shoulder, hand, ...(p.bones ?? [ARM, ARM]), move.elbow);
  }
  const toe = [p.foot[0] + 13, p.foot[1] + 3];
  const far = ([x, y]) => [x + 5, y - 2];
  const muscles = {
    peito: () => belly(shoulder, p.hip, 0.16, 0.4, -5, 6, 4.5),
    costas: () => belly(shoulder, p.hip, 0.18, 0.62, 5.5, 5.5, 3.5),
    quadriceps: () => belly(p.hip, knee, 0.25, 0.8, -3.2, 4.8, 3.4),
    gluteos: () => belly(p.hip, shoulder, -0.08, 0.14, -4.5, 6.5, 5),
    biceps: () => belly(shoulder, elbow, 0.38, 0.75, -1.8, 3.6, 3),
    triceps: () => belly(shoulder, elbow, 0.3, 0.75, 1.8, 3.4, 2.8),
  };
  const paint = (list, cls) => (list ?? []).map(m => [cls, muscles[m]()]);
  const inArm = m => m === 'biceps' || m === 'triceps';
  const body = m => !inArm(m);
  return {
    hand, shoulder,
    layers: [
      ['move-far', limb(far(p.hip), far(knee), 8, 5.5)], ['move-far', limb(far(knee), far(p.foot), 5.5, 3.5)], ['move-far', limb(far(p.foot), far(toe), 3.5, 2.5)],
      ['move-skin', limb(at(p.hip, 46), along(shoulder, head, 0.7), 4.5, 4)], ['move-skin', circle(head, 8.5)],
      ['move-skin', limb(at(shoulder, -5), at(p.hip, 14), 10.5, 8)], ['move-skin', limb(at(p.hip, 16), p.hip, 8, 9.5)],
      ...paint(move.also?.filter(body), 'move-also'), ...paint(move.main.filter(m => body(m) && m !== 'quadriceps'), 'move-main'),
      ['move-skin', limb(p.hip, knee, 8.5, 6)], ['move-skin', limb(knee, p.foot, 6, 3.6)], ['move-skin', limb(p.foot, toe, 3.6, 2.6)],
      ...paint(move.main.filter(m => m === 'quadriceps'), 'move-main'),
    ],
    arm: [
      ['move-edge', limb(shoulder, elbow, 7, 5.8)], ['move-edge', limb(elbow, hand, 5.6, 4.4)],
      ['move-skin', limb(shoulder, elbow, 6, 4.8)], ['move-skin', limb(elbow, hand, 4.6, 3.4)],
      ...paint(move.also?.filter(inArm), 'move-also'), ...paint(move.main.filter(inArm), 'move-main'),
      ['move-skin', circle(hand, 3.8)],
    ],
  };
}

/** Corpo de frente, para movimentos que abrem os braços. */
function front(p) {
  const layers = [
    ['move-skin', limb([100, 30], [100, 24], 4.5, 4)], ['move-skin', circle([100, 14], 8.5)],
    ['move-skin', 'M82 32Q100 25 118 32Q117 52 111 64L113 84Q100 90 87 84L89 64Q83 52 82 32Z'],
  ];
  const hands = [];
  for (const s of [-1, 1]) {
    const shoulder = [100 + s * 18, 37];
    const step = (from, deg, l) => [from[0] + s * Math.sin(rad(deg)) * l, from[1] + Math.cos(rad(deg)) * l];
    const elbow = step(shoulder, p.arm[0], ARM);
    const hand = step(elbow, p.arm[1], ARM);
    const knee = [100 + s * 10, 118];
    const foot = [100 + s * 11, 154];
    hands.push(hand);
    layers.push(['move-skin', limb([100 + s * 7, 84], knee, 8, 5.8)], ['move-skin', limb(knee, foot, 5.8, 3.6)], ['move-skin', limb(foot, [100 + s * 15, 157], 3.6, 2.8)],
      ['move-skin', limb(shoulder, elbow, 6, 4.8)], ['move-skin', limb(elbow, hand, 4.6, 3.4)],
      ['move-main', limb(shoulder, along(shoulder, elbow, 0.42), 6.4, 3.8)], ['move-skin', circle(hand, 3.8)]);
  }
  return { layers, hands };
}

const plate = at => [['gear-fill', circle(at, 15)], ['gear-hole', circle(at, 10.5)]];
const hub = at => [['gear-dark', circle(at, 2.6)]];

/**
 * lift: a posição em que a carga está no alto do esforço; a volta até a outra é mais lenta.
 * gear(p, hand, shoulder): [atrás do corpo, na frente do corpo].
 */
export const MOVES = {
  supino: {
    label: 'Supino Reto (Barra)', main: ['peito'], also: ['triceps'], lift: 'a', elbow: 1,
    a: { hip: [118, 103], torso: -90, foot: [152, 154], hand: [76, 53.5], bones: [25, 25] },
    b: { hip: [118, 103], torso: -90, foot: [152, 154], hand: [89, 87], bones: [17, 25] },
    gear: (p, hand) => [[...plate(hand), ['gear-fill', 'M40 114H128Q131 114 131 117T128 120H40Q37 120 37 117T40 114Z'], ['gear-line', line([52, 120], [52, 157])], ['gear-line', line([116, 120], [116, 157])]], hub(hand)],
    steps: ['Deite com os pés firmes no chão e segure a barra um pouco além da largura dos ombros.',
      'Comece com os braços estendidos e a barra acima dos ombros.',
      'Inspire e desça devagar até a barra encostar no meio do peito.',
      'Solte o ar e empurre a barra de volta até estender os braços.'],
  },
  agachamento: {
    label: 'Agachamento (Barra)', main: ['quadriceps'], also: ['gluteos'], lift: 'a', elbow: -1,
    a: { hip: [93, 76.2], torso: 5, foot: [93, 154], hold: [-7, -1], bones: [16, 17] },
    b: { hip: [62, 113], torso: 42, head: 22, foot: [93, 154], hold: [-7, -1], bones: [16, 17] },
    gear: (p, hand, s) => [plate([s[0] - 8, s[1] - 3]), hub([s[0] - 8, s[1] - 3])],
    steps: ['Apoie a barra na parte de cima das costas, abaixo do pescoço, com os pés na largura dos ombros.',
      'Mantenha as costas retas e o olhar para a frente.',
      'Inspire e desça dobrando quadril e joelhos, com os joelhos na direção dos pés.',
      'Desça até a coxa ficar perto da horizontal, solte o ar e suba empurrando o chão.'],
  },
  remada: {
    label: 'Remada Curvada (Barra)', main: ['costas'], also: ['biceps'], lift: 'b', elbow: 1,
    a: { hip: [72, 86], torso: 66, head: 50, foot: [88, 154], hand: [112.5, 117.6] },
    b: { hip: [72, 86], torso: 66, head: 50, foot: [88, 154], hand: [93, 86] },
    gear: (p, hand) => [plate(hand), hub(hand)],
    steps: ['Segure a barra com as palmas para baixo, dobre um pouco os joelhos e incline o tronco para a frente.',
      'Mantenha as costas retas e deixe os braços pendurados.',
      'Solte o ar e puxe a barra até a barriga, com os cotovelos perto do corpo.',
      'Inspire e desça devagar, sem mexer o tronco.'],
  },
  puxada: {
    label: 'Puxada Alta (Cabo)', main: ['costas'], also: ['biceps'], lift: 'b', elbow: 1,
    a: { hip: [86, 112], torso: -12, head: 2, foot: [122, 154], hand: [93, 22] },
    b: { hip: [86, 112], torso: -16, head: 0, foot: [122, 154], hand: [92, 71], bones: [20, 23] },
    gear: (p, hand) => [[['gear-line', line([160, 157], [160, 6], [96, 6])], ['gear-cable', line([96, 8], hand)], ['gear-fill', 'M66 122H106Q109 122 109 125T106 128H66Q63 128 63 125T66 122Z'], ['gear-line', line([86, 128], [86, 157])], ['gear-line', line([116, 95], [160, 95])]],
      [['gear-fill', circle([114, 95], 5.5)], ['gear-dark', circle(hand, 2.6)]]],
    steps: ['Sente com as coxas presas sob o apoio e segure a barra com as mãos além da largura dos ombros.',
      'Comece com os braços estendidos, o peito aberto e o tronco um pouco para trás.',
      'Solte o ar e puxe a barra até a parte de cima do peito, levando os cotovelos para baixo.',
      'Inspire e deixe a barra subir devagar até estender os braços.'],
  },
  rosca: {
    label: 'Rosca Direta (Barra)', main: ['biceps'], lift: 'b',
    a: { hip: [92, 76.2], torso: 0, foot: [92, 154], arm: [4, 12] },
    b: { hip: [92, 76.2], torso: 0, foot: [92, 154], arm: [8, 148] },
    gear: (p, hand) => [plate(hand), hub(hand)],
    steps: ['Em pé, segure a barra na largura dos ombros, com as palmas para a frente.',
      'Mantenha os cotovelos parados ao lado do corpo.',
      'Solte o ar e suba a barra até a altura dos ombros, mexendo só os antebraços.',
      'Inspire e desça devagar até estender os braços.'],
  },
  'elevacao-lateral': {
    label: 'Elevação Lateral (Halter)', main: ['ombros'], lift: 'b', view: 'front',
    a: { arm: [10, 6] },
    b: { arm: [88, 80] },
    gear: (p, hands) => [[], hands.flatMap(at => [['gear-fill', circle(at, 6.5)], ['gear-dark', circle(at, 2.4)]])],
    steps: ['Em pé, segure um halter de cada lado, com as palmas voltadas para o corpo.',
      'Mantenha os cotovelos levemente dobrados e o tronco parado.',
      'Solte o ar e levante os braços para os lados até a altura dos ombros.',
      'Inspire e desça devagar.'],
  },
};

/** Camadas [classe, caminho] do movimento no ponto t, de 0 (posição inicial) a 1 (final). */
export function frame(move, t) {
  const p = Object.fromEntries(Object.keys(move.b).map(k => [k, mix(move.a[k] ?? (k === 'head' ? move.a.torso : [ARM, ARM]), move.b[k], t)]));
  const ground = ['move-ground', line([20, 159], [180, 159])];
  if (move.view === 'front') {
    const { layers, hands } = front(p);
    const [behind, ahead] = move.gear(p, hands);
    return [ground, ...behind, ...layers, ...ahead];
  }
  const { layers, arm, hand, shoulder } = side(p, move);
  const [behind, ahead] = move.gear(p, hand, shoulder);
  return [ground, ...behind, ...layers, ...arm, ...ahead];
}

const NS = 'http://www.w3.org/2000/svg';

function picture(move, t) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '20 0 160 163');
  svg.setAttribute('class', 'move-art');
  svg.setAttribute('aria-hidden', 'true');
  const paths = frame(move, t).map(([cls, d]) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('class', cls);
    path.setAttribute('d', d);
    svg.append(path);
    return path;
  });
  return { svg, set: at => frame(move, at).forEach(([, d], i) => paths[i].setAttribute('d', d)) };
}

/** Desenho parado numa das pontas. */
export const still = (move, end) => picture(move, end ? 1 : 0).svg;

const ease = t => (1 - Math.cos(Math.PI * t)) / 2;
const [EFFORT, RETURN, HOLD] = [1100, 1900, 450];

/** Onde o movimento está depois de `ms`: esforço rápido, volta lenta e uma pausa em cada ponta. */
export function position(move, ms) {
  const [go, back] = move.lift === 'b' ? [EFFORT, RETURN] : [RETURN, EFFORT];
  const at = ms % (go + back + 2 * HOLD);
  if (at < HOLD) return 0;
  if (at < HOLD + go) return ease((at - HOLD) / go);
  if (at < 2 * HOLD + go) return 1;
  return 1 - ease((at - 2 * HOLD - go) / back);
}

/** Desenho animado. Quem usa precisa chamar `stop` ao sair da tela. */
export function animated(move) {
  const { svg, set } = picture(move, 0);
  let timer = 0;
  let elapsed = 0;
  let last = 0;
  const tick = now => {
    elapsed += Math.min(100, now - last);
    last = now;
    set(position(move, elapsed));
    timer = requestAnimationFrame(tick);
  };
  return {
    svg,
    play() { if (!timer) { last = performance.now(); timer = requestAnimationFrame(tick); } },
    stop() { cancelAnimationFrame(timer); timer = 0; },
  };
}
