---
name: sistemas-numero-da-tela-sai-da-fonte-da-regra
description: 'Todo número que a tela mostra sai da mesma fonte que a regra do servidor usa · a tela exibe, não recalcula; conta refeita na tela e lista de tipos repetida divergem em centavos e o usuário confere'
metadata:
  type: feedback
---

Todo número que a tela mostra ao usuário sai da mesma fonte que a regra do servidor usa. A tela exibe, não recalcula. Se ela precisa multiplicar, somar ou filtrar por uma lista de tipos para chegar ao número, vai divergir do servidor: é questão de um arredondamento ou de alguém acrescentar um tipo novo.

**Por quê:** num sistema da casa, três casos na mesma semana. Um cartão refazia um total multiplicando um valor já arredondado e mostrava centavos a mais do que o servidor aplicava de fato. Um "total" somava uma lista de tipos de lançamento diferente da lista do "hoje", e o de hoje aparecia maior que o total. E uma vitrine tinha valores fixos no código da tela enquanto a configuração do servidor já era outra. Divergência de centavos parece pouco, mas o usuário confere e reclama.

**Como aplicar:**
- Onde a tela multiplica, soma ou filtra para chegar a um número, perguntar "quem aplica isso no servidor?" e usar a coluna ou a constante que o servidor lê.
- Lista de tipos mora num lugar só, uma constante no modelo, usada por todo controlador.
- Cartão "hoje" e cartão "total" nunca com listas diferentes. Se divergem, um dos dois está errado.
- Nenhum preço, limite, prazo ou quantidade escrito no código da tela. Vem da API.
- Vale para qualquer número de regra: preço, estoque, cota, prazo, contagem.
- Teste do `qa-compra` e do `qa-regras`: comparar o número da tela com o que o banco guarda depois da ação.

É parente da regra 4 do `C:\Estudio\CLAUDE.md` (não inventar dado). Ver [[sistemas-layout-aprovado-entra-como-veio]] e [[sistemas-qualidade-testa-o-fluxo-principal]].
