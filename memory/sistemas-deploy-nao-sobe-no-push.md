---
name: sistemas-deploy-nao-sobe-no-push
description: 'Publicar um sistema não acontece no envio ao repositório · é uma chamada à API do painel de hospedagem (ou o botão dele), só HTTP 200 confirma o disparo e só o commit servido prova que subiu'
metadata:
  type: feedback
---

Em painel de hospedagem com publicação automática desligada, enviar o código ao repositório não publica nada. Publicar é uma chamada à API do painel, ou o botão dele. Só conta como feito com HTTP 200 no disparo e com a prova de que o commit certo está sendo servido.

**Por quê:** num sistema da casa, uma sessão esperou mais de uma hora por uma publicação automática que não existia. Em outras vezes a chamada voltou 400 ou 502 e foi lida como "disparou": nada subiu, e a função "não funcionava" com o código certo no repositório. Em outra, o commit ficou só no PC: o painel constrói a partir do repositório remoto, reconstruiu o código antigo e a função foi anunciada no ar sem estar.

**Como aplicar:**
- Tudo abaixo vem depois do sim do dono para aquela publicação ([[equipe-sistemas]]).
- Ordem: commit, envio ao remoto, conferência do commit no remoto, disparo, prova.
- Só HTTP 200 confirma o disparo. Qualquer resposta de 400 para cima, inclusive 502, quer dizer que não construiu.
- 400 com mensagem de build é build quebrado, não chamada errada. O erro de verdade está no log de implantação do painel.
- A chamada pode segurar a conexão até o build acabar. Demora não é falha.
- Prova de que subiu: o commit que o painel informa para o serviço é o mesmo do envio, ou um texto novo do código aparece no pacote de tela servido. Mudança só de backend não deixa marca visível: vale o teste funcional do que mudou.
- Serviço que foi parado de propósito continua parado depois de publicar. Ligar de novo e conferir.
- Build que morre em um ou dois segundos costuma ser o `package-lock.json` fora de sincronia: o `npm ci` recusa em vez de consertar. Não é código.
- Se a trava de permissão da sessão negar o disparo, não reescrever o comando para passar. Pedir ao dono que publique pelo painel.

Ver [[sistemas-502-que-nao-passa-e-deploys-que-se-cancelam]] e [[sistemas-git-add-por-caminho]].
