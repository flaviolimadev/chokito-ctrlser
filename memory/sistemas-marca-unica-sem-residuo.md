---
name: sistemas-marca-unica-sem-residuo
description: 'Título, descrições, ícones, textos e endereços de um sistema são só dele · zero resíduo do molde, do Catálogo de exemplo ou de outro projeto, e nenhuma URL fixa no código; busca de resíduo antes da Qualidade'
metadata:
  type: feedback
---

Título, descrições (da página e de compartilhamento), ícones, nome nas telas, e-mails e textos de um sistema são só dele. Zero resíduo do molde, do Catálogo de exemplo ou de outro projeto.

**Por quê:** num sistema da casa, o sistema saiu do molde com o arquivo de marca ainda apontando para a logo e o nome de outro projeto, com imagens e logos de terceiros na pasta pública, com o ícone do molde e com as descrições no texto padrão do molde. O dono cobrou como regra para todo projeto. Em outro caso, um link e o endereço de outro projeto estavam fixos no código do backend.

**Como aplicar:**
- A marca vem das variáveis `BRAND_*` e do `config/brand.php` do molde. Trocar de fato, incluindo `APP_NAME` ([[molde-fabrica-apps]]).
- Trocar o ícone, em todos os formatos e nas marcações da página, e a imagem de compartilhamento.
- Apagar da pasta pública e dos recursos os arquivos que são de outro projeto.
- Toda URL vem da base do `.env` (no servidor, `config('app.url')`, `url()` e `route()`; na tela, a origem da janela ou o que a API devolve). Nenhum endereço fixo no código.
- O endereço do servidor de hospedagem nunca aparece em e-mail, link ou imagem de compartilhamento.
- Texto próprio para cada sistema. Não reaproveitar descrição de outro.
- Busca de resíduo antes de mandar à Qualidade: os nomes do molde ("Seu App", "Catálogo"), nomes de outros projetos da casa, valores de exemplo do layout e endereços fixos. Qualquer achado é desvio. Dono: `fabrica-fidelidade`.
- Nome, slogan e descrição que não estão na memória nem no material: pergunta ao dono (regra 4 do `C:\Estudio\CLAUDE.md`).

Ver [[sistemas-layout-aprovado-entra-como-veio]] e [[equipe-sistemas]].
