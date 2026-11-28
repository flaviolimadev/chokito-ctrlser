---
name: sistemas-git-add-por-caminho
description: 'git add em tudo leva arquivo grande solto para o commit, o remoto recusa o envio inteiro e a publicação segue no código antigo em silêncio · adicionar por caminho, conferir o commit no remoto e a caixa do caminho no Windows'
metadata:
  type: feedback
---

`git add -A` e `git add .` levam para o commit tudo que está solto na pasta. Com um arquivo grande no meio, o repositório remoto recusa o envio inteiro, e a publicação continua construindo o código antigo sem avisar ninguém.

**Por quê:** num sistema da casa, mudanças de código "não apareciam no ar" por horas. Um `git add -A` tinha levado vídeos da equipe de criação, com mais de 100 MB cada, que estavam soltos na pasta. O remoto recusou o envio, o painel continuou construindo o commit antigo e a migration nova nunca rodou. Para piorar, o envio rodou em segundo plano e o aviso dizia que tinha terminado sem erro: o código de saída era do invólucro, não do envio. Em outro caso, num disco que não diferencia maiúscula de minúscula, um `git add` com a caixa do caminho errada não adicionou o arquivo e o commit saiu pela metade.

**Como aplicar:**
- Adicionar por caminho explícito, arquivo a arquivo. Aqui pesa mais: o estúdio produz vídeo e imagem pesados ao lado do código.
- Depois de um envio, conferir o commit no remoto (`git ls-remote`) ou ler a saída inteira do envio. "Terminou sem erro" de comando em segundo plano não prova.
- O Windows daqui não diferencia caixa em caminho e o git diferencia. Conferir o caminho exato com `git ls-files` e olhar o `git status` antes do commit.
- "A publicação não aplica", conferir nesta ordem: o commit do remoto é o meu? O commit que o painel informa para o serviço é o meu? O que diz a saída completa do envio?
- Conserto sem perder o trabalho dos outros: voltar o ponteiro para o commit do remoto preservando os arquivos da pasta e refazer o commit só com os caminhos certos.
- Commit local faz parte do trabalho e não pede sim: ao fim de cada trabalho, commit só dos caminhos conferidos, no repositório do próprio sistema, depois de o dono autorizar isso uma vez (regra 9 do `CLAUDE.md`). Criar repositório remoto e enviar para fora pedem o sim dele para aquele projeto.

Ver [[sistemas-deploy-nao-sobe-no-push]].
