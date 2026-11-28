---
name: novo-setor
description: Cria um setor novo no escritório (agentes, sala na cena, catálogo e memória), no papel do RH, conforme o projeto cresce. Use quando o usuário pedir um setor/equipe/área nova, ou uma função que ainda não existe no elenco.
---

# Criar um setor novo (papel do RH)

O escritório cresce criando setores. Quando o usuário pedir uma equipe ou função que ainda não existe,
execute os passos abaixo e narre cada um em português. Um setor é um grupo de agentes com uma sala na
cena e uma memória própria.

## Um agente vive em TRÊS lugares (a chave é a mesma nos três)

| Lugar | O que é | Quem lê |
|---|---|---|
| `C:\Estudio\.claude\agents\<chave>.md` | o comportamento: é o subagente real do Claude Code | o Claude Code e a cena (instruções na ficha) |
| `C:\Estudio\escritorio\estado\elenco.json` | a ficha: nome, setor, arte, frases, bio (17 campos) | a cena |
| `C:\Estudio\catalogo\catalog.json` | a hierarquia: quem responde a quem | a cena e a API local |

Criar agente é criar os três. Falta um deles e a pessoa não acende, ou aparece sem chefe.

## Antes de começar

1. Leia `memory/estrutura-escritorio.md` e `memory/criar-setor-novo.md`. O setor Pesquisa e
   o setor Segurança (`memory/equipe-sistemas.md`) mostram como fica.
2. **Trava do limite da casa.** Antes de criar setor ou agente de SISTEMA (app, plataforma, painel,
   site com área logada, e também o vídeo, a arte ou o texto que divulga um), confira o pedido contra
   regra 12 do `CLAUDE.md`. Depósito de dinheiro que rende, comissão em níveis e
   prova social com gente ou valor inventado não têm setor nem agente aqui. Diga isso ao dono na hora
   e pare. Na dúvida sobre o que o sistema faz, pergunte.
3. Leia o elenco (`elenco.json`) e o catálogo para ver setores, cargos e quem está livre. Não duplique
   um setor que já cobre o pedido: nesse caso só acrescente um papel ao setor existente.
4. Setores e agentes de sistema já existem (Fábrica de Apps, Apps e PWA, Qualidade, Segurança). Antes
   de criar algo parecido, leia `memory/equipe-sistemas.md`.
5. Para o formato exato de um agente, abra uma ficha da mesma natureza em `.claude\agents\` e siga igual.

## Passos

1. **Definir o setor.** Escolha chave (slug em kebab), nome curto, descrição de uma linha, cor, tamanho
   e uma arte de sala. A sala sai de `salas_vagas` do elenco (use uma que ainda esteja listada lá) ou
   de uma arte própria que já exista em `escritorio\dashboard\public\arte-pixel\salas\`. Acrescente em
   `elenco.json` → `setores`:

   ```json
   { "chave": "suporte", "nome": "Suporte", "descricao": "Atende os clientes e resolve chamados",
     "tipo": "setor", "especial": null, "arte": "sala-vaga-08", "cor": "#3b82f6",
     "tamanho": "m", "ordem": 18, "lider_chave": "suporte-lider" }
   ```

   O exemplo usa `sala-vaga-08`, livre quando o kit foi montado. Leia `salas_vagas` na hora: se já saiu da lista,
   outro setor usa. `ordem` fica entre as dos setores vizinhos (conferir no elenco).

2. **Desenhar cada cargo** antes de escrever: chave curta em minúsculas, nome da persona, cargo, chefe
   direto, perfil (`diretor`, `pensador`, `pesquisador`, `criador` ou `executor`), modelo (o mais leve que
   resolve: `haiku`, `sonnet` ou `opus`), quatro a seis habilidades e as instruções de trabalho.

3. **Escrever o arquivo do agente** em `.claude\agents\<chave>.md`:
   - frontmatter com `name` (igual à chave e ao nome do arquivo), `description` (uma ou duas frases
     dizendo quando usar), `model` e `tools` **sempre declaradas e só as necessárias**: quem planeja ou
     só escreve, `Read, Glob, Grep`; quem revisa ou testa, `Read, Glob, Grep, Bash`; quem constrói,
     `Read, Glob, Grep, Bash, Write, Edit`. Nunca ficha sem `tools`, nunca navegador nem herança total
     "por via das dúvidas";
   - corpo no formato da casa: `Voce e <Nome>, <Cargo> no setor <Setor> do escritorio.`, depois as linhas
     `O que o setor faz:`, `Personalidade:`, `Sobre voce:` e `Habilidades:` (a cena lê essas linhas),
     seções de trabalho (missão em duas frases, passos com os comandos e caminhos reais daqui, o que
     entrega e em que formato, quem mais precisa entrar, o que nunca faz), `Você responde a: <chefe>.`,
     o bloco `## Regras da casa` e, no fim, `## Neste estúdio` (o que vale só aqui);
   - quando a ficha cita um fato da memória, escreva `memory/<arquivo>.md` com o caminho certo: é a
     citação que liga o agente ao grafo da aba Memória.

4. **Escrever a ficha no elenco** (`elenco.json` → `agentes`), com os 17 campos:

   ```json
   { "chave": "suporte-lider", "setor": "suporte", "nome": "Rita Campos", "cargo": "Líder de Suporte",
     "lider": true, "chefe": "diretor", "perfil": "executor", "modelo": "sonnet", "genero": "f",
     "arte": "vaga-11", "frases": ["lendo o chamado...", "..."],
     "personalidade": "<a linha Personalidade da ficha>", "bio": "<a linha Sobre voce>",
     "o_que_faz": "<a description da ficha>", "habilidades": ["...", "..."],
     "origem": "claude-code", "agente_claude": "suporte-lider" }
   ```

   - `frases`: de 5 a 6, no gerúndio, do que a pessoa faz de verdade ("conferindo o registro no banco...").
   - `agente_claude` é a chave do `.md`; `origem` é sempre `claude-code`.
   - o líder tem `lider: true` e `chefe: "diretor"`; subagente tem `lider: false` e `chefe` igual ao
     líder do setor (ou ao agente informado). Só o diretor não tem chefe.
   - o `lider_chave` do setor aponta para o líder.

5. **Reservar a arte do pool.** Cada agente usa a próxima `vaga-NN` de `vagas[]` (ficam em
   `escritorio\dashboard\public\arte-pixel\retratos\` e `sprites\`, listadas no manifesto
   `escritorio\dashboard\src\escritorio\arte.gen.json`). **No pool, vaga ímpar é feminina e vaga par é
   masculina:** o `genero` da ficha tem que combinar com a vaga. Precisa de uma mulher e a próxima livre
   é par? Pule para a próxima ímpar. Tire do pool o que foi usado: a vaga sai de `vagas[]` e a sala sai
   de `salas_vagas[]`. Nenhuma arte serve a dois agentes, e nada em uso fica listado no pool. Arte
   própria (um nome de função que a casa já tem, como `seguranca`) só vale se o retrato, o sprite e a
   sala existirem no manifesto e no disco.

6. **Entrar no catálogo** (`catalogo\catalog.json` → `agents`), uma entrada por agente:

   ```json
   { "key": "suporte-lider", "nome": "Líder de Suporte", "persona": "Rita Campos", "setor": "suporte",
     "tipo": "dominio", "parent": null, "status": "ativo", "cor": "#3b82f6",
     "descricao": "<a description da ficha>", "wiki": [] }
   ```

   Líder de setor é `tipo: "dominio"` com `parent: null`; os demais são `tipo: "sub"` com `parent` igual à
   chave do líder. `cor` é a do setor. `wiki` fica vazio: a casa não tem pasta wiki, o grafo nasce das
   citações de memória nas fichas.

7. **Registrar na memória.** Crie `memory\<chave-do-setor>.md` (tipo `reference`, formato de
   `memory/padrao-memoria.md`) com o que o setor faz, os papéis e por que existe, e acrescente a linha
   no índice `memory\MEMORY.md`, na seção certa. Lição de engenharia de sistema entra com nome
   começando por `sistemas-`, na seção Sistemas. A decisão de estrutura e o motivo ficam registrados.

8. **Conferir e mostrar.** Rode, na raiz `C:\Estudio`:

   ```bash
   node scripts/checar-escritorio.mjs
   ```

   Ele confere ficha, elenco, catálogo, arte, pools e ponteiros de memória, e sai com código 1 se algo
   estiver torto. Corrija o que for seu e rode de novo até fechar. Depois recarregue a cena (preview
   `escritorio`, `http://localhost:4178`; se não estiver de pé, `npm --prefix escritorio/dashboard run
   dev`) e confirme que a sala e as pessoas apareceram. Peça ao `calibrador` a leitura crítica da
   coerência.

## Regras

- Cada agente tem um escopo estreito e só as ferramentas de que precisa, declaradas na ficha; nunca dê
  acesso amplo "por via das dúvidas".
- Nunca crie setor duplicado nem agente que repete o cargo de outro.
- Nunca apague agente ou setor por conta própria: proponha ao Diretor ou ao dono.
- Marca e segmento vêm de `escritorio\config.json`; o setor descreve a função, não um negócio específico.
- Não embuta dados pessoais, segredos, domínios, IPs nem nomes de clientes nos arquivos do setor.
- Subagente não chama subagente. Líder de setor devolve plano ou veredito; quem despacha é a sessão
  principal.
- Siga a lei da casa: toda entrega passa por um passo de QA antes de ser dada como pronta.
- Não edite `elenco.json`, `catalog.json` ou `escritorio\` quando outra frente estiver mexendo neles ao
  mesmo tempo; combine antes.

Ao terminar, diga ao usuário qual setor foi criado, quais papéis entraram, o resultado do
`checar-escritorio.mjs` e que a sala já aparece na cena.
