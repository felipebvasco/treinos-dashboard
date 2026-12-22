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

**Por que essas permissões?** O script grava os treinos nesta planilha e guarda uma cópia de cada CSV no seu Drive.

Agora a planilha tem quatro abas:

| Aba | O que guarda |
|---|---|
| **Séries** | uma linha por série: início, treino, exercício, carga, repetições, RPE… |
| **Exercícios** | o grupo muscular e o equipamento de cada exercício |
| **Importações** | o registro de cada CSV enviado, com o link do arquivo original |
| **Configurações** | o objetivo e as preferências que você escolhe no site |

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

5. Clique em **Deploy** e aguarde. O endereço será algo como `https://treinos-dashboard.vercel.app`.

> Se o site abrir com a faixa **"Modo demo"**, a variável não foi lida. Confira em **Settings → Environment Variables** e
> depois vá em **Deployments → ⋯ → Redeploy**. Uma variável nova só vale depois de um novo deploy.

## Parte 6: Primeira importação

1. No Hevy: **Perfil → Configurações → Exportar e importar dados → Exportar dados** e escolha **treinos**.
2. Guarde o arquivo no celular ou envie para o computador. **Não abra e salve no Excel**: ele muda o formato das datas.
3. Abra o site, digite a senha e, se o aparelho for seu, marque **Lembrar neste aparelho**.
4. Vá em **Importar** e escolha o arquivo.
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

## No dia a dia

Exporte do Hevy e importe no site, idealmente uma vez por semana. O arquivo pode trazer o histórico inteiro: o que já
existe não é duplicado. O lembrete semanal automático chega numa próxima etapa.

- **Corrigir um treino:** corrija no Hevy e importe de novo. Mudanças feitas à mão na planilha são substituídas se o
  mesmo treino vier no próximo CSV.
- **Apagar um treino:** apague no Hevy **e** apague as linhas dele na aba **Séries**. O merge nunca apaga sozinho um
  treino que falta no CSV.

## Backup e recuperação

- **CSVs originais:** pasta **Treinos Dashboard - CSVs originais**, no seu Drive.
- **Versões da planilha:** **Arquivo → Histórico de versões → Ver histórico de versões**.
- **Refazer tudo do zero:** apague as linhas da aba **Séries**, menos o cabeçalho, e importe pelo site o CSV mais
  recente. Se ele não tiver o histórico completo, importe todos, do mais antigo para o mais novo.

## Atualizar o script no futuro

Quando uma entrega mudar o `Code.gs`:

1. Copie o arquivo novo do GitHub, cole por cima do antigo no Apps Script e salve.
2. Se a entrega pedir, rode **🏋️ Treinos → Preparar e testar** de novo.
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
| Mudei o script e nada mudou | Publique uma **Nova versão** (seção anterior). |
| Esqueci a senha | Troque `APP_PASSWORD` nas Propriedades do script. Vale na hora, sem nova implantação. |
