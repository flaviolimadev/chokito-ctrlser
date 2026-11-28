# Escritório virtual de agentes para o Claude Code

> Cópia licenciada a carloseduardolimadasilvabigode@gmail.com · código de origem 64BF-B0A5-5277 · uso pessoal e intransferível, sem repasse. Ver LICENCA.md.

Um escritório de agentes de IA que trabalha dentro do Claude Code: **54 agentes em 10 setores**, mais uma
sala de convivência, com a hierarquia de quem responde a quem, uma memória que guarda o que a equipe
aprende e uma **cena animada em pixel art** que mostra, ao vivo, quem está trabalhando.

**Importante:** este kit traz a **estrutura** do escritório (agentes, setores, memória e cena) e a parte de
**sistemas** (construir, testar, proteger e publicar apps e sites). A criação de **vídeo e de arte** precisa
do motor de criação do estúdio, que **não vem neste kit**: sem ele, os agentes de Vídeo e de Criação só
planejam e revisam, não produzem.

Duas frentes:

- **Criação** (precisa do motor de criação, não incluso): vídeo, arte, texto e pesquisa (Diretoria, RH, Vídeo, Criação, Copy e Pesquisa). Texto e planejamento funcionam sem o motor.
- **Sistemas**: construir, testar, proteger e publicar apps e sites (Fábrica de Apps, Apps e PWA,
  Qualidade e Segurança), a partir de um molde pronto.

Usar o repositório que você recebeu, clonando no seu PC, é permitido. O que a licença proíbe é repassar,
revender ou publicar o kit (veja o `LICENCA.md`).

## O que você precisa

- Windows.
- **Claude Code** instalado e com a sua conta ligada.
- **Node.js 20 ou superior** (nodejs.org).
- **Git** (git-scm.com).
- Para construir sistemas: **PHP 8.3, Composer e Postgres 17** (o passo a passo está em `docs\MOLDE.md`).
- Para vídeo e arte: o motor de criação do estúdio, que **não vem neste kit** (veja o fim deste arquivo).

## Instalação, passo a passo

1. **Clone o repositório que você recebeu na pasta `C:\Estudio`** (o caminho precisa ser esse, porque as
   fichas dos agentes usam `C:\Estudio\...`). O repositório é privado: troque o texto entre `< >` pelo
   endereço que você recebeu e, se o Git pedir login, entre com a conta que recebeu o acesso. No
   Prompt de Comando:

   ```
   git clone <endereço do repositório que você recebeu> C:\Estudio
   cd C:\Estudio
   git remote remove origin
   ```

   O segundo e o terceiro comandos desligam o repositório da origem: assim ele fica só no seu PC, sem
   apontar para o endereço de onde veio.

2. **Confirme que o Claude Code está instalado e conectado à sua conta** (abra-o uma vez e faça o login).
   Só então **abra o Claude Code dentro de `C:\Estudio`** (no Prompt de Comando: `cd C:\Estudio` e depois
   `claude`). É a pasta do projeto que carrega os agentes, as skills e
   o gancho da cena. Aberto em outra pasta, o escritório não aparece.
3. **Rode a skill `/escritorio-setup`.** Ela confere o Node, instala as dependências da cena, pergunta o
   nome do seu escritório e o seu nome (e grava em `escritorio\config.json`) e roda a checagem. O
   resultado esperado é a linha final "Resultado: OK, sem defeitos". No meio, a lista mostra 54 fichas em
   `.claude/agents`, 54 agentes no elenco e 54 no catálogo, 3 skills e 10 setores. Para rodar a checagem
   sozinho: `node scripts/checar-escritorio.mjs`.
4. **Suba a cena:**

   ```
   npm --prefix C:\Estudio\escritorio\dashboard run dev
   ```

   Abra `http://localhost:4178` no navegador. Você verá os setores e as pessoas. Quando um agente
   trabalhar, a sala dele acende.
5. **Peça trabalho ao Claude Code** em linguagem normal. Ele faz o papel do Diretor, escolhe os agentes
   e distribui. Atalhos: `/novo-sistema` (um sistema do pedido até rodar local), `/novo-setor` e
   `/escritorio-setup`. Não há skill de vídeo neste kit, porque ela depende do motor de criação.

## Como criar um setor ou um agente

- **Setor novo:** `/novo-setor` e descreva a função ("atendimento ao cliente", "jurídico"). O RH cria a
  sala, contrata os agentes, liga cada um ao seu chefe e registra a decisão na memória.
- **Agente novo:** peça "cria um agente de ...". Cada agente vive em três lugares com a mesma chave: a
  ficha `.claude\agents\<chave>.md`, a ficha de cena em `escritorio\estado\elenco.json` e a hierarquia em
  `catalogo\catalog.json`. O RH cria os três.
- Depois de qualquer mudança, rode `node scripts/checar-escritorio.mjs` para conferir que nada ficou
  torto. Detalhes em `docs\ADAPTAR.md`.

## Onde fica cada coisa

| Pasta ou arquivo | O que é |
|---|---|
| `CLAUDE.md` | as regras do escritório, lidas em toda sessão |
| `.claude\agents\` | os 54 agentes |
| `.claude\skills\` | as 3 skills (`/novo-sistema`, `/novo-setor`, `/escritorio-setup`) |
| `memory\` | a memória da casa, um fato por arquivo, com o índice `MEMORY.md` |
| `catalogo\` | a hierarquia dos agentes |
| `escritorio\` | a cena (dashboard), o servidor local de leitura, o gancho, o elenco e o `config.json` |
| `molde\` | o molde de sistema (Laravel, React, Filament e Postgres) que a Fábrica de Apps copia |
| `scripts\` | checagem do escritório, instalador e scripts do ambiente de sistemas |
| `docs\` | como funciona, como adaptar e como usar o molde |

Pastas que nascem quando preciso: `sistemas\` (um sistema por pasta, cada um com git próprio),
`entregas\`, `envs\`, `projetos\` (trabalhos de criação) e `cache\` (apoio do navegador sem janela). O
`projetos\` e o `cache\` o instalador (`/escritorio-setup`) já cria.

## Regras importantes

- Só o Claude é pago: nada de API ou serviço pago sem o seu sim, com o custo dito antes.
- Segredo (senha, chave) só em `.env` local, nunca em arquivo versionado.
- Publicar um sistema, mexer em servidor, domínio ou banco no ar e enviar código para fora só com o seu
  sim, a cada vez.
- O git do seu `C:\Estudio` fica no seu PC. Não repasse, revenda nem publique o kit (veja o `LICENCA.md`).

## O que NÃO vem neste kit

- **O motor de criação de vídeo e arte** (edição de vídeo, render, legenda, capa, carrossel, imagem gerada
  por IA). As fichas dos setores Vídeo e Criação existem, mas sem o motor elas só planejam e revisam. A
  skill de vídeo (`/novo-video`) também fica de fora por isso.
- Modelos de IA, ambientes e programas pesados (cada um se instala à parte).
- Marcas, projetos, clientes, números e preferências de quem montou o escritório. A memória começa
  limpa: o que for do seu negócio você registra em `memory\`.
- O motor autônomo (opcional no modelo original).
