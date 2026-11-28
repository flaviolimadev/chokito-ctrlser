---
name: criar-setor-novo
description: 'Fluxo do RH para criar um setor novo no escritório (ficha, catálogo, sala, arte em pixel, memória e checagem) conforme o projeto cresce; o passo a passo operacional está na skill /novo-setor'
metadata:
  type: reference
---

O escritório cresce criando setores. O passo a passo operacional é a skill `/novo-setor` (papel do RH). O fluxo:

1. **Definir o setor**: chave, nome, descrição, cor e sala. Entra em `escritorio/estado/elenco.json`, em `setores`, e na hierarquia de `catalogo/catalog.json`.
2. **Recrutar os agentes**: para cada papel, um trio que anda junto. O arquivo `.claude\agents\<chave>.md` (papel, escopo e ferramentas declaradas), a ficha em `elenco.json`, em `agentes`, com os 17 campos, e a entrada no `catalogo/catalog.json`. A chave é a mesma nos três lugares.
3. **Reservar a sala e a arte**: pegar a próxima vaga livre dos pools do `elenco.json`: `vagas` (9 livres, vaga-17 a 25) e `salas_vagas` (6 livres, sala-vaga-03 a 08). A arte em pixel já existe em `escritorio/dashboard/public/arte-pixel`. Arte de sala com nome próprio, se a função bater, entra sem gerar nada novo.
4. **Registrar na memória**: criar `memory/<setor>.md` descrevendo o setor e seus papéis, e indexar no `MEMORY.md`.
5. **Checar**: rodar `node scripts/checar-escritorio.mjs`. Ele confere se fichas, elenco e catálogo batem (no kit novo: 54 fichas, 54 no elenco e 54 no catálogo). Checagem verde não é pronto: falta a leitura de quem não montou, com a ficha inteira contra o PC e a casa ([[direcao-leitura-critica-de-quem-nao-montou]]).
6. **Aparecer na cena**: com o elenco e o catálogo atualizados, o setor aparece na cena em `http://localhost:4178`.

O setor Pesquisa serve de exemplo de setor pequeno ([[pesquisa]]); os setores de sistemas, de setores grandes ([[equipe-sistemas]]).

**Por quê:** o escritório é adaptável; setor novo é como ele se molda ao negócio sem refazer nada. A checagem existe para pegar a ficha que ficou em um dos três lugares e não nos outros, o que faria o agente sumir da cena ou do catálogo sem aviso.

**Como aplicar:** rodar `/novo-setor` e descrever a função; as instruções de cada agente novo descrevem o trabalho como ele é feito aqui, com comandos e caminhos reais. Ver [[estrutura-escritorio]] e [[padrao-memoria]].
