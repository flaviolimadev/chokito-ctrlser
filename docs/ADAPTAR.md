# Adaptar o escritório ao seu segmento

O escritório vem neutro. Em poucos passos ele vira o escritório do seu negócio.

## 1. Marca e segmento

Edite `escritorio/config.json` (criado a partir de `config.exemplo.json` na instalação):

```json
{
  "nome": "Nome do seu escritório",
  "dono": "Seu nome",
  "porta": 4178,
  "marca": {
    "nome": "Nome do seu escritório",
    "segmento": "o seu nicho",
    "cores": { "fundo": "#...", "destaque": "#...", "tinta": "#..." },
    "estilo": "pixel"
  }
}
```

`nome` e `dono` ficam no nível de cima: é onde a API local da cena (`escritorio/servidor/api.mjs`) os
lê. O bloco `marca` guarda segmento e cores. Nada de identidade fica embutido no código.

## 2. Setores do seu segmento

Rode `/novo-setor` e descreva a função (ex.: "atendimento ao cliente", "jurídico", "growth"). O RH
cria o setor, recruta os agentes, reserva uma sala e registra na memória. Repita conforme o projeto
crescer.

As equipes de Sistemas (Fábrica de Apps, Apps e PWA, Qualidade e Segurança) e as de Criação (Vídeo,
Criação, Copy e Pesquisa) já vêm montadas e servem a qualquer segmento que precise de software ou de
conteúdo. O limite da casa vale em qualquer segmento: não se constrói plataforma de investimento com rendimento sobre depósito e comissão em níveis, nem prova social inventada (regra 12 do `CLAUDE.md`).

## 3. Agentes sob medida

Um agente é um arquivo `.claude/agents/<chave>.md` com o papel, o escopo e as ferramentas, mais uma
ficha no elenco (`escritorio/estado/elenco.json`) e uma entrada no catálogo (`catalogo/catalog.json`),
todas com a mesma chave. Você pode:
- pedir ao RH (`/novo-setor` ou "cria um agente de ...") para gerar os três; ou
- escrever o `.md` à mão e adicionar a ficha no elenco e a entrada no catálogo.

Depois, rode `node scripts/checar-escritorio.mjs` para conferir que nada ficou torto.

## 4. Memória inicial do seu negócio

Comece a registrar o que é específico do seu segmento em `memory/` (um arquivo por fato) e aponte no
índice `memory/MEMORY.md`. Esse é o conhecimento que o escritório carrega entre sessões.

## 5. Arte (opcional)

A cena em pixel art usa um pool de retratos, sprites e salas em `escritorio/dashboard/public/arte-pixel/`
(manifesto em `escritorio/dashboard/src/escritorio/arte.gen.json`). Os pools livres estão em `vagas` e
`salas_vagas` do elenco: agente novo pega a próxima `vaga-NN` (ímpar é feminina, par é masculina) e setor
novo, a próxima `sala-vaga-NN`; o RH tira do pool o que usa. Se quiser arte sob medida, troque as peças
mantendo os mesmos nomes de arquivo e o manifesto.

## O que NÃO colocar

- Segredos (token, senha, chave): só em `.env` local, nunca no git.
- Dados de clientes reais: o escritório é a estrutura, não a base de um projeto específico.
