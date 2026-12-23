# 🏋️ Treinos Dashboard

[English](README.md) · **Português**

Um painel pessoal para acompanhar treinos de musculação. Você envia o CSV exportado pelo app
[Hevy](https://www.hevyapp.com/), e ele mantém o histórico inteiro na **sua própria planilha do Google**, sem
duplicatas, e mostra como os treinos estão indo.

Não custa nada: site estático na Vercel, Google Apps Script como API e Google Sheets como banco de dados.

![Tela de visão geral com dados fictícios](docs/guia/img/visao-geral.png)

![Tela de insights com dados fictícios](docs/guia/img/insights.png)

> Este repositório é público e tem só código e dados fictícios. Os treinos reais ficam na conta Google do dono, e o
> `.gitignore` bloqueia `*.csv` e `*.xlsx`.

## Funcionalidades

- **Visão geral**: treinos, volume, séries, frequência semanal, duração média e sequência, nas últimas 4 semanas,
  12 semanas, 6 meses ou em todo o histórico, com comparação com o período anterior quando há dados suficientes.
- **Gráficos**: volume, séries, treinos ou duração por semana; séries por grupo muscular; calendário de treinos.
- **Histórico**: todos os treinos, com busca por treino ou exercício, carga, repetições, RPE e tipo de série.
- **Importação com prévia**: veja o que é novo, atualizado ou já existente antes de gravar.
- **Exercícios** em cartões separados por grupo muscular, com carga atual e tendência. Dentro de cada um, a evolução de cada exercício (1RM estimado, carga, volume, repetições), melhores marcas e recordes.
- **Treinos planejados**: já vêm montados a partir do seu histórico (push, pull, pernas…). Edite, duplique, apague ou crie
  outros, com séries, repetições, descanso e observações. Cada exercício mostra o que você fez na última vez.
- **Banco com mais de 300 exercícios em português**, com busca por nome (também em inglês), músculo ou equipamento, e criação dos
  que faltarem, com aviso quando já existe um parecido.
- **Como fazer**: posição inicial e final, músculos trabalhados e passo a passo de mais de 50 exercícios, desenhados em
  código para este projeto. Os outros mostram o músculo trabalhado.
- **Recordes por número de repetições**: a maior carga em cada quantidade de repetições, além da melhor série em volume.
- **Relatório mensal**: treinos, volume, séries, repetições, tempo, recordes e distribuição muscular, comparados com o mês
  anterior.
- **Calculadoras**: 1RM com a carga estimada para 1 a 12 repetições, anilhas de cada lado da barra e aquecimento.
- **Distribuição muscular** por séries ou volume, com a parte de cada grupo e a mudança desde o período anterior.
- **Objetivos**: escolha hipertrofia, força, emagrecimento ou condicionamento, dias por semana, equipamentos disponíveis
  e articulações a poupar. As metas e sugestões seguem a escolha, e a meta da semana aparece na visão geral.
- **Insights**: quando subir a carga, exercícios estagnados, grupos abaixo da meta, desequilíbrios e frequência, cada um
  com os números que o explicam.
- **Sugestões de exercícios** para o que falta no treino, filtradas pelos seus equipamentos e limitações.
- **Lembrete semanal** por e-mail, Telegram ou ambos, no dia e horário que você escolher, com um segundo aviso no dia
  seguinte. Não é enviado se você importou nos 5 dias anteriores.
- **Backup semanal** num repositório privado do GitHub, num CSV que o próprio site importa de volta.
- **Grupos musculares**: exercícios comuns já vêm classificados; os novos você classifica uma vez.
- **Privado**: a leitura também exige a senha, não só a gravação.
- **Tema claro e escuro**, pensado primeiro para o celular e instalável na tela inicial.
- **Modo demo** com treinos fictícios quando não há API configurada.

## Como funciona

```
Celular / PC ──▶ Site estático (Vercel) ──senha──▶ Google Apps Script ◀──▶ Google Sheets
                 Vite + JS puro + Chart.js             (Code.gs)       ──▶ Google Drive (CSVs originais)
                                                           │ de hora em hora confere o horário
                                                           ├──▶ E-mail e Telegram (lembrete)
                                                           └──▶ GitHub privado (backup semanal)
```

### Regras do merge

Um treino é identificado pela **data e hora de início**. Assim, dois treinos no mesmo dia são mantidos.

| Situação | Resultado |
|---|---|
| Início que não está no histórico | O treino é acrescentado |
| Mesmo início, conteúdo diferente | A versão do CSV substitui o treino inteiro |
| Mesmo início, mesmo conteúdo | Nada muda |
| Treino que está no histórico, mas não no CSV | É mantido |
| Treino novo parecido com outro do mesmo dia que sumiu do CSV | A prévia pergunta se você mudou o horário, e só substitui o antigo se você marcar |

O CSV original é salvo no Drive **antes** de mexer na planilha. Se isso falhar, nada é gravado.
Se alguma linha não puder ser lida, a importação inteira para com uma mensagem, em vez de importar pela metade.

### Métricas

- **Volume** = carga × repetições, somando todas as séries menos as de aquecimento e as de exercícios assistidos, em que a
  carga é a ajuda da máquina.
- **Semanas** vão de segunda a domingo.
- **Frequência** usa os dias já passados, para a semana atual incompleta não baixar a média.
- **Período anterior** é comparado até o mesmo ponto no tempo.
- **1RM estimado** usa a fórmula de Epley, carga × (1 + repetições / 30), só em séries de até 12 repetições.
- **Recorde**: superar a própria marca de carga, de 1RM estimado ou de repetições (sem carga, ou com a maior carga em séries acima
  de 12). A primeira vez é o ponto de partida.
- **Mês em andamento** é comparado com o anterior até o mesmo dia e hora. Sem histórico que cubra o mês anterior, não há
  comparação.
- **Aquecimento** usa a sequência padrão do Hevy: 40% × 5, 60% × 5 e 80% × 3.

### Regras dos insights

Tudo é calculado por regras fixas em [`src/insights.js`](src/insights.js), sem IA e sem custo.

| Insight | Condição |
|---|---|
| Subir a carga | No último treino, 2 séries ou mais na maior carga, todas no topo da faixa de repetições do objetivo ou acima; ou todas dentro da faixa com RPE de até 7, sem ter baixado a carga |
| Carga alta para o objetivo | Igual, com todas as séries abaixo do mínimo da faixa |
| Estagnado ou em queda | 5 ou mais treinos do exercício ao longo de 4 semanas, sem marca nova nos 3 últimos: nem carga, nem 1RM estimado, nem repetições com a maior carga. "Queda" quando a marca cai mais de 5% |
| Poucas séries / muitas séries | Média semanal abaixo da meta, ou séries diretas mais de 20% acima dela |
| Desequilíbrio | Peito e costas, ou quadríceps e posterior, com o dobro de séries diretas ou mais |
| Frequência | Média semanal na meta ou acima, ou pelo menos 0,5 abaixo. Também avisa após 7 dias sem treinar, e após 14 suspende os outros conselhos, as médias e as sugestões |

Os conselhos de carga e estagnação valem para exercícios feitos nos últimos 28 dias e não se aplicam aos assistidos, em que
a carga é a ajuda. O RPE é usado quando existe, mas não é exigido.

As médias semanais usam até 4 semanas completas e precisam de pelo menos 2. Músculos que ajudam num exercício contam
meia série.

| Objetivo | Repetições por série | Séries semanais, grupos grandes |
|---|---|---|
| Hipertrofia | 6 a 12 | 10 a 20 |
| Força | 3 a 6 | 8 a 15 |
| Emagrecimento | 8 a 15 | 8 a 15 |
| Condicionamento | 12 a 20 | 6 a 12 |

Bíceps, tríceps, panturrilhas, abdômen e glúteos usam 60% dessas séries. São pontos de partida usuais, não regras, e
este projeto não substitui a orientação de um profissional.

## Configuração

Você precisa de contas no Google, no GitHub e na Vercel, todas gratuitas. O passo a passo completo está no
**[guia de setup](docs/guia/GUIA-DE-SETUP.md)** ([PDF](docs/guia/Guia-de-setup.pdf)). Em resumo:

1. Crie uma planilha em branco, abra **Extensões → Apps Script** e cole [`apps-script/Code.gs`](apps-script/Code.gs).
2. Em **Configurações do projeto → Propriedades do script**, adicione `APP_PASSWORD` com pelo menos 10 caracteres.
3. Recarregue a planilha e rode **🏋️ Treinos → Preparar e testar**. Aceite as permissões do Google. Isso cria as
   abas e a pasta dos CSVs e liga a verificação automática do lembrete e do backup.
4. **Implantar → Nova implantação → App da Web**, executar como **Eu**, acesso para **Qualquer pessoa**. Copie a URL
   que termina em `/exec`. Qualquer um alcança a URL, mas toda requisição exige a senha.
5. Importe este repositório na Vercel, crie a variável `VITE_API_URL` com essa URL e publique.
6. Abra o site, entre com a senha e importe o CSV.
7. Em **Configurações**, salve o e-mail do lembrete. Opcionais, nas Propriedades do script: `TELEGRAM_TOKEN` para o
   Telegram, `GITHUB_TOKEN` e `GITHUB_REPO` para o backup (partes 9 e 10 do guia).

Depois de mudar o `Code.gs`, use **Implantar → Gerenciar implantações → Editar → Nova versão** para manter a mesma URL.

## Desenvolvimento

Requer Node 22 ou mais novo.

```bash
npm install
npm run dev       # modo demo se o .env não tiver VITE_API_URL
npm test          # testes, inclusive do Code.gs com os serviços do Google simulados
npm run build
```

Para testar o fluxo completo sem o Google, rode o `Code.gs` de verdade numa API local simulada, em memória:

```bash
node scripts/fake-api.js                              # senha: senha-de-teste
VITE_API_URL=http://localhost:8787 npm run dev        # em outro terminal
```

```
apps-script/Code.gs   API: senha, leitura do CSV, merge, Sheets, Drive, lembrete e backup
src/api.js            requisições, senha salva e cache local
src/stats.js          métricas (funções puras)
src/progress.js       evolução e recordes por exercício
src/calculators.js    1RM, anilhas e aquecimento
src/insights.js       regras dos insights e das sugestões
src/goals.js          objetivos, metas e preferências
src/catalog.js        movimentos conhecidos e exercícios para sugerir
src/library.js        banco de exercícios, busca e nomes parecidos
src/workouts.js       treinos planejados e os deduzidos do histórico
src/body.js           desenho dos músculos
src/figure.js         boneco articulado e equipamentos dos desenhos de execução
src/moves.js          posição inicial, posição final e passo a passo de cada exercício
src/chart.js          gráficos
src/ui.js             peças de tela compartilhadas
src/demo.js           treinos fictícios
src/views/            visão geral, exercícios, treinos, escolha e criação de exercícios, insights, histórico, relatório, calculadoras, importar, configurações, lembrete e
                      backup, distribuição muscular
tests/                testes e os serviços do Google simulados
docs/                 um arquivo por entrega, mais o guia de setup
```

## Privacidade e segurança

- A API nunca devolve treinos sem a senha, que é conferida dentro do Apps Script.
- "Lembrar neste aparelho" guarda a senha e uma cópia dos treinos naquele navegador. Use só nos seus aparelhos;
  **Sair deste aparelho** apaga as duas. Sem isso, a senha dura até fechar a aba.
- Os tokens do Telegram e do GitHub ficam só nas Propriedades do script; o site apenas sabe se eles existem.
- O e-mail do lembrete fica na sua planilha. As mensagens não levam treinos, só a data da última importação e o link.
- O bot só escreve para quem abrir o link de conexão gerado no site.
- O backup leva o histórico completo e só é enviado se o repositório for privado.
- Textos do CSV nunca são tratados como HTML pelo site nem como fórmula pela planilha.
- Não há limite de tentativas de senha além de um atraso de um segundo. Use uma senha longa, que não seja de outro lugar.

## Próximas etapas

1. ✅ Base: importação, merge, senha, visão geral, histórico, modo demo, cópia dos CSVs no Drive
2. ✅ Análise: evolução por exercício, 1RM estimado, recordes, objetivos escolhíveis, insights e sugestões de exercícios
3. ✅ Automação: lembrete semanal configurável por e-mail e Telegram, backup semanal num repositório privado do GitHub
4. Estatísticas do Hevy:
   - ✅ 4a: recordes por número de repetições, calculadoras de 1RM, anilhas e aquecimento, distribuição muscular, relatório
     mensal
5. Do acompanhamento ao registro, para um dia dispensar o Hevy:
   - ✅ 5a: exercícios em cartões por grupo muscular
   - ✅ 5b: banco de exercícios, criação de exercícios, montagem de treinos e desenho dos músculos
   - ✅ Desenhos de execução, primeira parte: início, fim e passo a passo de mais de 50 exercícios
   - Fotos próprias nos exercícios, guardadas no Drive
   - 5c: começar treino, com cronômetro, notas, RPE, cardio e uso sem internet
   - 5d: perfil, peso, medidas, calorias e envio ao Apple Saúde
6. Opcional: análise com IA

## Créditos

O banco de exercícios foi selecionado e traduzido do [free-exercise-db](https://github.com/yuhonas/free-exercise-db), cujos
dados são de domínio público. As fotos de lá não são usadas, porque a origem delas não é garantida.

Cada entrega é um pull request com um arquivo em [`docs/`](docs/).
