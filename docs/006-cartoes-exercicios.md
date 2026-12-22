# 006 · Exercícios em cartões (etapa 5a)

## O que foi pedido

"Ao invés de fazer dessa forma, ter vários quadradinhos com cada exercício, e estes separados por grupo muscular!"

## O que foi feito

- A lista virou **cartões**, em seções por grupo muscular. Cada um mostra nome, carga atual, evolução, número de treinos,
  data do último e uma linha com a tendência dos últimos 12 treinos.
- **Filtro por grupo** no alto. A busca e a ordenação continuam, agora dentro de cada grupo.
- Tocar no cartão abre a mesma página de detalhes de antes.

## Decisões

- **Grupos na mesma ordem da planilha**, com "Sem grupo" por último, para as seções não mudarem de lugar.
- **A linha e a porcentagem usam a mesma medida**: 1RM estimado ou, sem carga no último treino, repetições. A linha mostra os
  últimos 12 treinos, e a porcentagem compara com o primeiro. Treinos sem essa medida são pulados.
- **Sem fotos por enquanto.** Elas dependem do banco de exercícios da etapa 5b e de confirmar a origem das imagens.

## Próximas etapas combinadas

- **5b:** banco de exercícios traduzido, criação de exercícios e montagem de treinos a partir do histórico
- **5c:** começar treino, com cronômetro, notas, RPE, cardio e uso sem internet
- **5d:** perfil, peso, medidas (digitados do zero, no lugar da antiga 4b), calorias e envio ao Apple Saúde pelo Atalhos

O site e o Hevy serão usados juntos até o site estar completo. Cada treino deve ser registrado em um só.

## O que o usuário precisa fazer

Só o merge. O `Code.gs` não mudou.

## Revisão neutra

Um agente sem contexto prévio (modelo Sonnet) testou os cartões com 90 exercícios fictícios e casos extremos, em quatro
larguras de tela. **APROVADO COM RESSALVAS**, sem bloqueantes. As correções foram feitas em seguida, com testes, e não passaram
por uma segunda rodada:

| Gravidade | Ressalva | O que foi feito |
|---|---|---|
| Média | Tendência e porcentagem sumiam se o último treino só tivesse séries acima de 12 repetições | Esse treino é pulado |
| Média | A linha podia mostrar repetições ao lado de uma carga | A medida segue o último treino |
| Média | Ao voltar do detalhe, o filtro escolhido ficava fora da tela no celular | A fileira rola até ele |
| Baixa | Quebras de linha ruins em telas de 320 px | Número de treinos e data não quebram no meio |
| Baixa | Exercício assistido mostrava a carga sem dizer que é ajuda | Agora diz "de ajuda" |
