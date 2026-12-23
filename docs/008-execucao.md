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
  (Elevação Lateral na máquina, Remada Sentada com pegada em V e aberta, Remada na máquina, Pullover na polia, Agachamento
  Goblet com halter, Terra Romeno com halter, Elevação Pélvica na máquina e Panturrilha em Pé sem peso): o texto foi adaptado
  do movimento equivalente.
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

## Revisão neutra

Um agente sem contexto prévio (modelo Sonnet) conferiu os 54 desenhos contra as instruções e testou o site.

**Veredito: APROVADO COM RESSALVAS.** Os pontos foram corrigidos em seguida e conferidos por nós nas imagens e nos testes, sem uma
segunda rodada:

| Gravidade | Problema | O que foi feito |
|---|---|---|
| Média | Crossover, Face Pull e Barra Fixa terminavam numa posição diferente da descrita | Poses refeitas |
| Média | No Tríceps Francês, o braço escondia a cabeça | Cabeça à frente do braço |
| Baixa | Cotovelo baixo no Supino na máquina e peito escondido no Crucifixo na máquina | Poses refeitas |
| Baixa | Pés, mãos e apoio sem contato no Mergulho, no Coice e na Puxada | Ajustados |
| Baixa | Exercício conhecido, mas sem grupo na planilha, ficava sem destaque no cartão | O desenho usa o grupo do banco |
| Baixa | Testes não cobriam os braços de frente nem a troca de início e fim | Testes novos |
| Opinião | A página aberta a partir de um treino não voltava para ele | O link do topo volta ao treino |

Não verificado: Safari e iPhone reais, e o site com a planilha real.
