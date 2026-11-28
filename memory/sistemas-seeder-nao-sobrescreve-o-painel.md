---
name: sistemas-seeder-nao-sobrescreve-o-painel
description: 'Seeder que roda a cada publicação e faz update apaga o que o administrador editou pelo painel · dado configurável só é inserido quando ainda não existe; o molde já faz assim'
metadata:
  type: feedback
---

Seeder que roda no boot, a cada publicação, e regrava um dado configurável desfaz o que o administrador editou pelo painel. O painel é a fonte da verdade: seeder só insere o que ainda não existe.

**Por quê:** num sistema da casa, um seeder rodava a cada subida com um valor fixo no código, que ainda por cima era de outra marca, e regravava o registro principal. O dono trocava o valor pelo painel e ele voltava sozinho na publicação seguinte. Dois agravantes atrasaram o diagnóstico: a tela lia o dado de uma tabela diferente da que o painel editava, e havia cache de alguns minutos na resposta.

**Como aplicar:**
- Seeder de dado configurável (links, textos, configurações): inserir só se a tabela ou a chave estiver vazia. Nunca update do que já existe.
- O molde já faz assim e não é para desfazer: o administrador só é criado se o e-mail não existir, a senha nunca é regravada, as configurações usam `firstOrCreate` e o Catálogo de exemplo entra uma vez só, com marcador ([[molde-fabrica-apps]]).
- "Mudei no painel e não foi", conferir nesta ordem: algum seeder do boot regrava esse dado? A tela lê da mesma tabela que o painel edita? Há cache segurando a resposta?
- Nenhum valor de outra marca dentro de seeder ([[sistemas-marca-unica-sem-residuo]]).
- Teste do `qa-rotinas` ou do `fabrica-qa`: editar um dado pelo painel, reiniciar o sistema e conferir que o dado ficou.
