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
- **Um canal com erro não impede o outro**, e o que falhou é tentado de novo nas 4 horas seguintes, sem repetir o que chegou. Se
  o Google ficar mais que isso sem rodar o gatilho, aquele aviso se perde.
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

Um agente sem contexto prévio (modelo Sonnet) recebeu o pedido, o combinado e o código. Ele simulou 60 semanas hora a
hora e restaurou o histórico a partir do backup, com resultado idêntico.

**APROVADO COM RESSALVAS**, sem bloqueantes. As correções foram feitas em seguida, com testes, e não passaram por uma
segunda rodada:

| Gravidade | Ressalva | O que foi feito |
|---|---|---|
| Importante | A tela e os READMEs diziam "já importou na semana", mas a regra são 5 dias | Textos corrigidos |
| Importante | Conectar o Telegram apagava o que estava digitado e não salvo | Confirmar a conexão também salva o formulário |
| Menor | Mudar o horário depois do envio mandava outro lembrete no mesmo dia | Só a data identifica o lembrete |
| Menor | Um erro antigo continuava na tela | Some ao salvar o lembrete ou quando o teste dá certo |
| Menor | Falha ao ler a planilha no backup não aparecia na tela | Passa a aparecer |
| Menor | Testes de envio sem limite | Um por minuto |
| Menor | READMEs incompletos | Diagrama, configuração e privacidade atualizados |
| Menor | Sem nenhum contato salvo, a tela não avisava | Aviso adicionado |
| Menor | Quem só usa Telegram ficava sem o link do site | O link é salvo na conexão |
| Menor | O guia não dizia como restaurar grupos e preferências | Explicado |
| Menor | Gatilho parado por mais de 4 horas perde o aviso | Mantido e documentado acima |
| Suspeita | Backup poderia falhar com `treinos.csv` acima de 1 MB | O script lista a pasta, sem baixar os arquivos |
| Suspeita | O celular pode recarregar o site ao voltar do Telegram | O botão de confirmar reaparece |
