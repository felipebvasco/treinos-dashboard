// Movimentos e exercícios que o site conhece, para as séries indiretas e para as sugestões.

export const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Movimentos. `re` reconhece o exercício pelo nome sem acentos; o primeiro que casar vale, por isso a ordem importa.
 * `also`: músculos que trabalham junto e contam meia série.
 */
export const PATTERNS = [
  { id: 'posterior-ombro', group: 'Ombros', re: /crucifixo invertido|face pull|reverse fly|rear delt/ },
  { id: 'supino-inclinado', group: 'Peito', re: /supino inclinado|incline (bench|chest)/, also: ['Tríceps', 'Ombros'] },
  { id: 'triceps-frances', group: 'Tríceps', re: /triceps (testa|frances)|skullcrusher|overhead.*triceps/ },
  { id: 'triceps-polia', group: 'Tríceps', re: /triceps.*(polia|corda|cabo|barra v)|triceps (pushdown|rope)/ },
  { id: 'mergulho', group: 'Tríceps', re: /mergulho|\bdips?\b|triceps.*banco/, also: ['Peito'] },
  { id: 'supino-reto', group: 'Peito', re: /supino|bench press|chest press|flexao(?! (de (joelho|perna|punho|tronco|quadril)|nordica|plantar|lateral))|push.?up/, also: ['Tríceps', 'Ombros'] },
  { id: 'crucifixo', group: 'Peito', re: /crucifixo|crossover|peck|chest fly/ },
  { id: 'puxada', group: 'Costas', re: /puxada|barra fixa|pulldown|pull.?up|chin.?up/, also: ['Bíceps'] },
  { id: 'remada', group: 'Costas', re: /remada(?! alta)|(?<!upright )\brow\b/, also: ['Bíceps'] },
  { id: 'pullover', group: 'Costas', re: /pullover/ },
  { id: 'elevacao-lateral', group: 'Ombros', re: /elevacao lateral|lateral raise/ },
  { id: 'desenvolvimento', group: 'Ombros', re: /desenvolvimento|shoulder press|overhead press/, also: ['Tríceps'] },
  { id: 'rosca-martelo', group: 'Bíceps', re: /martelo|hammer curl/ },
  { id: 'rosca-inclinada', group: 'Bíceps', re: /rosca inclinada|incline.*curl/ },
  { id: 'rosca-direta', group: 'Bíceps', re: /rosca (direta|scott|concentrada|alternada|biceps)|(bicep|preacher).*curl/ },
  { id: 'panturrilha-sentado', group: 'Panturrilhas', re: /panturrilha.*sentad|seated calf/ },
  { id: 'panturrilha-em-pe', group: 'Panturrilhas', re: /panturrilha|calf|flexao plantar/ },
  { id: 'unilateral-pernas', group: 'Quadríceps', re: /bulgaro|afundo|avanco|passada|lunge|split squat/, also: ['Glúteos'] },
  { id: 'agachamento', group: 'Quadríceps', re: /agachamento|\bsquat/, also: ['Glúteos'] },
  { id: 'leg-press', group: 'Quadríceps', re: /leg press/, also: ['Glúteos'] },
  { id: 'extensora', group: 'Quadríceps', re: /extensora|leg extension/ },
  { id: 'flexora', group: 'Posterior de coxa', re: /flexora|leg curl|nordic/ },
  { id: 'terra-romeno', group: 'Posterior de coxa', re: /romeno|stiff|pernas estendidas|bom dia|romanian|good morning/, also: ['Glúteos'] },
  { id: 'elevacao-pelvica', group: 'Glúteos', re: /elevacao pelvica|hip thrust|glute bridge|ponte de gluteo/, also: ['Posterior de coxa'] },
  { id: 'coice', group: 'Glúteos', re: /(?<!triceps )coice|kickback.*(glut|perna)|glute kickback/ },
  { id: 'elevacao-pernas', group: 'Abdômen', re: /elevacao de (pernas|joelhos)|leg raise|knee raise/ },
  { id: 'prancha', group: 'Abdômen', re: /prancha|plank/ },
  { id: 'abdominal', group: 'Abdômen', re: /abdominal|crunch|sit.?up/ },
];

export function patternOf(name) {
  const folded = fold(name);
  return PATTERNS.find(p => p.re.test(folded)) ?? null;
}

/** [nome, movimento, equipamento, articulações mais exigidas, dica] */
export const CATALOG = [
  ['Supino Reto (Barra)', 'supino-reto', 'Barra', ['Ombro', 'Cotovelo ou punho'], 'Permite progredir a carga em passos pequenos.'],
  ['Supino Reto (Halter)', 'supino-reto', 'Halter', ['Ombro'], 'Cada braço trabalha sozinho, com mais amplitude.'],
  ['Supino (Máquina)', 'supino-reto', 'Máquina', ['Ombro'], 'Estável, bom para chegar perto da falha com segurança.'],
  ['Flexão', 'supino-reto', 'Peso corporal', ['Ombro', 'Cotovelo ou punho'], 'Não precisa de equipamento.'],
  ['Supino Inclinado (Halter)', 'supino-inclinado', 'Halter', ['Ombro'], 'Dá mais ênfase à parte de cima do peito.'],
  ['Supino Inclinado (Barra)', 'supino-inclinado', 'Barra', ['Ombro', 'Cotovelo ou punho'], 'Dá mais ênfase à parte de cima do peito.'],
  ['Crucifixo (Máquina)', 'crucifixo', 'Máquina', ['Ombro'], 'Isola o peito sem cansar o tríceps.'],
  ['Crossover na Polia', 'crucifixo', 'Cabo', ['Ombro'], 'Mantém tensão no peito do começo ao fim.'],
  ['Puxada Alta (Cabo)', 'puxada', 'Cabo', [], 'Base para a largura das costas.'],
  ['Barra Fixa', 'puxada', 'Peso corporal', ['Ombro', 'Cotovelo ou punho'], 'Usa o peso do corpo; dá para somar carga depois.'],
  ['Remada Sentada (Cabo)', 'remada', 'Cabo', [], 'Trabalha o meio das costas com pouca carga na lombar.'],
  ['Remada Unilateral (Halter)', 'remada', 'Halter', [], 'Apoiado no banco, corrige diferenças entre os lados.'],
  ['Remada Curvada (Barra)', 'remada', 'Barra', ['Lombar'], 'Trabalha as costas inteiras com carga alta.'],
  ['Remada (Máquina)', 'remada', 'Máquina', [], 'Com apoio no peito, poupa a lombar.'],
  ['Pullover na Polia', 'pullover', 'Cabo', ['Ombro'], 'Isola o dorsal sem depender do bíceps.'],
  ['Desenvolvimento (Halter)', 'desenvolvimento', 'Halter', ['Ombro'], 'Base para força de ombros.'],
  ['Desenvolvimento (Máquina)', 'desenvolvimento', 'Máquina', ['Ombro'], 'Mais estável que com halteres.'],
  ['Elevação Lateral (Halter)', 'elevacao-lateral', 'Halter', ['Ombro'], 'Isola a lateral do ombro.'],
  ['Elevação Lateral (Cabo)', 'elevacao-lateral', 'Cabo', ['Ombro'], 'Tensão constante, inclusive no início do movimento.'],
  ['Face Pull', 'posterior-ombro', 'Cabo', [], 'Trabalha a parte de trás do ombro, pouco usada nos supinos.'],
  ['Crucifixo Invertido (Máquina)', 'posterior-ombro', 'Máquina', [], 'Isola a parte de trás do ombro.'],
  ['Crucifixo Invertido (Halter)', 'posterior-ombro', 'Halter', ['Lombar'], 'Isola a parte de trás do ombro.'],
  ['Rosca Direta (Barra)', 'rosca-direta', 'Barra', ['Cotovelo ou punho'], 'Permite a maior carga no bíceps.'],
  ['Rosca Direta (Cabo)', 'rosca-direta', 'Cabo', [], 'Tensão constante no bíceps.'],
  ['Rosca Martelo (Halter)', 'rosca-martelo', 'Halter', [], 'Trabalha também o braquial e o antebraço, com pegada mais confortável.'],
  ['Rosca Inclinada Sentado (Halter)', 'rosca-inclinada', 'Halter', [], 'Trabalha o bíceps alongado.'],
  ['Tríceps na Polia', 'triceps-polia', 'Cabo', [], 'Simples de progredir e leve para o cotovelo.'],
  ['Tríceps Francês (Halter)', 'triceps-frances', 'Halter', ['Ombro', 'Cotovelo ou punho'], 'Trabalha a cabeça longa do tríceps alongada.'],
  ['Mergulho no Banco', 'mergulho', 'Peso corporal', ['Ombro', 'Cotovelo ou punho'], 'Não precisa de equipamento.'],
  ['Agachamento (Barra)', 'agachamento', 'Barra', ['Joelho', 'Lombar'], 'Trabalha a perna inteira com carga alta.'],
  ['Agachamento Goblet (Halter)', 'agachamento', 'Halter', ['Joelho'], 'Mais leve para a lombar que com barra.'],
  ['Leg Press 45º (Máquina)', 'leg-press', 'Máquina', ['Joelho', 'Lombar'], 'Carga alta com menos exigência de equilíbrio.'],
  ['Agachamento Búlgaro (Halter)', 'unilateral-pernas', 'Halter', ['Joelho'], 'Uma perna por vez, corrige diferenças entre os lados.'],
  ['Cadeira Extensora (Máquina)', 'extensora', 'Máquina', ['Joelho'], 'Isola o quadríceps.'],
  ['Mesa Flexora (Máquina)', 'flexora', 'Máquina', [], 'Isola o posterior de coxa.'],
  ['Levantamento Terra Romeno (Halter)', 'terra-romeno', 'Halter', ['Lombar'], 'Trabalha o posterior alongado e os glúteos.'],
  ['Levantamento Terra Romeno (Barra)', 'terra-romeno', 'Barra', ['Lombar'], 'Trabalha o posterior alongado e os glúteos.'],
  ['Elevação Pélvica (Barra)', 'elevacao-pelvica', 'Barra', [], 'Foca os glúteos com pouca exigência do joelho.'],
  ['Elevação Pélvica (Máquina)', 'elevacao-pelvica', 'Máquina', [], 'Foca os glúteos com pouca exigência do joelho.'],
  ['Ponte de Glúteo', 'elevacao-pelvica', 'Peso corporal', [], 'Não precisa de equipamento.'],
  ['Coice na Polia', 'coice', 'Cabo', [], 'Isola os glúteos.'],
  ['Panturrilha em Pé (Máquina)', 'panturrilha-em-pe', 'Máquina', [], 'Com o joelho estendido, foca o gastrocnêmio.'],
  ['Panturrilha em Pé (Halter)', 'panturrilha-em-pe', 'Halter', [], 'Basta um degrau e um halter.'],
  ['Panturrilha em Pé', 'panturrilha-em-pe', 'Peso corporal', [], 'Basta um degrau; faça uma perna por vez para dificultar.'],
  ['Panturrilha Sentado (Máquina)', 'panturrilha-sentado', 'Máquina', [], 'Com o joelho dobrado, foca o sóleo.'],
  ['Abdominal (Cabo)', 'abdominal', 'Cabo', [], 'Permite aumentar a carga aos poucos.'],
  ['Abdominal (Máquina)', 'abdominal', 'Máquina', [], 'Permite aumentar a carga aos poucos.'],
  ['Elevação de Pernas', 'elevacao-pernas', 'Peso corporal', [], 'Dá mais ênfase à parte de baixo do abdômen.'],
  ['Prancha', 'prancha', 'Peso corporal', [], 'Treina o abdômen para estabilizar o tronco.'],
].map(([name, pattern, equipment, stress, tip]) => ({
  name, pattern, equipment, stress, tip, group: PATTERNS.find(p => p.id === pattern).group,
}));
