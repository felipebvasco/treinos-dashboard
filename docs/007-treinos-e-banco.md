# 007 · Treinos planejados e banco de exercícios (etapa 5b)

## O que foi pedido

- Uma aba para os treinos (push, pull, upper, legs) e um lugar para criar novos.
- Adicionar exercícios que não estão na planilha, puxando de um banco de exercícios.
- Imagens nos cartões de exercício. Aprovado: desenho do músculo em todos, com foto própria opcional.
- Na barra do celular, **Treinos** no lugar de **Importar**, que passa a abrir pelo Início e por Ajustes.

## O que foi feito

- **Aba Treinos**: montada a partir do histórico, com o treino mais recente de cada nome nas últimas 8 semanas. Dá para criar,
  editar, reordenar, duplicar e apagar, com séries, repetições, descanso e observações.
- **Banco de exercícios**: mais de 300, em português, com busca por nome (também em inglês), músculo e equipamento.
- **Criar, corrigir e apagar exercícios**: nome, grupo, equipamento e o que anotar em cada série. O site avisa quando já existe
  um igual ou parecido. Só dá para apagar um exercício sem histórico e fora dos treinos.
- **Desenho do músculo** nos cartões, na escolha de exercícios e nos treinos, com os músculos que ajudam em tom mais fraco.

## Decisões

- **Fotos do banco público não são usadas.** O próprio projeto avisa que não garante a origem delas.
- **Nomes do Hevy mantidos** nos exercícios que o site já conhecia. Os outros foram traduzidos por nós e podem ser diferentes
  dos do Hevy: por isso o aviso de nome parecido e os exercícios do usuário aparecerem primeiro.
- **O nome de um exercício não muda depois de criado**, porque é ele que liga o exercício ao histórico.
- **Os treinos do histórico só vão para a planilha na primeira gravação.** Até lá, acompanham o histórico.
- **Edição não salva** sobrevive à troca de aba do site e avisa antes de fechar a página, mas não a um fechamento forçado.
- **A aba Exercícios ganhou a coluna Tipo**, criada sozinha. Se já houver algo nessa coluna, o site avisa e não grava.

## Fora desta entrega

- **Fotos próprias** nos exercícios: próxima entrega, porque dependem de envio e leitura de arquivos no Drive.
- **Instruções de execução**: o banco tem, mas em inglês.
- **Começar treino** (5c), que vai usar os treinos, o descanso e o tipo definidos aqui.

## O que o usuário precisa fazer

O `Code.gs` mudou. Depois do merge, siga "Atualizar o script no futuro" no [guia](guia/GUIA-DE-SETUP.md): colar, rodar
**Preparar e testar** e publicar uma **Nova versão**. Até lá, a aba Treinos aparece, mas não salva.

## Revisão neutra

Um agente sem contexto prévio (modelo Sonnet) testou a entrega em duas rodadas.

**Primeira rodada: REPROVADO.** Tudo foi corrigido, com testes:

| Gravidade | Problema | O que foi feito |
|---|---|---|
| Alta | Enter ou "Buscar" na janela de exercícios salvava o treino pela metade | A janela ficou fora do formulário, e Enter num campo não salva |
| Alta | Abrir outro treino descartava a edição sem perguntar | Pede confirmação |
| Média | Um grupo digitado à mão na planilha impedia salvar qualquer treino | O grupo inválido é ignorado |
| Média | Nome do Hevy com espaço duplo virava outro exercício | O nome é preservado |
| Baixa | Nomes que se confundem, equipamento em inglês, cortes em 320 px, busca imprecisa e foco perdido | Corrigidos |

**Segunda rodada: APROVADO COM RESSALVAS.** Os nove pontos foram confirmados. As duas ressalvas novas foram corrigidas em seguida e
não passaram por uma terceira rodada: erro ao criar exercício escondido atrás da janela, e buscas como "pull up" sem resultado.
