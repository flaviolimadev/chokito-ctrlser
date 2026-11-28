---
name: estrutura-escritorio
description: 'Como o escritório se organiza (54 agentes em 10 setores mais a sala da Convivência, três lugares por agente, cena em pixel com API local só de leitura, molde de sistemas) e como mantê-lo coerente'
metadata:
  type: project
---

O `C:\Estudio` é um escritório virtual de agentes para o Claude Code: uma equipe em setores, uma memória da casa e uma cena em pixel que mostra quem está trabalhando.

- **Estado vivo**: um arquivo só, `escritorio/estado/elenco.json`, com `setores[]`, `agentes[]` e os pools `vagas[]` e `salas_vagas[]` (arte pronta para o escritório crescer sem gerar nada).
- **Agente**: existe em três lugares que andam juntos. O comportamento em `.claude/agents/<chave>.md` (subagente real do Claude Code), a ficha de cena em `escritorio/estado/elenco.json` (17 campos) e a hierarquia em `catalogo/catalog.json`. A chave é a mesma nos três: o gancho grava o nome do subagente e a cena acende o boneco com aquela chave.
- **Memória**: `memory/`, um fato por arquivo, índice em `MEMORY.md`. O `CLAUDE.md` da raiz importa o índice, então ele entra em toda sessão aberta em `C:\Estudio`. Ver [[padrao-memoria]].
- **Dashboard**: `escritorio/dashboard` (Vite e React), a cena em pixel. Lê pela API local `escritorio/servidor/api.mjs` (só leitura, porta 4178): o elenco, o feed `escritorio/estado/eventos.jsonl`, o `catalogo/catalog.json`, as fichas dos agentes e a memória. O servidor de desenvolvimento escuta em toda a rede local (`host: true` no `vite.config.ts`). Abas: Setores, Memória (com o grafo de quem lê o quê) e Registro. Botões e abas de escrever, Telão e chat ficam escondidos atrás da chave `SO_LEITURA` em `escritorio\dashboard\src\escritorio\casa.ts`.
- **Gancho**: `.claude/settings.json` registra `SubagentStart` e `SubagentStop`; `escritorio/motor/gancho.mjs` grava uma linha por evento no feed. Só dispara em sessão aberta na pasta `C:\Estudio` (o Claude Code só carrega `.claude/agents` e `settings.json` da pasta do projeto). No `settings.json` o caminho do gancho está por extenso (`C:/Estudio/...`), para funcionar igual em qualquer shell do Windows.
- **Motor autônomo**: opcional e não vem neste kit. Aqui se usam os subagentes normais do Claude Code, e a cena reflete a atividade pelo gancho.
- **Equipe**: 54 agentes em 10 setores (Diretoria, RH, Vídeo, Criação, Copy, Pesquisa, Fábrica de Apps, Apps e PWA, Qualidade e Segurança) mais a sala da Convivência. Os papéis estão em [[equipe-video]], [[equipe-criacao-e-copy]], [[pesquisa]] e [[equipe-sistemas]]. Há pools livres de 9 vagas (vaga-17 a 25) e 6 salas (sala-vaga-03 a 08) para crescer.
- **Molde de sistemas**: `C:\Estudio\molde` (Laravel com SPA React, Filament e banco), com `docs\MOLDE.md` e a skill `/novo-sistema`. Cada sistema nasce de uma cópia do molde em `C:\Estudio\sistemas\<nome>\`, com git próprio, fora do git da casa. Ver [[molde-fabrica-apps]].
- **Coerência**: `scripts\checar-escritorio.mjs` (automática; não basta, ver [[direcao-leitura-critica-de-quem-nao-montou]]).
- **Regras**: `CLAUDE.md` da raiz, com a regra 11 (sistemas, produção é sagrada) e a regra 12 (o que a casa não constrói).

**O que não vem neste kit:** o motor de vídeo e arte (pasta `app\`), modelos de IA, as marcas e os projetos de quem montou o escritório, e o motor autônomo.

**Por quê:** o conhecimento de um trabalho some se ficar só numa conversa que estoura o contexto. Em arquivo, ele sobrevive: regras no `CLAUDE.md`, preferências e decisões em `memory/`, o papel de cada um nos agentes.

**Controle de versão:** `C:\Estudio` é repositório git só local, sem remoto. Entram regras, memória, fichas, skills, o escritório, o catálogo e o molde. Ficam de fora pelo `.gitignore`: `app\`, `sistemas\` (cada um com repositório próprio), ambientes, caches, o feed `eventos.jsonl` e qualquer `.env`. O ponto de versão é salvo ao fim de cada trabalho, por caminho explícito, conferindo a lista e a ausência de segredo (regra 9 do `CLAUDE.md`). Voltar um arquivo: `git -C C:\Estudio log -- <arquivo>` e `git -C C:\Estudio checkout <ponto> -- <arquivo>`.

**Como aplicar:** abrir as sessões em `C:\Estudio`. Para crescer, [[criar-setor-novo]].
