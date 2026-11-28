---
name: sistemas-ip-real-atras-da-cdn
description: 'Atrás de uma CDN o sistema enxerga o IP da borda, e todo limite por IP vira um balde só para todos os visitantes · a CDN repassa o IP real num cabeçalho próprio, o middleware do molde lê, e os limitadores têm nome'
metadata:
  type: feedback
---

Atrás de uma CDN, o sistema enxerga o IP da borda, não o do visitante. Todo limite por IP (cadastro, login, listas) vira um balde só, dividido entre todos que chegam pelo mesmo ponto da CDN.

**Por quê:** num sistema da casa, depois de entrar atrás da CDN, quem errava o cadastro e tentava de novo recebia "muitas tentativas" por vários minutos: o limite por IP estava sendo gasto por todos os usuários juntos. O sinal estava no banco: o número de IPs distintos de cadastro por dia tinha caído de centenas para poucas dezenas. O proxy da hospedagem descartava os cabeçalhos de IP que a CDN mandava; só um cabeçalho com nome próprio atravessava. No caminho apareceram duas armadilhas: a CDN recusava nome de cabeçalho com o prefixo reservado dela, e o cabeçalho pode ser forjado por quem bate direto na origem.

**Como aplicar:**
- Na CDN, uma regra de borda que adiciona um cabeçalho próprio com o IP do visitante. O molde lê `X-Visitor-IP`. Mexer em regra de CDN no ar só com o sim do dono ([[equipe-sistemas]]).
- No sistema, um middleware no topo da pilha copia esse cabeçalho para o endereço da requisição e descarta `X-Forwarded-For` forjado. O molde traz (`RealIpBehindCdn`), e sem o cabeçalho nada muda ([[molde-fabrica-apps]]).
- Limitadores com nome, por IP mais conta, com um teto mais largo por IP. Nunca `throttle:N,M` simples em cadastro e login. O molde traz `throttle:cadastro` e `throttle:login`.
- O cabeçalho é forjável. Por isso o molde mantém também um teto amarrado ao IP de quem abriu a conexão: forjar nunca dá mais folga do que não mandar nada. Fecha de vez quando a origem só aceita conexão vinda da CDN, trabalho do `seg-origem`.
- Não colocar segredo em regra de borda.
- Sintoma para reconhecer: poucos IPs distintos para muitos cadastros, e erro 429 em quem só errou a senha.
- Teste do `qa-login` e do `qa-cadastro`: mandar uma requisição inválida e ler os cabeçalhos de limite da resposta; repetir com outra conta e conferir que o balde é outro.
