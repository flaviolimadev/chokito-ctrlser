# Como funciona o escritório

O escritório é uma forma de organizar o trabalho com o Claude Code como se fosse uma empresa: setores,
pessoas (agentes), memória e uma dashboard que mostra tudo vivo. Nada disso é mágico; é um conjunto de
convenções simples em cima do Claude Code.

## As peças

### Setor
Um grupo de agentes com uma função. Vira uma sala na dashboard. Ficam em `setores` de
`escritorio/estado/elenco.json`:

```json
{
  "chave": "fabrica",
  "nome": "Fábrica de Apps",
  "descricao": "Monta sistemas de ponta a ponta.",
  "tipo": "setor",
  "arte": "fabrica",
  "cor": "#5C6CF2",
  "tamanho": "g",
  "ordem": 12,
  "lider_chave": "fabrica-apps"
}
```

Os agentes do setor não ficam listados aqui: cada ficha aponta para o setor pela chave dele.

### Agente
Cada agente existe em três lugares, com a mesma chave:
1. **`.claude/agents/<chave>.md`**: o subagente real do Claude Code (é o que executa).
2. **ficha no elenco** (`escritorio/estado/elenco.json`, em `agentes`): o que a dashboard mostra (nome,
   cargo, setor, perfil, modelo, arte, frases, bio, habilidades).
3. **entrada no catálogo** (`catalogo/catalog.json`): a hierarquia, com o setor e o `parent` (o líder).

```json
{
  "chave": "fabrica-banco",
  "setor": "fabrica",
  "nome": "Ulisses Lobo",
  "cargo": "Engenheiro de Banco de Dados",
  "lider": false,
  "chefe": "fabrica-apps",
  "perfil": "executor",
  "modelo": "sonnet",
  "genero": "m",
  "arte": "fabrica-banco",
  "agente_claude": "fabrica-banco"
}
```

(a ficha completa tem 17 campos; acima, os principais.) O `.md` é a fonte da verdade do comportamento;
a ficha e o catálogo são apresentação e hierarquia. Ao criar um agente, crie os três e rode
`node scripts/checar-escritorio.mjs`.

### Memória
O conhecimento da casa vive em `memory/`, um arquivo por fato, indexado por `memory/MEMORY.md`. É o
mesmo padrão de memória que o Claude Code já usa. Serve para o que não se deduz do código: decisões,
preferências, aprendizados. Consulte antes de agir; atualize quando aprender.

### Dashboard
A cena em pixel art, em `escritorio/dashboard` (Vite, porta 4178), desenha o escritório e acende a sala
e a pessoa conforme um agente trabalha. Ela não lê os arquivos direto: pergunta à API local de leitura
(`escritorio/servidor/api.mjs`, montada dentro do próprio Vite), que lê:
- `escritorio/estado/elenco.json` e `catalogo/catalog.json`: o que desenhar e quem responde a quem.
- `escritorio/estado/eventos.jsonl`: o fluxo ao vivo (quem está ativo agora), escrito pelo gancho.
- `.claude/agents/*.md` e `memory/`: as instruções da ficha e o grafo que liga agente a memória (o elo
  nasce quando a ficha cita `memory/<arquivo>.md`).

Roda local, sem servidor de aplicação nem banco. A arte fica em `escritorio/dashboard/public/arte-pixel/`.

### Gancho (hook)
`.claude/settings.json` registra um gancho de início/fim de subagente. Toda vez que um subagente roda,
o gancho anota um evento em `escritorio/estado/eventos.jsonl`, e a dashboard acende a sala
correspondente. É assim que o trabalho real aparece na cena.

### Motor (opcional)
No modelo de origem, `escritorio/motor` era a camada de escritório autônomo (reunião, ata, demandas).
Aqui só vive nele o `gancho.mjs`: o motor autônomo não foi trazido, e se usam os subagentes do Claude
Code direto, com a dashboard refletindo a atividade pelo gancho.

## O ciclo do dia a dia

1. Você pede algo ao Claude Code (ex.: "cria um sistema de X" ou "faz um vídeo de Y").
2. O Claude (a sessão principal, no papel do Diretor) delega aos agentes do setor certo (Fábrica de Apps,
   Vídeo, etc.). Subagente não chama subagente.
3. A dashboard acende as salas e as pessoas conforme o trabalho acontece.
4. O que for aprendido e valioso vira memória em `memory/`.
5. Quando o projeto pedir uma função nova, `/novo-setor` cria o setor e a equipe.

## Equipes que já vêm montadas

- **Sistemas**: Fábrica de Apps (monta o sistema de ponta a ponta), Apps e PWA (versão instalável),
  Qualidade (o portão antes de publicar) e Segurança (revisão defensiva).
- **Criação**: Vídeo, Criação (arte), Copy e Pesquisa.
- **Base**: Diretoria, RH e Convivência.

Os setores de Sistemas servem a qualquer segmento. O limite da casa vale em qualquer segmento: não se constrói plataforma de investimento com rendimento sobre depósito e comissão em níveis, nem prova social inventada (regra 12 do `CLAUDE.md`).

Você adiciona os setores do seu segmento por cima dessas.
