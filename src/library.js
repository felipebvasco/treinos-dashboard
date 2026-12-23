// Banco de exercícios em português, traduzido do free-exercise-db (domínio público):
// https://github.com/yuhonas/free-exercise-db
// Os nomes que o Hevy já usa foram mantidos, para o histórico continuar no mesmo exercício.
import { fold } from './catalog.js';

export const EQUIPMENT_ALL = ['Barra', 'Halter', 'Máquina', 'Cabo', 'Peso corporal', 'Kettlebell', 'Elástico', 'Outro'];

/** O que se anota em cada série. As chaves vão para a planilha. */
export const TYPES = {
  carga: 'Carga e repetições',
  corpo: 'Repetições, com carga opcional',
  tempo: 'Tempo',
  distancia: 'Tempo e distância',
};

const LETTER = { B: 'Barra', H: 'Halter', M: 'Máquina', C: 'Cabo', P: 'Peso corporal', K: 'Kettlebell', E: 'Elástico', O: 'Outro' };

// Uma linha por exercício: nome | equipamento | nome em inglês (também serve para a busca) | tipo, se não for o padrão
const TEXT = {
  Peito: `
Supino Reto (Barra)|B|Barbell Bench Press - Medium Grip
Supino Reto (Halter)|H|Dumbbell Bench Press
Supino Reto Pegada Neutra (Halter)|H|Dumbbell Bench Press with Neutral Grip
Supino Reto Unilateral (Halter)|H|One Arm Dumbbell Bench Press
Supino Reto Pegada Aberta (Barra)|B|Wide-Grip Barbell Bench Press
Supino Reto no Smith (Máquina)|M|Smith Machine Bench Press
Supino (Máquina)|M|Machine Bench Press
Supino Articulado (Máquina)|M|Leverage Chest Press
Supino (Cabo)|C|Cable Chest Press
Supino Inclinado (Barra)|B|Barbell Incline Bench Press - Medium Grip
Supino Inclinado (Halter)|H|Incline Dumbbell Press
Supino Inclinado Pegada Neutra (Halter)|H|Hammer Grip Incline DB Bench Press
Supino Inclinado no Smith (Máquina)|M|Smith Machine Incline Bench Press
Supino Inclinado (Máquina)|M|Leverage Incline Chest Press
Supino Inclinado (Cabo)|C|Incline Cable Chest Press
Supino Declinado (Barra)|B|Decline Barbell Bench Press
Supino Declinado (Halter)|H|Decline Dumbbell Bench Press
Supino Declinado no Smith (Máquina)|M|Smith Machine Decline Press
Supino Declinado (Máquina)|M|Leverage Decline Chest Press
Crucifixo (Halter)|H|Dumbbell Flyes
Crucifixo (Máquina)|M|Butterfly
Crucifixo no Banco (Cabo)|C|Flat Bench Cable Flyes
Crucifixo Inclinado (Halter)|H|Incline Dumbbell Flyes
Crucifixo Inclinado (Cabo)|C|Incline Cable Flye
Crucifixo Declinado (Halter)|H|Decline Dumbbell Flyes
Crossover na Polia|C|Cable Crossover
Crossover na Polia Baixa|C|Low Cable Crossover
Crossover Unilateral na Polia|C|Single-Arm Cable Crossover
Pullover (Halter)|H|Bent-Arm Dumbbell Pullover
Flexão|P|Pushups
Flexão Inclinada|P|Incline Push-Up
Flexão com Pés Elevados|P|Push-Ups With Feet Elevated
Flexão Pegada Aberta|P|Push-Up Wide
Flexão com Um Braço|P|Single-Arm Push-Up
Mergulho para Peito|P|Dips - Chest Version
Supino Svend (Anilha)|O|Svend Press
`,
  Costas: `
Puxada Alta (Cabo)|C|Wide-Grip Lat Pulldown
Pulldown (Cabo)|C|Straight-Arm Pulldown
Pulldown com Corda (Cabo)|C|Rope Straight-Arm Pulldown
Puxada Pegada Fechada (Cabo)|C|Close-Grip Front Lat Pulldown
Puxada Pegada em V (Cabo)|C|V-Bar Pulldown
Puxada Pegada Supinada (Cabo)|C|Underhand Cable Pulldowns
Puxada Unilateral (Cabo)|C|One Arm Lat Pulldown
Puxada Atrás da Nuca (Cabo)|C|Wide-Grip Pulldown Behind The Neck
Pullover na Polia|C|
Barra Fixa|P|Pullups
Barra Fixa Pegada Supinada|P|Chin-Up
Barra Fixa Pegada em V|P|V-Bar Pullup
Barra Fixa com Peso|O|Weighted Pull Ups
Barra Fixa Assistida (Elástico)|E|Band Assisted Pull-Up
Muscle Up|P|Muscle Up
Subida na Corda|O|Rope Climb|tempo
Remada Curvada (Barra)|B|Bent Over Barbell Row
Remada Curvada (Halter)|H|Bent Over Two-Dumbbell Row
Remada Curvada Pegada Supinada (Barra)|B|Reverse Grip Bent-Over Rows
Remada Curvada no Smith (Máquina)|M|Smith Machine Bent Over Row
Remada Unilateral (Halter)|H|One-Arm Dumbbell Row
Remada no Banco Inclinado (Halter)|H|Dumbbell Incline Row
Remada Cavalinho (Barra)|B|T-Bar Row with Handle
Remada Cavalinho com Apoio (Máquina)|M|Lying T-Bar Row
Remada Sentada (Cabo)|C|Seated Cable Rows
Remada Sentada com Pegada em V (Cabo)|C|
Remada Sentada com Pegada Aberta (Cabo)|C|
Remada Sentada Unilateral (Cabo)|C|Seated One-arm Cable Pulley Rows
Remada com Polia Alta Ajoelhado (Cabo)|C|Kneeling High Pulley Row
Remada Sentada (Máquina)|M|Leverage Iso Row
Remada (Máquina)|M|
Remada Articulada de Cima (Máquina)|M|Leverage High Row
Remada Invertida|P|Inverted Row
Remada na Fita de Suspensão|O|Suspended Row|corpo
Remada (Kettlebell)|K|One-Arm Kettlebell Row
Remada Renegada (Kettlebell)|K|Alternating Renegade Row
Levantamento Terra (Barra)|B|Barbell Deadlift
Levantamento Terra Parcial (Barra)|B|Rack Pulls
Levantamento Terra com Déficit (Barra)|B|Deficit Deadlift
`,
  Ombros: `
Desenvolvimento (Barra)|B|Standing Military Press
Desenvolvimento Sentado (Barra)|B|Seated Barbell Military Press
Desenvolvimento Atrás da Nuca (Barra)|B|Standing Barbell Press Behind Neck
Desenvolvimento (Halter)|H|Dumbbell Shoulder Press
Desenvolvimento de Ombros (Halter)|H|Seated Dumbbell Press
Desenvolvimento em Pé (Halter)|H|Standing Dumbbell Press
Desenvolvimento Unilateral (Halter)|H|Dumbbell One-Arm Shoulder Press
Desenvolvimento Arnold (Halter)|H|Arnold Dumbbell Press
Desenvolvimento (Máquina)|M|Machine Shoulder (Military) Press
Desenvolvimento no Smith (Máquina)|M|Smith Machine Overhead Shoulder Press
Desenvolvimento (Cabo)|C|Cable Shoulder Press
Desenvolvimento (Kettlebell)|K|Two-Arm Kettlebell Military Press
Desenvolvimento Landmine (Barra)|B|Single-Arm Linear Jammer
Push Press (Barra)|B|Push Press
Elevação Lateral (Halter)|H|Side Lateral Raise
Elevação Lateral Sentado (Halter)|H|Seated Side Lateral Raise
Elevação Lateral Unilateral (Halter)|H|One-Arm Side Laterals
Elevação Lateral (Cabo)|C|Standing Low-Pulley Deltoid Raise
Elevação Lateral Sentado (Cabo)|C|Cable Seated Lateral Raise
Elevação Lateral (Máquina)|M|
Elevação Frontal (Halter)|H|Front Dumbbell Raise
Elevação Frontal (Cabo)|C|Front Cable Raise
Elevação Frontal (Anilha)|O|Front Plate Raise
Elevação Frontal (Barra)|B|Standing Front Barbell Raise Over Head
Face Pull|C|Face Pull
Crucifixo Invertido (Máquina)|M|Reverse Machine Flyes
Crucifixo Invertido (Halter)|H|Reverse Flyes
Crucifixo Invertido (Cabo)|C|Cable Rear Delt Fly
Crucifixo Invertido Sentado (Halter)|H|Seated Bent-Over Rear Delt Raise
Remada para Ombro Posterior (Barra)|B|Barbell Rear Delt Row
Remada para Ombro Posterior com Corda (Cabo)|C|Cable Rope Rear-Delt Rows
Rotação Externa (Halter)|H|External Rotation
Rotação Externa (Cabo)|C|External Rotation with Cable
Rotação Interna (Cabo)|C|Cable Internal Rotation
Flexão de Parada de Mão|P|Handstand Push-Ups
Levantamento Turco (Kettlebell)|K|Kettlebell Turkish Get-Up (Lunge style)
Halo (Kettlebell)|K|Kettlebell Halo
`,
  Trapézio: `
Encolhimento (Halter)|H|Dumbbell Shrug
Encolhimento (Barra)|B|Barbell Shrug
Encolhimento por Trás (Barra)|B|Barbell Shrug Behind The Back
Encolhimento (Cabo)|C|Cable Shrugs
Encolhimento (Máquina)|M|Leverage Shrug
Remada Alta (Barra)|B|Upright Barbell Row
Remada Alta (Halter)|H|Standing Dumbbell Upright Row
Remada Alta (Cabo)|C|Upright Cable Row
Remada Alta no Smith (Máquina)|M|Smith Machine Upright Row
Encolhimento na Barra Fixa|P|Scapular Pull-Up
`,
  Bíceps: `
Rosca Direta (Barra)|B|Barbell Curl
Rosca Direta (Barra W)|B|EZ-Bar Curl
Rosca Direta (Halter)|H|Dumbbell Bicep Curl
Rosca Direta (Cabo)|C|Standing Biceps Cable Curl
Rosca Direta (Máquina)|M|Machine Bicep Curl
Rosca Direta Unilateral (Cabo)|C|Standing One-Arm Cable Curl
Rosca Direta Pegada Fechada (Barra)|B|Close-Grip Standing Barbell Curl
Rosca Alternada (Halter)|H|Dumbbell Alternate Bicep Curl
Rosca Sentado (Halter)|H|Seated Dumbbell Curl
Rosca Inclinada Sentado (Halter)|H|Incline Dumbbell Curl
Rosca Martelo (Halter)|H|Hammer Curls
Rosca Martelo com Corda (Cabo)|C|Cable Hammer Curls - Rope Attachment
Rosca Martelo Cruzada (Halter)|H|Cross Body Hammer Curl
Rosca Scott (Barra)|B|Preacher Curl
Rosca Scott (Halter)|H|Two-Arm Dumbbell Preacher Curl
Rosca Scott Unilateral (Halter)|H|One Arm Dumbbell Preacher Curl
Rosca Scott (Máquina)|M|Machine Preacher Curls
Rosca Scott (Cabo)|C|Cable Preacher Curl
Rosca Concentrada (Halter)|H|Concentration Curls
Rosca Spider (Barra)|B|Spider Curl
Rosca Alta na Polia|C|Overhead Cable Curl
Rosca Drag (Barra)|B|Drag Curl
Rosca Zottman (Halter)|H|Zottman Curl
`,
  Tríceps: `
Tríceps na Polia|C|Triceps Pushdown
Tríceps na Polia com Corda|C|Triceps Pushdown - Rope Attachment
Tríceps na Polia com Barra V|C|Triceps Pushdown - V-Bar Attachment
Tríceps na Polia Pegada Invertida|C|Reverse Grip Triceps Pushdown
Tríceps na Polia Unilateral|C|Cable One Arm Tricep Extension
Tríceps Francês com Corda (Cabo)|C|Cable Rope Overhead Triceps Extension
Tríceps Francês (Halter)|H|Standing Dumbbell Triceps Extension
Tríceps Francês Unilateral (Halter)|H|Dumbbell One-Arm Triceps Extension
Tríceps Francês (Barra)|B|Standing Overhead Barbell Triceps Extension
Tríceps Francês Sentado (Halter)|H|Seated Triceps Press
Tríceps Testa (Barra)|B|EZ-Bar Skullcrusher
Tríceps Testa (Halter)|H|Lying Dumbbell Tricep Extension
Skullcrusher (Cable)|C|Cable Lying Triceps Extension
Tríceps Coice (Halter)|H|Tricep Dumbbell Kickback
Tríceps (Máquina)|M|Machine Triceps Extension
Mergulho|P|Dips - Triceps Version
Mergulho (Máquina)|M|Dip Machine
Mergulho no Banco|P|Bench Dips
Mergulho nas Argolas|O|Ring Dips|corpo
Supino Pegada Fechada (Barra)|B|Close-Grip Barbell Bench Press
Supino Pegada Fechada no Smith (Máquina)|M|Smith Machine Close-Grip Bench Press
Flexão Diamante|P|Push-Ups - Close Triceps Position
JM Press (Barra)|B|JM Press
Tate Press (Halter)|H|Tate Press
`,
  Antebraço: `
Rosca Invertida (Cabo)|C|Reverse Cable Curl
Rosca Invertida (Barra)|B|Reverse Barbell Curl
Rosca Invertida (Halter)|H|Standing Dumbbell Reverse Curl
Rosca de Punho (Barra)|B|Seated Palm-Up Barbell Wrist Curl
Rosca de Punho (Halter)|H|Seated Dumbbell Palms-Up Wrist Curl
Rosca de Punho (Cabo)|C|Cable Wrist Curl
Rosca de Punho Invertida (Barra)|B|Seated Palms-Down Barbell Wrist Curl
Rosca de Punho Invertida (Halter)|H|Seated Dumbbell Palms-Down Wrist Curl
Rosca de Punho por Trás (Barra)|B|Standing Palms-Up Barbell Behind The Back Wrist Curl
Rolo de Punho|O|Wrist Roller
Pinça com Anilhas|O|Plate Pinch|tempo
`,
  Abdômen: `
Abdominal|P|Crunches
Abdominal Completo|P|Sit-Up
Abdominal (Máquina)|M|Ab Crunch Machine
Abdominal (Cabo)|C|Cable Crunch
Abdominal Declinado|P|Decline Crunch
Abdominal Invertido|P|Reverse Crunch
Abdominal Oblíquo|P|Oblique Crunches
Abdominal Bicicleta|P|Air Bike
Abdominal Cruzado|P|Cross-Body Crunch
Abdominal Canivete|P|Jackknife Sit-Up
Abdominal com Roda|O|Ab Roller|corpo
Toque nos Calcanhares|P|Alternate Heel Touchers
Elevação de Pernas|P|Flat Bench Lying Leg Raise
Elevação de Pernas na Barra|P|Hanging Leg Raise
Elevação de Joelhos na Barra|P|Alternating Hanging Knee Raises
Elevação de Joelhos nas Paralelas|P|Knee/Hip Raise On Parallel Bars
Prancha|P|Plank|tempo
Prancha Lateral|P|Side Bridge|tempo
Dead Bug|P|Dead Bug
Rotação Russa|P|Russian Twist
Rotação Russa (Cabo)|C|Cable Russian Twists
Lenhador (Cabo)|C|Standing Cable Wood Chop
Pallof Press (Cabo)|C|Pallof Press
Flexão Lateral (Halter)|H|Dumbbell Side Bend
Moinho (Kettlebell)|K|Kettlebell Windmill
`,
  Lombar: `
Hiperextensão|P|Hyperextensions (Back Extensions)
Hiperextensão no Chão|P|Hyperextensions With No Hyperextension Bench
Bom Dia Sentado (Barra)|B|Seated Good Mornings
`,
  Quadríceps: `
Agachamento (Barra)|B|Barbell Squat
Agachamento Completo (Barra)|B|Barbell Full Squat
Agachamento Frontal (Barra)|B|Front Barbell Squat
Agachamento no Smith (Máquina)|M|Smith Machine Squat
Agachamento Hack (Máquina)|M|Hack Squat
Agachamento Deitado (Máquina)|M|Lying Machine Squat
Agachamento Hack (Barra)|B|Barbell Hack Squat
Agachamento no Caixote (Barra)|B|Box Squat
Agachamento Acima da Cabeça (Barra)|B|Overhead Squat
Agachamento Zercher (Barra)|B|Zercher Squats
Agachamento Sumô (Barra)|B|Wide Stance Barbell Squat
Agachamento (Halter)|H|Dumbbell Squat
Agachamento Goblet (Halter)|H|
Agachamento Goblet (Kettlebell)|K|Goblet Squat
Agachamento Sumô (Halter)|H|Plie Dumbbell Squat
Agachamento|P|Bodyweight Squat
Agachamento com Salto|P|Freehand Jump Squat
Agachamento Pistola (Kettlebell)|K|Kettlebell Pistol Squat
Agachamento Búlgaro|P|
Agachamento Búlgaro (Halter)|H|Split Squat with Dumbbells
Agachamento Búlgaro no Smith (Máquina)|M|Smith Single-Leg Split Squat
Afundo (Barra)|B|Barbell Lunge
Afundo (Halter)|H|Dumbbell Lunges
Afundo Reverso (Halter)|H|Dumbbell Rear Lunge
Passada (Barra)|B|Barbell Walking Lunge
Passada|P|Bodyweight Walking Lunge
Subida no Banco (Halter)|H|Dumbbell Step Ups
Subida no Banco (Barra)|B|Barbell Step Ups
Leg Press 45º (Máquina)|M|Leg Press
Leg Press (Máquina)|M|
Leg Press Pés Juntos (Máquina)|M|Narrow Stance Leg Press
Cadeira Extensora (Máquina)|M|Leg Extensions
Cadeira Extensora Unilateral (Máquina)|M|Single-Leg Leg Extension
Agachamento Sissy com Peso|O|Weighted Sissy Squat
Levantamento Terra com Barra Hexagonal|B|Trap Bar Deadlift
`,
  'Posterior de coxa': `
Cadeira Flexora (Máquina)|M|Seated Leg Curl
Mesa Flexora (Máquina)|M|Lying Leg Curls
Flexora em Pé (Máquina)|M|Standing Leg Curl
Flexora com Elástico|E|Seated Band Hamstring Curl
Flexão Nórdica|P|Natural Glute Ham Raise
Levantamento Terra Romeno (Barra)|B|Romanian Deadlift
Levantamento Terra Romeno (Halter)|H|
Levantamento Terra com Pernas Estendidas|B|Stiff-Legged Barbell Deadlift
Stiff (Halter)|H|Stiff-Legged Dumbbell Deadlift
Stiff no Smith (Máquina)|M|Smith Machine Stiff-Legged Deadlift
Levantamento Terra Unilateral (Kettlebell)|K|Kettlebell One-Legged Deadlift
Levantamento Terra Sumô (Barra)|B|Sumo Deadlift
Bom Dia (Barra)|B|Good Morning
Swing Unilateral (Kettlebell)|K|One-Arm Kettlebell Swings
`,
  Glúteos: `
Elevação Pélvica (Barra)|B|Barbell Hip Thrust
Elevação Pélvica (Máquina)|M|
Ponte de Glúteo|P|Butt Lift (Bridge)
Ponte de Glúteo (Barra)|B|Barbell Glute Bridge
Ponte de Glúteo Unilateral|P|Single Leg Glute Bridge
Coice na Polia|C|One-Legged Cable Kickback
Coice de Glúteo|P|Glute Kickback
Pull Through (Cabo)|C|Pull Through
Hiperextensão Reversa (Máquina)|M|Reverse Hyperextension
Subida no Banco com Joelho Elevado|P|Step-up with Knee Raise
`,
  Adutores: `
Cadeira Adutora (Máquina)|M|Thigh Adductor
Adução de Quadril (Cabo)|C|Cable Hip Adduction
`,
  Abdutores: `
Cadeira Abdutora (Máquina)|M|Thigh Abductor
Abdução de Quadril (Cabo)|C|
`,
  Panturrilhas: `
Panturrilha em Pé (Máquina)|M|Standing Calf Raises
Panturrilha em Pé (Barra)|B|Standing Barbell Calf Raise
Panturrilha em Pé (Halter)|H|Standing Dumbbell Calf Raise
Panturrilha em Pé|P|
Panturrilha no Smith (Máquina)|M|Smith Machine Calf Raise
Panturrilha Sentado (Máquina)|M|Seated Calf Raise
Panturrilha Sentado (Barra)|B|Barbell Seated Calf Raise
Panturrilha Sentado Unilateral (Halter)|H|Dumbbell Seated One-Leg Calf Raise
Panturrilha no Leg Press (Máquina)|M|Calf Press On The Leg Press Machine
Panturrilha Burrinho (Máquina)|M|Donkey Calf Raises
`,
  'Corpo inteiro': `
Burpee|P|Burpees
Arranco (Barra)|B|Snatch
Arremesso (Barra)|B|Clean and Jerk
Clean (Barra)|B|Clean
Power Clean (Barra)|B|Power Clean
Clean and Press (Barra)|B|Clean and Press
Thruster (Kettlebell)|K|Kettlebell Thruster
Arranco Unilateral (Kettlebell)|K|One-Arm Kettlebell Snatch
Corda Naval|O|Battling Ropes|tempo
Polichinelo|P|Jumping Jacks
`,
  Cardio: `
Esteira|M|Running, Treadmill|distancia
Caminhada na Esteira|M|Walking, Treadmill|distancia
Corrida|O|Running, Outdoor|distancia
Caminhada|O|Walking, Outdoor|distancia
Trilha|O|Hiking|distancia
Bicicleta Ergométrica|M|Bicycling, Stationary|distancia
Bicicleta Reclinada|M|Recumbent Bike|distancia
Ciclismo|O|Bicycling|distancia
Air Bike|M|Fan Bike|distancia
Elíptico|M|Elliptical Trainer|distancia
Remo Ergométrico|M|Rowing, Stationary|distancia
Escada|M|Stairmaster|tempo
Pular Corda|O|Rope Jumping|tempo
Natação|O|Swimming, Freestyle|distancia
Tiros de Corrida|O|Sprints|distancia
Corrida com Joelho Alto|P|High Knees|tempo
`,
};

export const LIBRARY = Object.entries(TEXT).flatMap(([group, text]) => text.trim().split('\n').map(line => {
  const [name, letter, english, type] = line.split('|');
  return { name, group, equipment: LETTER[letter], english, type: type || (letter === 'P' ? 'corpo' : 'carga') };
}));

// O equipamento vem do fim do nome no Hevy, às vezes em inglês ou mais específico
const ALIASES = { cable: 'Cabo', barbell: 'Barra', 'barra w': 'Barra', dumbbell: 'Halter', machine: 'Máquina', band: 'Elástico', bodyweight: 'Peso corporal' };
const gear = (own, known) => (EQUIPMENT_ALL.includes(own) ? own : known || ALIASES[fold(own)] || own);

const BY_NAME = new Map(LIBRARY.map(x => [x.name, x]));
export const isKnown = name => BY_NAME.has(name);

/** Dados de um exercício: o que está na planilha vale; o que faltar vem do banco. */
export function exerciseInfo(name, exercises = {}) {
  const own = Object.hasOwn(exercises, name) ? exercises[name] : {};
  const known = BY_NAME.get(name);
  return {
    name,
    group: own.group || known?.group || '',
    equipment: gear(own.equipment || '', known?.equipment),
    type: own.type || known?.type || 'carga',
  };
}

const words = name => fold(name).split(/[^a-z0-9]+/).filter(w => w && !/^(a|as|o|os|e|de|da|do|em|na|no|nas|nos|com|para|the|of|with)$/.test(w));

/**
 * Busca pelo começo das palavras, em qualquer ordem, no nome em português ou em inglês, no grupo e no equipamento.
 * Até duas letras, só no nome: senão "em pé" traria tudo de peito e de peso corporal.
 */
export function matches(exercise, query) {
  // "Pullups" também precisa aparecer para quem busca "pull up"
  const english = (exercise.english ?? '').replace(/(pull|push)-?ups?/gi, '$& $1 up');
  const name = words(`${exercise.name} ${english}`);
  const text = [...name, ...words(`${exercise.group} ${exercise.equipment}`)];
  return words(query).every(w => (w.length > 2 ? text : name).some(t => t.startsWith(w)));
}

/**
 * Nomes que podem ser o mesmo exercício, do mais parecido ao menos. `same`: só muda acento, maiúscula ou pontuação.
 * Serve para não dividir o histórico em dois por causa de um nome escrito de outro jeito.
 */
export function similarNames(name, names) {
  const mine = words(name);
  if (!mine.length) return { same: null, close: [] };
  const key = [...mine].sort().join(' ');
  const scored = [...new Set(names)].map(other => {
    const theirs = words(other);
    const common = mine.filter(w => theirs.includes(w)).length;
    return { other, same: [...theirs].sort().join(' ') === key, score: common / new Set([...mine, ...theirs]).size };
  });
  return {
    same: scored.find(s => s.same)?.other ?? null,
    close: scored.filter(s => !s.same && s.score >= 0.5).sort((a, b) => b.score - a.score).slice(0, 4).map(s => s.other),
  };
}
