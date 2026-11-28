---
name: sistemas-checagem-diaria-com-fuso
description: 'Checagem "já fez hoje?" com conversão de fuso errada sobre data guardada em UTC nunca fecha e libera ação repetida · comparar por intervalo do dia local convertido para UTC, com trava de linha na transação'
metadata:
  type: feedback
---

Checagem do tipo "já fez hoje?" que converte o fuso do jeito errado nunca fecha, e a ação de uma vez por dia fica liberada sem limite.

**Por quê:** num sistema da casa, uma ação que devia valer uma vez por dia pôde ser repetida à vontade, com prejuízo que não foi todo recuperado. As colunas de data eram `timestamp` sem fuso, guardando UTC. A consulta aplicava `AT TIME ZONE` do fuso local direto sobre esse valor: o banco entendia o valor como se já fosse hora local e convertia para o lado errado. À noite a data caía no dia seguinte e o "já fez hoje" dava falso. Outra checagem do mesmo sistema nunca teve o problema, porque comparava por intervalo. E como o defeito estava no molde, existia em todos os sistemas nascidos dele.

**Como aplicar:**
- Padrão da casa: calcular o começo e o fim do dia no fuso local, converter os dois para UTC e comparar por intervalo (maior ou igual ao começo, menor que o fim).
- Se a conversão for feita na consulta, são duas: primeiro dizer ao banco que o valor é UTC, depois levar para o fuso local.
- Toda ação de uma vez por dia roda dentro de transação com trava de linha, para duas requisições juntas não passarem as duas.
- A regra vale no servidor. Botão desabilitado na tela não é limite.
- Teste do `qa-regras` e do `qa-concorrencia`: repetir a ação perto da meia-noite local e perto da meia-noite UTC, e com duas requisições ao mesmo tempo.
- Conserto de dado depois de um defeito desses: só com o conserto do código já no ar, em transação e com o sim do dono. Antes disso o erro acumula de novo.
- Defeito achado numa regra do molde é conferido em todo sistema nascido dele ([[molde-fabrica-apps]]).

Ver [[equipe-sistemas]].
