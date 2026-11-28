---
name: sistemas-subagente-cortado-aos-3-minutos
description: 'Em fluxo com vários agentes, subagente que passa uns 3 minutos pensando num turno sem agir é cortado e recomeça do zero, em laço · dividir a tarefa em etapas curtas, com um objetivo cada; medido na ferramenta de workflow, não conferido neste escritório'
metadata:
  type: feedback
---

Em fluxo com vários agentes, um subagente que passa cerca de 3 minutos num único turno pensando, sem agir, é cortado. O fluxo sobe outro agente do zero com o mesmo pedido, que relê tudo e morre no mesmo ponto.

**Por quê:** numa integração anterior, isso aconteceu cinco vezes seguidas. O relatório de estado dizia "trabalhando" e nada saía do lugar; só o horário da última linha da transcrição mostrava o corte. Trocar de modelo não resolveu. A causa era a tarefa grande demais para um agente só (integrar tudo, testar pela API, testar no navegador e medir desempenho), que o levava a planejar tudo de cabeça ou a escrever um arquivo enorme num turno. Comando demorado não é cortado; raciocínio sem ação é.

**Como aplicar:**
- Dividir em etapas curtas e em sequência, cada uma com um objetivo e retorno de até 25 linhas.
- Escrever no brief: passos curtos; rode um comando, leia, decida; não planeje tudo antes de agir; não escreva arquivo gigante de uma vez.
- Dizer ao agente o que já existe para reaproveitar (scripts, achados anteriores).
- Sinal de corte: a transcrição do agente parada há uns 3 minutos e um novo começo no registro do fluxo. Parar, refazer a divisão e retomar.

Observação de quem escreve: o caso foi medido na ferramenta de workflow do Claude Code. Não foi conferido se o mesmo corte vale para subagente comum neste escritório. A divisão em etapas curtas vale de qualquer jeito ([[direcao-revisao-e-uma-ordem-por-vez]]).

Ver [[sistemas-auditoria-por-trilhas]].
