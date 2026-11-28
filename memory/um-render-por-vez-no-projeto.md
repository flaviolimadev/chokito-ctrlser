---
name: um-render-por-vez-no-projeto
description: 'Um projeto, um render por vez: ninguém roda comando de montagem no projeto enquanto outro render está em curso · um caso custou um render de 14 min'
metadata:
  type: feedback
---

Num caso real, durante o render da direção, a animadora rodou a montagem de dados várias vezes (comando do motor de criação, que não vem neste kit). Esse comando reescreve a camada de texto do projeto. A camada de texto saiu com cartões antigos e um `.sig` que parecia válido. Custou um render de 14 min e uma revisão começada à toa. A causa foi uma troca de sessão: o agente continuou rodando na sessão de origem.

**Por quê:** o render lê arquivos que outro comando está trocando. O resultado parece bom, e só a comparação com o entregue mostra o erro.

**Como aplicar:**
- Antes de renderizar, esperar o relatório final de quem está editando o projeto. Uma sessão mexe no projeto por vez.
- No começo do render, guardar cópia do plano de edição; no fim, comparar (`cmp`). Diferença sem motivo, refazer.
- Se alguém rodou o `--so-dados` no meio, apagar `trabalho\overlay.sig` e renderizar de novo.
- Ao trocar de sessão no meio de um trabalho, dizer ao agente novo qual sessão está viva antes de qualquer comando.

Vale para o motor de vídeo (`app\`), que não vem neste kit. Ver [[rerender-compara-com-o-entregue]].
