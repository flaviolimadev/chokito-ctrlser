---
name: pesquisa
description: 'Setor Pesquisa do escritório · pesquisa de virais sem API e análise de estilo de edição quadro a quadro'
metadata:
  type: reference
---

Setor **Pesquisa**, criado pelo fluxo de [[criar-setor-novo]] porque o trabalho existia e o modelo não trazia o setor montado.

- `pesquisa-virais` (Marina Couto, líder, arte `vaga-01`): o que viralizou no último mês num tema, pelo **outlier score** (visualizações ÷ mediana dos 30 últimos vídeos do canal). Sem chave de API. Relatório em `docs\pesquisa-virais-<tema>-<data>.md`.
- `pesquisa-estilo` (Otávio Mendes, arte `vaga-02`): mede um estilo de edição a partir de vídeos de referência (cortes, enquadramento, legenda, câmera, som) e escreve o guia, em `docs\`.

Regra do setor: copiar o estilo e a estrutura, nunca o conteúdo, o bordão ou a marca do criador.

**Levantamento grande em paralelo:** dividir o levantamento entre agentes, cada um com o seu arquivo de saída (por exemplo `dados\parte_01.json` e `dados\parte_02.json`). Regra: se o arquivo já existe, não baixar de novo. Cada um tem o seu arquivo para não escrever no mesmo lugar. Lojas e sites limitam o acesso em massa (erro 429 e 403): a saída costuma ser o sitemap e o endereço direto da imagem.

Ver [[estrutura-escritorio]].
