---
name: sistemas-agendador-trava-presa-apos-reinicio
description: 'Reinício no meio de uma rotina agendada deixa a trava do withoutOverlapping presa no banco por até 24 h e a rotina para, enquanto as outras seguem · validade proporcional à frequência e schedule:clear-cache no boot'
metadata:
  type: feedback
---

Rotina agendada do Laravel com `withoutOverlapping()` guarda uma trava no banco, na tabela de travas do cache, com validade padrão de 24 horas. Se o container morre no meio da rodada, a trava fica e todas as rodadas seguintes são puladas até ela expirar. As outras rotinas continuam, o que disfarça o problema.

**Por quê:** num sistema da casa, um reinício no meio da rodada deixou a rotina principal parada por horas, e seriam 24 sem intervenção. Reiniciar de novo não resolveu: a trava mora no banco, e o `cache:clear` do boot não limpa a tabela de travas. Na verificação apareceu mais um risco: numa publicação sem queda, dois containers vivem juntos por instantes, e a limpeza de travas do novo pode soltar a rodada em andamento no antigo, que então roda em dobro.

**Como aplicar:**
- Todo `withoutOverlapping` recebe validade em minutos proporcional à frequência (rodada de 15 minutos: 30).
- `php artisan schedule:clear-cache` no boot, antes de subir o agendador. O `start.sh` do molde já faz e o `routes/console.php` traz a regra em comentário ([[molde-fabrica-apps]]).
- Sintoma: uma rotina para logo depois de reinício ou publicação e as outras continuam. Conferir a tabela de travas e soltar só a linha daquela rotina. Em banco no ar, só com o sim do dono.
- Escrever a rotina para recuperar sozinha o que ficou para trás e para nunca aplicar duas vezes a mesma coisa (trava de linha dentro da transação).
- Não publicar nem reiniciar no minuto em que a rotina roda. Uma réplica só do serviço.
- Rodada cujo custo cresce com o número de registros um dia passa do intervalo e começa a pular: filtrar o que venceu antes de travar.
- Teste do `qa-rotinas`: matar o processo no meio de uma rodada e conferir que a seguinte roda.

Ver [[equipe-sistemas]].
