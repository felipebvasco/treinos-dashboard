# Guia de setup: Treinos Dashboard

Do zero até o site no ar com os seus treinos. Faça na ordem, de preferência **no computador**. Não precisa saber programar.

**Você vai precisar de:** uma conta Google, uma conta no GitHub, uma conta na Vercel (dá para entrar com o GitHub) e o app
Hevy no celular. Tudo gratuito.

> **É no Excel?** Não: usamos o **Google Planilhas**, porque o site precisa ler e gravar pela internet, e o Google
> oferece isso de graça com o Apps Script. Se quiser os dados no Excel, use **Arquivo → Fazer download → Microsoft Excel**.

Os nomes dos menus podem variar um pouco conforme as atualizações do Google e da Vercel.

## Parte 1: Planilha

1. Abra <https://sheets.new>. Uma planilha em branco é criada na sua conta.
2. Clique em **Planilha sem título**, no alto, e dê um nome, por exemplo **Treinos**.
3. Vá em **Arquivo → Configurações** e confira se o **Fuso horário** é o seu (ex.: São Paulo). Salve.

Não crie abas nem colunas: o script faz isso na Parte 3. Mantenha a planilha **privada**, sem compartilhar.

## Parte 2: Script

1. Na planilha, abra **Extensões → Apps Script**. Uma nova aba do navegador se abre.
2. Clique em **Projeto sem título** e dê o nome **Treinos**.
3. Apague tudo o que estiver no arquivo `Código.gs` (ou `Code.gs`).
4. No GitHub, abra o arquivo [`apps-script/Code.gs`](https://github.com/felipebvasco/treinos-dashboard/blob/main/apps-script/Code.gs) e clique no botão de copiar (**Copy raw file**).
5. Cole no editor e salve com **Ctrl+S**.
6. No menu da esquerda, abra **Configurações do projeto** (ícone de engrenagem).
7. Em **Propriedades do script**, clique em **Adicionar propriedade do script** e preencha:

   | Propriedade | Valor |
   |---|---|
   | `APP_PASSWORD` | a senha que o site vai pedir, com **pelo menos 10 caracteres** |

8. Clique em **Salvar propriedades do script**.

> **Escolha uma senha longa e exclusiva.** Ela protege os seus dados. Uma frase curta funciona bem. Não use a senha do Google.

## Parte 3: Preparar e autorizar

1. Volte à aba da planilha e **recarregue a página** (F5).
2. Depois de alguns segundos aparece o menu **🏋️ Treinos**, ao lado de Ajuda. Clique em **Preparar e testar**.
3. O Google pede autorização, só na primeira vez:
   - clique em **OK** e escolha a sua conta;
   - no aviso **"O Google não verificou este app"**, clique em **Avançado** e depois em **Acessar Treinos (não seguro)**.
     O aviso aparece porque o script é seu e não passou pela revisão do Google;
   - se houver caixas de seleção, marque todas, e clique em **Permitir** ou **Continuar**.
4. Se nada acontecer depois de autorizar, clique de novo em **🏋️ Treinos → Preparar e testar**.
5. Deve aparecer **"Tudo certo!"**.

**Por que essas permissões?** O script grava os treinos nesta planilha, guarda uma cópia de cada CSV no seu Drive, envia
o lembrete por e-mail em seu nome, fala com o Telegram e o GitHub e roda sozinho de hora em hora para conferir o horário.

Agora a planilha tem cinco abas:

| Aba | O que guarda |
|---|---|
| **Séries** | uma linha por série: início, treino, exercício, carga, repetições, RPE… |
| **Exercícios** | o grupo muscular, o equipamento e o tipo de cada exercício |
| **Treinos planejados** | os treinos que você monta no site, uma linha por exercício |
| **Importações** | o registro de cada CSV enviado, com o link do arquivo original |
| **Configurações** | o objetivo, as preferências e o lembrete que você escolhe no site |

> **Não mude os cabeçalhos nem a ordem das colunas.** Se isso acontecer, o site avisa e não grava nada.
> A aba "Página1" pode ser apagada.

## Parte 4: Publicar a API

1. No Apps Script, clique em **Implantar → Nova implantação**.
2. Clique na engrenagem ao lado de **Selecionar tipo** e escolha **App da Web**.
3. Preencha:

   | Campo | Valor |
   |---|---|
   | Descrição | `versão 1` |
   | Executar como | **Eu** |
   | Quem pode acessar | **Qualquer pessoa** |

4. Clique em **Implantar** e copie a **URL do app da Web**, que termina em `/exec`.
5. Teste: abra essa URL no navegador. Deve aparecer `{"ok":true,"app":"treinos-dashboard"}`.

> **"Qualquer pessoa" é seguro?** É necessário para o site conseguir chamar o script. A API só devolve ou grava treinos
> com a senha certa; sem ela, a resposta é "Senha incorreta". Não escolha "Qualquer pessoa com uma Conta do Google":
> o site não funcionaria.

## Parte 5: Publicar o site

1. Entre em <https://vercel.com/new> com a sua conta do GitHub.
2. Em **Import Git Repository**, encontre `treinos-dashboard` e clique em **Import**. Se ele não aparecer, clique em
   **Adjust GitHub App Permissions** e libere o repositório.
3. O preset **Vite** é detectado sozinho. Não mude nada nele.
4. Abra **Environment Variables** e adicione:

   | Key | Value |
   |---|---|
   | `VITE_API_URL` | a URL que termina em `/exec` |

   Se aparecer **Type**, escolha **Config**. Com **Secret**, a Vercel mostra erro ao editar, por causa do prefixo
   `VITE_`. A URL não é secreta: quem protege os treinos é a senha. Se já criou como Secret, apague a variável e crie
   de novo, porque o tipo não pode ser trocado.

5. Clique em **Deploy** e aguarde. O endereço será algo como `https://treinos-dashboard.vercel.app`.

> Se o site abrir com a faixa **"Modo demo"**, a variável não foi lida. Confira em **Settings → Environment Variables** e
> depois vá em **Deployments → ⋯ → Redeploy**. Uma variável nova só vale depois de um novo deploy.

## Parte 6: Primeira importação

1. No Hevy: **Perfil → Configurações → Exportar e importar dados → Exportar dados** e escolha **treinos**.
2. Guarde o arquivo no celular ou envie para o computador. **Não abra e salve no Excel**: ele muda o formato das datas.
3. Abra o site, digite a senha e, se o aparelho for seu, marque **Lembrar neste aparelho**.
4. Vá em **Importar** e escolha o arquivo. No celular, o botão **Importar CSV** fica no **Início** e em **Ajustes**.
5. Confira a prévia, com treinos novos, atualizados e já existentes, e clique em **Importar**.
6. Se algum exercício estiver sem grupo muscular, clique em **Classificar exercícios** e escolha o grupo.

![Histórico com dados fictícios](img/historico.png)

## Parte 7: Escolher o objetivo

No site, abra **Configurações** (no celular, **Ajustes**) e preencha o cartão **Objetivo**:

1. Escolha hipertrofia, força, emagrecimento ou condicionamento.
2. Diga quantos treinos quer fazer por semana.
3. Desmarque os equipamentos que você não tem.
4. Marque as articulações que prefere poupar. Os exercícios que exigem mais delas não serão sugeridos.
5. Clique em **Salvar objetivo**.

Sem essa escolha, o site usa hipertrofia, 4 treinos por semana e todos os equipamentos. Os **Insights** sobre metas
semanais aparecem com 2 semanas completas de histórico, e os de estagnação, com 5 treinos do mesmo exercício ao longo de 4 semanas.

## Parte 8: Colocar na tela inicial do celular

- **Android (Chrome):** menu **⋮ → Adicionar à tela inicial** (ou **Instalar app**).
- **iPhone (Safari):** botão **Compartilhar → Adicionar à Tela de Início**.

## Parte 9: Lembrete semanal

### Por e-mail

1. No site, abra **Configurações → Lembrete semanal**.
2. Escolha o dia e o horário, digite o e-mail e clique em **Salvar lembrete**.
3. Clique em **Enviar teste** e confira a caixa de entrada e o spam.

O padrão é domingo às 19h, com um segundo aviso na segunda no mesmo horário se você não importar. A mensagem chega até
uma hora depois do horário. Importar até 5 dias antes do lembrete conta como feito na semana.

### Por Telegram (opcional)

Um bot é uma conta automática sua, gratuita. Só quem abrir o link do passo 7 recebe os lembretes.

1. No Telegram, procure **@BotFather** (com o selo de verificado), abra a conversa e toque em **Iniciar**.
2. Envie `/newbot`.
3. Ele pede um nome: por exemplo, `Meus Treinos`.
4. Depois pede um usuário, que precisa ser único e terminar em `bot`: por exemplo, `treinos_1234_bot`.
5. Ele responde com o **token**, um código parecido com `123456:ABC-def`. Copie. **Trate-o como senha:** não o envie a
   ninguém nem o coloque no GitHub.
6. No Apps Script, em **Configurações do projeto → Propriedades do script**, adicione `TELEGRAM_TOKEN` com esse valor e
   salve.
7. No site, recarregue a página, abra **Configurações → Lembrete semanal** e clique em **Conectar Telegram**. Abra o link,
   toque em **Iniciar** no Telegram, volte ao site e clique em **Confirmar conexão**. Isso também salva o dia,
   o horário e o e-mail que estiverem na tela.
8. Clique em **Enviar teste**.

## Parte 10: Backup no GitHub

Uma vez por semana, o script copia os treinos para um repositório **privado** seu. Se o repositório for público, ele se
recusa a enviar.

1. Crie um repositório **privado** no GitHub, com um README, por exemplo `treinos-dados`.
2. Abra <https://github.com/settings/personal-access-tokens/new> para gerar um token com acesso só a ele:

   | Campo | Valor |
   |---|---|
   | Token name | `backup-treinos` |
   | Expiration | o prazo que preferir; quando vencer, será preciso gerar outro |
   | Repository access | **Only select repositories** → `treinos-dados` |
   | Permissions → Repositories | **Contents: Read and write** |

3. Clique em **Generate token** e copie. Ele só aparece uma vez.
4. Nas **Propriedades do script**, adicione e salve:

   | Propriedade | Valor |
   |---|---|
   | `GITHUB_TOKEN` | o token que você copiou |
   | `GITHUB_REPO` | `seu-usuario/treinos-dados` |

5. No site, recarregue a página, abra **Configurações → Backup no GitHub** e clique em **Fazer backup agora**.

Se o backup falhar, por exemplo por token vencido, o erro aparece nessa tela e você recebe um aviso pelos canais do lembrete.

## No dia a dia

No celular, o **Relatório do mês** abre pelo link no alto do **Início**, e as **Calculadoras**, pelo link em **Exercícios**.

Exporte do Hevy e importe no site, idealmente uma vez por semana. O arquivo pode trazer o histórico inteiro: o que já
existe não é duplicado.

- **Corrigir um treino:** corrija no Hevy e importe de novo. Mudanças feitas à mão na planilha são substituídas se o
  mesmo treino vier no próximo CSV.
- **Apagar um treino:** apague no Hevy **e** apague as linhas dele na aba **Séries**. O merge nunca apaga sozinho um
  treino que falta no CSV.

### Montar treinos

A aba **Treinos** já mostra os treinos do seu histórico, com o que você fez na última vez. Eles vão para a planilha quando
você salvar uma mudança ou criar um treino.

- **Novo treino** ou **Editar → + Adicionar exercícios** abre o banco de exercícios. Busque por nome, músculo ou equipamento.
- Se não encontrar, use **Criar exercício**. Enquanto usar o Hevy também, dê **o mesmo nome** que aparece lá, para o histórico
  não se dividir em dois.
- Mudar um treino planejado não altera o que você já fez.

## Backup e recuperação

- **CSVs originais:** pasta **Treinos Dashboard - CSVs originais**, no seu Drive.
- **Repositório de backup:** `treinos.csv` tem o histórico completo. Para restaurar, importe esse arquivo no site. Os
  grupos musculares e as preferências estão em `exercicios.csv` e `configuracoes.csv`: copie as linhas para as abas
  **Exercícios** e **Configurações**, sem mudar o cabeçalho. Os treinos montados estão em `treinos-planejados.csv`, para a aba
  **Treinos planejados**. As versões antigas ficam em **History**, no GitHub.
- **Versões da planilha:** **Arquivo → Histórico de versões → Ver histórico de versões**.
- **Refazer tudo do zero:** apague as linhas da aba **Séries**, menos o cabeçalho, e importe pelo site o CSV mais
  recente. Se ele não tiver o histórico completo, importe todos, do mais antigo para o mais novo.

## Atualizar o script no futuro

Quando uma entrega mudar o `Code.gs`:

1. Copie o arquivo novo do GitHub, cole por cima do antigo no Apps Script e salve.
2. Recarregue a planilha, rode **🏋️ Treinos → Preparar e testar** e aceite as permissões novas, se aparecerem. Faça isso
   **antes** do passo 3: sem as permissões, a versão nova não responde ao site.
3. **Implantar → Gerenciar implantações → lápis (Editar) → Versão: Nova versão → Implantar**.

Não use "Nova implantação": isso criaria outra URL, e o site continuaria na antiga.

## Problemas comuns

| O que aparece | O que fazer |
|---|---|
| **Senha incorreta** | Confira `APP_PASSWORD` nas Propriedades do script. Maiúsculas e minúsculas contam. |
| **APP_PASSWORD não configurada** ou **precisa ter pelo menos 10 caracteres** | Refaça os passos 6 a 8 da Parte 2. |
| **Não consegui falar com a planilha** | Confira a internet, se `VITE_API_URL` termina em `/exec` e se o acesso é **Qualquer pessoa**. |
| **Este não parece ser o CSV de treinos do Hevy** | Você pode ter exportado as medidas. Exporte **treinos**. |
| **Data não reconhecida** | O arquivo foi salvo no Excel. Exporte de novo no Hevy. |
| **O cabeçalho da aba foi alterado** | Deixe o cabeçalho como a mensagem mostra, ou use o histórico de versões. |
| O menu **🏋️ Treinos** não aparece | Recarregue a planilha e confira se o código foi colado e salvo. |
| **O Apps Script está na versão antiga** | Siga a seção "Atualizar o script no futuro", acima. |
| **A verificação automática parou** ou **não foi ligada** | Na planilha, rode **🏋️ Treinos → Preparar e testar**. |
| O lembrete não chega | Use **Enviar teste**. Confira o spam e se o e-mail foi salvo. |
| **O GitHub recusou o GITHUB_TOKEN** | O token venceu ou foi copiado errado. Gere outro (Parte 10) e troque a propriedade. |
| **O valor é obrigatório** ao salvar as Propriedades do script | Apague no **X** as linhas com o valor vazio (`REMINDER_ERROR`, `BACKUP_ERROR` ou `TELEGRAM_CODE`) e salve. |
| Mudei o script e nada mudou | Publique uma **Nova versão** (seção anterior). |
| Esqueci a senha | Troque `APP_PASSWORD` nas Propriedades do script. Vale na hora, sem nova implantação. |
