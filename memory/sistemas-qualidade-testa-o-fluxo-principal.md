---
name: sistemas-qualidade-testa-o-fluxo-principal
description: 'Nada vai ao ar sem a Qualidade testar o fluxo principal de ponta a ponta no sistema rodando · fez, testou, validou e só então se fala em publicar; tela de leitura funcionando não prova nada e API certa não é tela certa'
metadata:
  type: feedback
---

Nada vai ao ar sem a Qualidade testar o fluxo principal de ponta a ponta, no sistema rodando. A ordem é fez, a Qualidade testou, validou, e só então se fala em publicar. Tela de leitura funcionando não prova nada.

**Por quê:** num sistema da casa, funções chegavam ao ar "ocas": tela de ação que parecia pronta e nunca chamava a API, login que diferenciava maiúscula no e-mail, link com valor de exemplo do layout, e-mail expondo o endereço do servidor de hospedagem. As telas de leitura funcionavam com dado real e as de ação eram marcador. Num dos casos, três telas de ação nem apareciam: eram rotas filhas de uma página que não tinha onde desenhar a filha. O clique mudava o endereço e a tela não mudava. O teste feito só pela API não pegou.

**Como aplicar:**
- O fluxo principal de cada sistema é escrito em passos no plano da direção, adaptado da prova de fogo do molde (cadastrar, entrar, criar no painel, ver na tela, agir, editar o perfil). Ver `C:\Estudio\molde\README.md`.
- Ordem de confiança: API (conferir o corpo da resposta, não só o código), navegador (clicar e ver qual chamada saiu de fato), banco (o efeito real, sem duplicado).
- API certa não é tela certa. Tem que clicar na tela real, com usuário novo.
- Tela que mostra dado sem chamar o servidor é reprovada.
- O contrato bate: os campos que a tela manda são os que a validação do servidor exige, com o mesmo nome.
- Busca de fumaça antes do teste: tela de ação sem chamada de envio é marcador; valor de exemplo do layout fixo no código é desvio.
- Vale para sistema novo e para mudança em sistema que já roda: testar o que foi mexido e o que depende disso.
- A Qualidade não conserta. Reprova com evidência (passo a passo, trecho da resposta ou da tela, o esperado, quem corrige) e devolve.
- Teste não cria registro que mova dinheiro de verdade nem dispara mensagem para gente real. Em sistema no ar, só leitura.

É a regra 6 do `C:\Estudio\CLAUDE.md` aplicada a sistemas: quem revisa não é quem fez. Ver [[equipe-sistemas]] e [[direcao-revisao-e-uma-ordem-por-vez]].
