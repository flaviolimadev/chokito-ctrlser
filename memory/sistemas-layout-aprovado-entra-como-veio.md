---
name: sistemas-layout-aprovado-entra-como-veio
description: 'Layout aprovado entra no sistema como veio: telas copiadas, só a fonte dos dados muda, por um adaptador · recolorir as telas do molde não serve; e confirmar que a tela editada é a rota viva, não código órfão'
metadata:
  type: feedback
---

Layout aprovado entra no sistema como veio. As telas são copiadas quase ao pé da letra e só a fonte dos dados muda, por meio de um adaptador. Recolorir as telas do molde para "parecer" o layout não serve.

**Por quê:** num sistema da casa, a primeira tentativa manteve a estrutura do molde e trocou as cores. Ficou "totalmente diferente" do layout, faltando coisas e imagens, e o dono reclamou. A segunda copiou as telas do layout e criou um adaptador com a mesma interface dos dados de exemplo do layout, alimentado pela API real. Deu certo. Uma armadilha veio junto: os componentes antigos do molde ficam órfãos, ninguém mais os importa, e editar um deles não muda nada na tela, embora o build passe.

**Como aplicar:**
- Antes de começar, conferir se o layout e o molde usam a mesma base (versão do Tailwind, roteador, biblioteca de componentes). Diferença de base vira tarefa de tradução, dita no plano da direção.
- Trazer a folha de estilos do layout inteira, com os tokens de cor e as animações.
- Copiar componentes e telas como vieram. Ajustar só importações, proteção de rota e cabeçalho da página.
- Adaptador: mesma interface dos dados de exemplo do layout, alimentada pelas consultas e ações reais. A tela não sabe que o dado é real.
- Imagem hospedada na ferramenta de prototipagem não vem no repositório: marcador local do mesmo tamanho e pedido do original ao dono.
- Prova de fidelidade: comparar a tela trazida com a do layout. Só importações, proteção e dados podem diferir. Quem confere é o `fabrica-fidelidade`.
- Antes de editar uma tela, confirmar que é a rota viva: alguém importa esse arquivo? Depois do build, buscar um texto novo no pacote gerado. Não achou, a edição caiu em código morto.
- O layout pede backend que não existe: parar e perguntar ao dono.
- Abrir o sistema rodando no navegador. Build que passa não é tela conferida.

Interpretação de quem escreve: layout que chega como prancha de design, não tem componente para copiar. Vale a mesma régua de fidelidade, medida tela a tela.

Ver [[sistemas-marca-unica-sem-residuo]] e [[equipe-sistemas]].
