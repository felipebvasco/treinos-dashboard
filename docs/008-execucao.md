# 008 – Desenho da execução dos exercícios

## Pedido

Uma imagem de como cada exercício deve ser feito, com base no texto de instruções. Depois de ver uma amostra animada de seis
movimentos, o usuário decidiu:

- **sem animação**: só a posição inicial e a final;
- no **cartão do exercício**, a posição final;
- ao **tocar no cartão**, todas as informações do exercício.

## O que entrou

- **Desenhos** de 61 exercícios do banco (54 desenhos; os parecidos usam o mesmo).
- **Cartões, treinos e escolha de exercícios** mostram a posição final. Sem desenho, continua aparecendo o músculo.
- **Página do exercício**: cartão "Como fazer" no topo, com início, fim, músculo principal, músculos que ajudam, equipamento e
  passo a passo. Gráficos, recordes e edição continuam abaixo.
- **Dentro de um treino**, tocar no desenho ou no nome abre essa página, mesmo para exercícios que ainda não estão na planilha.

## Decisões

- **Desenhado em código** (SVG), sem imagens de terceiros. Braços e pernas têm tamanho fixo e as juntas são calculadas.
- **Passo a passo resumido e traduzido** do free-exercise-db (domínio público). Alguns exercícios não existem lá com esse nome
  (Elevação Lateral na máquina, Agachamento Goblet com halter, Terra Romeno com halter e Elevação Pélvica na máquina): o texto
  foi adaptado do movimento equivalente.
- **Início e fim** seguem o jeito mais comum de contar a repetição. No Supino na máquina, no Crossover e no Terra Romeno, o texto
  original começa pela outra ponta do mesmo movimento.
- **As cores vêm do grupo do exercício**, então corrigir o grupo muda o destaque.
- **Crucifixo Invertido (Halter) ficou sem desenho**: com o tronco inclinado e os braços para os lados, nem de lado nem de
  frente dá para entender.
- O desenho é simplificado e não substitui a orientação de um profissional.

## Fora desta entrega

- Os outros exercícios do banco, em partes.
- Fotos próprias, que talvez não sejam mais necessárias.

## O que o usuário precisa fazer

Só o merge. O `Code.gs` não mudou.
