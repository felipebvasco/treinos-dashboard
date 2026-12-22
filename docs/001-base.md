# 001 · Base: importação, merge, visão geral e histórico

## O que foi pedido

Um dashboard para acompanhar treinos, com um CSV novo por semana. A cada envio, o CSV deve ser juntado ao histórico sem
duplicar datas e sem perder o acompanhamento. Visual atual e moderno, acesso de qualquer lugar e hospedagem gratuita, no
esquema do projeto Jogos Zerados. Histórico das alterações no GitHub. README completo em inglês e português e guia passo a
passo de todo o setup da planilha.

## O que foi combinado para esta etapa

| Combinado | Onde está |
|---|---|
| Site na Vercel, Apps Script como API, Google Sheets como banco | `src/`, `apps-script/Code.gs` |
| Vite + JS puro + Chart.js | `package.json`, `src/chart.js` |
| Leitura também com senha | `checkPassword_`, chamada antes de qualquer ação |
| Merge por início do treino; o CSV mais novo vale; o que falta no CSV fica | `planMerge_`, `applyMerge_` |
| Prévia antes de gravar | ação `preview`, `src/views/import.js` |
| Aviso de treinos parecidos no mesmo dia (horário alterado) | `suspects`, com substituição opcional |
| Cópia intacta de cada CSV no Drive | `importCsv_`, antes de gravar na planilha |
| Exercícios já classificados; desconhecidos classificados uma vez | `KNOWN_EXERCISES`, ação `classify`, tela Configurações |
| RPE usado quando existir | exibido no histórico, sem ser exigido |
| Visão geral com frequência, volume semanal e calendário; histórico completo | `src/views/overview.js`, `history.js` |
| Tema claro e escuro, celular primeiro, instalável | `src/style.css`, `public/manifest.webmanifest` |
| Modo demo com dados fictícios; nenhum dado real no repositório | `src/demo.js`, `.gitignore` |

## O que fica para as próximas etapas

- **Etapa 2:** evolução por exercício, 1RM estimado, recordes, objetivo escolhível, insights e sugestões de exercícios.
- **Etapa 3:** lembrete semanal por e-mail e Telegram, com contatos configuráveis, e backup semanal no GitHub privado.
- **Etapa 4:** cardio, peso e medidas. O Hevy exporta as medidas num CSV separado, o que evita digitá-las.
- **Etapa 5, opcional:** análise com IA.

## Decisões

- **O merge roda só no Apps Script**, sob trava. A prévia e a importação usam o mesmo código, e a importação recalcula
  tudo na hora de gravar.
- **Tudo ou nada.** Uma linha ilegível cancela a importação inteira.
- **Volume sem aquecimento**, com a carga como registrada no Hevy.
- **Importação desligada no modo demo**, porque a leitura do CSV acontece na API.

## Como testar

```bash
npm install
npm test
npm run build
```

Fluxo completo no navegador, sem o Google: veja "Desenvolvimento" no [README](../README.pt-BR.md).

**Não testado:** a execução nos servidores do Google e o deploy na Vercel, que dependem das contas do dono. Os testes usam
uma imitação dos serviços do Google. A primeira importação real, pelo [guia](guia/GUIA-DE-SETUP.md), completa essa verificação.

## Revisão neutra

Um agente sem contexto prévio recebeu o pedido, o que foi combinado e o código, e testou por conta própria.

**Rodada 1: APROVADO COM RESSALVAS.** Todos os itens da etapa foram considerados atendidos, menos a privacidade do
repositório (parcial), corrigida antes do primeiro envio ao GitHub. O item 1 era bloqueante para publicar e o 2, importante;
os dois também tornavam incorretas as frases "nenhum dado real no repositório" e "tudo ou nada" da documentação, que agora valem.

| # | Ressalva | O que foi feito |
|---|---|---|
| 1 | Um exemplo de data no código coincidia com um treino real | Trocado por data fictícia, e o commit foi refeito antes do envio |
| 2 | Número ilegível virava vazio e podia apagar um valor bom | Agora cancela a importação e diz o registro e a coluna; com teste |
| 3 | Depois de importar, o menu não reabria o formulário | Botão "Importar outro arquivo" |
| 4 | Reordenar a aba Séries quebrava os exercícios | A leitura usa as colunas Ordem e Série; com teste |
| 5 | Um treino repetido em sequência no mesmo arquivo dobra os exercícios | Mantido: é igual a um circuito repetido de verdade, e o Hevy não exporta assim |
| 6 | Apóstrofo no início de uma linha gerava falsa atualização | Corrigido; com teste |
| 7 | Exercício chamado `constructor` era ignorado | Corrigido; com teste |
| 8 | O guia não tinha o link do `Code.gs` | Link adicionado |
| 9 | Números inteiros poderiam aparecer como "50," na planilha | Formato numérico automático |

A lista de exercícios já classificados também foi ampliada com outros exercícios comuns.

**Rodada 2: APROVADO.** Correções conferidas, sem regressões e sem dados reais nos commits. Pontos menores que sobraram:

| Ponto | O que foi feito |
|---|---|
| "Últimas importações" não se atualizava na própria tela | Corrigido depois da rodada 2 |
| O formato `General` não foi confirmado no Google real | A conferir no passo "Preparar e testar" do guia |
| O registro da rodada 1 omitia a gravidade dos itens 1 e 2 | Texto acima completado |
