# 004 · Correção: propriedades vazias no Apps Script

**Problema, relatado no uso real:** a tela **Propriedades do script** mostrava `REMINDER_ERROR` sem valor, com "O valor é
obrigatório", o que atrapalha salvar outras propriedades, como os tokens.

**Causa:** o script gravava texto vazio para dizer "sem erro".

**Correção:** agora ele apaga a propriedade. **Preparar e testar** também limpa as vazias da versão anterior.

O guia passou a explicar esse erro e a escolha do tipo **Config** para a `VITE_API_URL` na Vercel.

**Depois do merge:** cole o `Code.gs` novo, rode **Preparar e testar** e publique uma **Nova versão**. Quem já apagou as
linhas vazias pelo **X** pode continuar usando, mas elas podem voltar até a atualização.

## Revisão neutra

**APROVADO**, sem problemas (modelo Sonnet). O revisor confirmou que o teste novo falha com o script anterior. A sugestão
opcional dele, explicar no guia o que fazer com uma variável já criada como Secret, foi incluída em seguida.
