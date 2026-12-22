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

_Pendente._
