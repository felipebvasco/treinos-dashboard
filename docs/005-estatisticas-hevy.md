# 005 · Estatísticas do Hevy (etapa 4a)

## O que foi pedido

"Gostaria que todas as funções que podem ser encontradas no Hevy também pudessem ser encontradas nessa aplicação",
incluindo o 1RM. O combinado foi dividir em duas partes. Esta usa só os dados que já são importados.

## O que foi feito

| Combinado | Onde está |
|---|---|
| Recordes por número de repetições | página de cada exercício, `repRecords` em `src/progress.js` |
| Melhor série em volume; sem carga, mais repetições num treino | página de cada exercício |
| Calculadora de 1RM com porcentagens | **Calculadoras**, `src/calculators.js` |
| Calculadora de anilhas | **Calculadoras**, `loadBar` |
| Calculadora de aquecimento | **Calculadoras**, `warmup` |
| Distribuição muscular por período | **Visão geral** e **Relatório mensal**, `muscleShare` em `src/stats.js` |
| Relatório mensal | **Relatório mensal**, `monthReport` em `src/stats.js` |

Também foi corrigida a barra **Meta da semana**, que a etapa 3 tinha desmontado por usar o mesmo nome de estilo.

## O que não entra

- **Etapa 4b:** cardio, peso e medidas, que vêm de outro CSV do Hevy.
- **Fica no Hevy:** registrar o treino ao vivo, cronômetro, rotinas, vídeos, parte social e fotos. Refazer isso seria criar
  outro aplicativo de treino e obrigaria a registrar tudo em dois lugares.

## Decisões

- **No celular, Relatório e Calculadoras são abertos por links** em **Início** e **Exercícios**. A barra de baixo só
  comporta seis itens.
- **A calculadora de anilhas testa todas as somas**, com o menor número de anilhas. Se não houver carga exata, mostra a mais
  próxima. A barra e as anilhas ficam lembradas no aparelho.
- **Recordes por repetições são cargas feitas de verdade**, não estimativas.

## O que o usuário precisa fazer

Só o merge. O `Code.gs` não mudou.

## Como testar

```bash
npm test
npm run build
```

O modo demo mostra as telas novas.

## Revisão neutra

_Pendente._
