---
name: sistemas-limitador-de-requisicao-com-nome
description: 'Dois limites de requisição sem nome dividem o mesmo contador por usuário · num sistema da casa, 19 leituras e depois um pedido davam "muitas tentativas"; todo limite ganha nome e chave própria; achado pela Qualidade'
metadata:
  type: feedback
---

No Laravel, `throttle:60,1` no grupo e `throttle:20,1` numa rota, os dois sem nome, caem no mesmo contador por usuário. Cada chamada da rota conta duas vezes, e as leituras da tela gastam o limite da ação.

**Por quê:** num sistema da casa, com a tela atualizando sozinha a cada 6 segundos, o usuário clicava em "Criar" e recebia "Muitas tentativas". Os 148 testes automáticos passavam. Quem achou foi o `fabrica-qa`, na prova de fogo, fazendo 19 leituras e depois um pedido no mesmo minuto. Reprovou o sistema por esse defeito só.

**Como aplicar:**
- Todo limite de requisição é um limitador com nome e chave própria (por usuário ou por IP), declarado num lugar só. Nada de `throttle:N,M` solto em rota.
- Tela que consulta o servidor sozinha entra na conta: o limite de leitura tem de comportar a consulta periódica.
- A Qualidade testa o limite misturando leitura e ação, não só repetindo a ação.
- Vale para o molde: a correção ainda precisa ser levada para `C:\Estudio\molde`.

Ver [[sistemas-qualidade-testa-o-fluxo-principal]] e [[sistemas-ip-real-atras-da-cdn]].
