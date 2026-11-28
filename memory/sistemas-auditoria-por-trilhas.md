---
name: sistemas-auditoria-por-trilhas
description: 'Método para "analise tudo e deixe sem defeito": auditoria só de leitura com uma dimensão por auditor, um cético por achado, correção em trilhas por dono de arquivo e regressão com olhos novos'
metadata:
  type: feedback
---

Para pedido do tipo "analise tudo e deixe sem defeito", o que funciona é encadear quatro rodadas curtas, com a direção no meio de cada uma: auditoria só de leitura, cético, correção em trilhas e regressão.

**Por quê:** numa auditoria completa anterior, esse encadeamento levou dezenas de achados a nenhum crítico. Um agente só para "corrigir tudo" estoura o tempo ([[sistemas-subagente-cortado-aos-3-minutos]]). Agentes em paralelo editando o mesmo arquivo, ou construindo na mesma pasta de saída, se atropelam.

**Como aplicar:**
1. **Auditoria só de leitura.** Um auditor por dimensão: fluxo principal, fluxos secundários, visual no celular, visual em tela larga, código da tela, código do servidor, desempenho, uso no ritmo real, produção. Cada achado com identificador, área, gravidade, evidência, como reproduzir, correção proposta e arquivos.
2. **Cético.** Outro agente tenta refutar cada achado. Veredito: confirmado, refutado, duplicado ou decisão do dono. Corta achismo e separa o que é decisão de produto.
3. **Correção em trilhas por dono de arquivo.** Cada arquivo tem um dono só. Lotes pequenos e em sequência (até 8 achados por agente), lidos de um arquivo em disco. Pendência entre trilhas volta no relato e a direção fecha na integração.
4. **Regressão.** Auditores novos e leitura do diff; segunda rodada de correção; conferência final da direção.

Antes de começar:
- Build isolado e porta própria por agente. Dentro das trilhas ninguém roda o build comum, nem git, nem encerra processo dos outros.
- Ferramenta pronta para tarefa repetitiva: o agente só decide e olha.
- Achado visual só vale com a captura olhada.
- A direção confere pessoalmente as telas principais antes de qualquer publicação, e a publicação segue as travas de [[equipe-sistemas]].
- Aqui quem distribui cada rodada é a sessão principal: subagente não chama subagente.

Ver [[sistemas-qualidade-testa-o-fluxo-principal]].
