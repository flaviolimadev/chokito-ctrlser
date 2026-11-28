---
name: direcao-leitura-critica-de-quem-nao-montou
description: 'Lição da direção · a checagem automática passou com zero defeito e a leitura do calibrador, de quem não montou, achou 3 graves e 8 médios; estrutura nova de agentes só é dada como pronta depois das duas, e ficha copiada de modelo se lê inteira contra o PC e a casa'
metadata:
  type: feedback
---

Lição de método da direção (interpretação, não palavra do dono). Veio da montagem do escritório de sistemas. A checagem `scripts\checar-escritorio.mjs` deu OK (54 fichas, 54 no elenco, 54 no catálogo). Mesmo assim, a leitura crítica do `calibrador`, que não montou nada, achou 3 defeitos graves e 8 médios.

**Alguns dos achados:**
- Ficha mandando usar banco de dados que o PC não tem.
- Molde imprimindo senha no console.
- Roteiro de teste de invasão mandando alterar dado.
- Revisor respondendo a quem planeja o que ele testa (o `qa-app`, corrigido: volta para a Qualidade e responde ao `fabrica-qa`, ver [[equipe-sistemas]]).
- Fichas antigas roteando para setores que não existem.

**Por quê:** a checagem confere se as peças batem entre si (ficha, elenco e catálogo). Não confere se o que está escrito faz sentido no PC, na casa e nas travas do dono. Checagem verde não quer dizer pronto.

**Como aplicar:**
1. Estrutura nova de agentes (ficha, molde, roteiro, setor) só é dada como pronta depois de duas coisas: a checagem automática e a leitura de quem não montou (o `calibrador`, ou a direção com olho novo, com a ficha inteira na mão).
2. Ficha copiada de modelo se lê inteira, linha por linha, contra o que o PC e a casa realmente têm: banco, ferramentas, setores que existem, travas do dono.
3. Quem revisa não responde a quem planeja o que ele testa.
4. O que o molde imprime e o que um roteiro manda alterar vai para a leitura, não para a checagem.

Ligado a [[criar-setor-novo]], [[equipe-sistemas]], [[estrutura-escritorio]] e [[direcao-revisao-e-uma-ordem-por-vez]].
