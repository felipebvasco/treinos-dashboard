# 002 · Análise: exercícios, objetivos, insights e sugestões

## O que foi pedido

Um dashboard para verificar o andamento dos treinos, que também sugira possíveis novos exercícios ou insights, com o
objetivo escolhível pelo usuário. É a etapa 2 do combinado em [001](001-base.md).

## O que foi feito

| Combinado | Onde está |
|---|---|
| Evolução por exercício, com carga e 1RM estimado | tela **Exercícios**, `src/progress.js`, `src/views/exercises.js` |
| Recordes | visão geral e página de cada exercício, `records` |
| Objetivo escolhível, com dias por semana, equipamentos e limitações; metas e sugestões mudam junto | **Configurações**, `src/goals.js`, ação `settings` no `Code.gs`, aba **Configurações** |
| Insights: estagnação, grupos pouco treinados, quando subir a carga | tela **Insights** e resumo na visão geral, `src/insights.js` |
| Sugestões de exercícios | tela **Insights**, `suggest` e `src/catalog.js` |
| Meta da semana na visão geral | `weekGoal` em `src/views/overview.js` |

As condições exatas de cada regra estão no [README](../README.pt-BR.md#regras-dos-insights).

## Decisões

- **Regras fixas, sem IA.** São grátis, e cada aviso mostra os números que o causaram.
- **Pouco histórico não vira conclusão.** O site diz o que ainda não consegue avaliar e o que falta.
- **Séries indiretas contam metade.** Sem isso, tríceps e bíceps pareceriam pouco treinados em quem faz supino e remada.
- **Só movimentos novos são sugeridos para grupos abaixo da meta.** Quem já faz todos precisa de mais séries, não de mais
  exercícios. Para um exercício estagnado, a sugestão pode ser outra versão do mesmo movimento.
- **Mais carga com menos repetições não é estagnação**, mesmo que o 1RM estimado não suba.
- **As metas são pontos de partida usuais.** As telas dizem que não substituem um profissional. As limitações só filtram
  sugestões; não são avaliação médica.
- **O objetivo fica na planilha**, para valer em todos os aparelhos.

## O que o usuário precisa fazer

O `Code.gs` mudou. Depois do merge:

1. Cole o `apps-script/Code.gs` novo no Apps Script e salve.
2. **Implantar → Gerenciar implantações → lápis → Nova versão → Implantar**.

A aba **Configurações** é criada sozinha. Com o script antigo, o site continua funcionando com o objetivo padrão, e só ao
salvar o objetivo aparece o aviso para atualizar.

## Como testar

```bash
npm test
npm run build
```

Para o fluxo no navegador, veja "Desenvolvimento" no [README](../README.pt-BR.md). O modo demo já mostra as telas novas.

**Não testado:** a ação `settings` nos servidores reais do Google.

## Revisão neutra

Um agente sem contexto prévio (modelo Sonnet) recebeu o pedido, o combinado e o código, e recalculou as métricas por conta
própria: nenhuma divergência em carga, 1RM, repetições, volume e recordes.

**Rodada 1: APROVADO COM RESSALVAS**, sem bloqueantes.

| # | Gravidade | Ressalva | O que foi feito |
|---|---|---|---|
| 1 | Importante | "Estagnado" falso com séries acima de 12 repetições | Regra refeita: carga, 1RM e repetições com a maior carga contam como progresso; com teste |
| 2 | Importante | A limitação "Ombro" deixava passar supino na máquina, crucifixo e elevação lateral | Catálogo revisto, com teste. Face pull e crucifixo invertido seguem permitidos, por usarem carga baixa |
| 3 | Importante | "Queda" falsa ao trocar carga por peso do corpo | Só compara treinos do mesmo tipo; com teste |
| 4 | Importante | Exercícios assistidos com a lógica invertida | Ficam fora de recordes e conselhos, com explicação na tela; com teste |
| 5 | Importante | Acima de 12 repetições, nada era avaliado nem avisado | Avaliação por repetições na mesma carga, e o aviso de histórico usa o mesmo critério; com teste |
| 6 | Menor | "Dias sem treinar" junto de "meta cumprida" | Corrigido |
| 7 | Menor | "Flexão plantar", "nórdica" e "de punho" vistas como flexão de braço | Corrigido; com teste |
| 8 | Menor | Insights não avisava sobre exercícios sem grupo | Aviso adicionado |
| 9 | Menor | Conselhos de volume depois de uma pausa longa | Suspensos após 14 dias, com orientação de volta gradual |
| 10 | Menor | Regras descritas de forma imprecisa no README | Texto corrigido |

O revisor também notou que o RPE não era usado nas regras e que "muitas séries" era alarmista para bíceps e tríceps. Agora
o RPE baixo indica folga para subir a carga, e só séries diretas contam para o excesso.

**Rodada 2: APROVADO COM RESSALVAS, todas menores.** As dez correções foram conferidas. Os pontos que sobraram foram
corrigidos em seguida, com testes, e não passaram por uma terceira rodada:

| Ponto | O que foi feito |
|---|---|
| Entre 14 e 28 dias parado, "volte com menos carga" aparecia junto de "suba a carga" | Os outros conselhos ficam suspensos na pausa |
| Queda grande de repetições com a mesma carga aparecia como "Estagnado" | Passa a contar como queda |
| Semana leve com RPE baixo sugeria subir a carga | Só vale se a carga não baixou em relação ao treino anterior |
| "Queda" causada só por uma série de apoio | O 1RM não é usado se a série mais pesada passa de 12 repetições |
| O gráfico de assistidos dizia "Maior carga" | Agora diz "Ajuda" |
