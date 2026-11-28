---
name: sistemas-502-que-nao-passa-e-deploys-que-se-cancelam
description: '502 que dura minutos depois de publicar é o sistema quebrando ao iniciar, não o container trocando · e dois disparos de publicação no mesmo serviço se cancelam: um disparo, uma sessão, e esperar'
metadata:
  type: feedback
---

Um container saudável sobe em cerca de um minuto. 502 que dura vários minutos depois de publicar é o processo morrendo ao iniciar, em laço. E dois disparos de publicação no mesmo serviço se cancelam: o segundo mata o build do primeiro.

**Por quê:** num sistema da casa, um 502 foi tratado como "container trocando" enquanto o servidor quebrava no boot por um erro de ordem de declaração no código. Em outro dia, duas sessões publicaram o mesmo serviço ao mesmo tempo e um build cancelou o outro. E um laço que redisparava a publicação a cada poucos segundos matou vários builds seguidos antes do fim: o arquivo novo nunca chegou ao container. O build roda no mesmo servidor que atende os usuários, então rajada de publicações também pesa em quem está usando.

**Como aplicar:**
- 502 além de um minuto: parar de recarregar, abrir o log do container e conferir o commit publicado. Suspeitar de erro de boot (variável faltando, dependência quebrada, erro de sintaxe ou de ordem).
- Uma sessão publica por vez. Combinar antes quem conduz.
- Um disparo, e esperar. Nunca pôr o disparo dentro de laço de nova tentativa. Só redisparar se o build falhou de verdade.
- Agrupar as mudanças e publicar uma vez por rodada. Nada de publicação por ajuste pequeno.
- Arquivo estático novo se confere pelo tipo de conteúdo da resposta, não pelo código 200: caminho que não existe devolve 200 com a página do sistema.
- 502 do próprio painel indica painel sob carga. Esperar e repetir com calma.

É a mesma ideia de [[um-render-por-vez-no-projeto]], aplicada à publicação. Ver [[sistemas-deploy-nao-sobe-no-push]].
