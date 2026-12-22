# 003 · Automação: lembrete semanal e backup

## O que foi pedido

- Lembrete semanal para enviar o CSV, por **e-mail e Telegram**, com contato configurável.
- Domingo às 19h. Se não houver importação, um **segundo lembrete na segunda-feira**.
- Backup semanal num repositório **privado** do GitHub.

## O que foi feito

| Combinado | Onde está |
|---|---|
| Dia, horário, segundo lembrete e contatos no site | **Configurações → Lembrete semanal**, `src/views/automation.js` |
| Quando enviar | `dueReminder_` em `apps-script/Code.gs` |
| Conexão do Telegram por link com código | `telegramLink_` e `telegramConfirm_` |
| Backup semanal e botão **Fazer backup agora** | `backup_` e `weeklyBackup_` |
| Guia: criar o bot e o token do GitHub | [partes 9 e 10](guia/GUIA-DE-SETUP.md) |

## Decisões

- **Um gatilho de hora em hora.** Ele confere o horário escolhido no site, então mudá-lo não exige mexer no Google. Em
  troca, o lembrete pode chegar até uma hora depois.
- **O que conta como "já importou na semana":** uma importação feita até 5 dias antes do lembrete, ou depois dele. Sem esse
  limite, quem importasse na segunda, depois do segundo aviso, ficaria sem o lembrete do domingo seguinte.
- **Um canal com erro não impede o outro**, e o que falhou é tentado de novo nas 4 horas seguintes, sem repetir o que chegou.
- **As mensagens não levam dados de treino**, só a data da última importação.
- **Tokens ficam só nas Propriedades do script.** O site sabe apenas se eles existem.
- **O backup se recusa a gravar num repositório público**, e só grava os arquivos que mudaram.
- **`treinos.csv` usa o formato do Hevy**, para restaurar pelo próprio site. O e-mail do lembrete não vai para o backup.

## O que o usuário precisa fazer

O `Code.gs` mudou e pede permissões novas. **Nesta ordem:**

1. Cole o `Code.gs` novo e salve.
2. Recarregue a planilha, rode **🏋️ Treinos → Preparar e testar** e aceite as permissões.
3. **Implantar → Gerenciar implantações → lápis → Nova versão → Implantar**.
4. Siga as partes 9 e 10 do guia.

## Como testar

```bash
npm test
npm run build
```

`node scripts/fake-api.js` simula também o Telegram e o GitHub, sem enviar nada.

**Não testado:** envio real de e-mail e Telegram, gravação real no GitHub e o gatilho do Google.

## Revisão neutra

_Pendente._
