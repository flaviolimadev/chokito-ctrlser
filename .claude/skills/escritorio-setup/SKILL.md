---
name: escritorio-setup
description: Instala e liga o escritório virtual neste repositório (dependências, estado inicial, gancho da dashboard e abertura da cena). Use no primeiro uso, ou quando o usuário pedir para instalar/montar/ligar o escritório.
---

# Instalar o escritório

Objetivo: deixar o escritório pronto para uso nesta máquina, sem servidor de aplicação nem banco. A cena
é em pixel art (`escritorio/dashboard`, Vite) e lê o estado por uma API local de leitura
(`escritorio/servidor/api.mjs`), montada dentro do próprio Vite. Não há instalador de kit: o estado
(elenco, catálogo, fichas, arte) já vem no repositório. Siga em ordem e narre cada passo em português.

## Passos

1. **Checar o ambiente**: confirme Node.js 20 ou superior (`node -v`). Se faltar, avise o usuário e pare.

2. **Rodar a instalação**: execute

   ```bash
   node scripts/bootstrap.mjs
   ```

   O script (idempotente) faz só o trabalho mecânico:
   - cria `escritorio/config.json` a partir de `escritorio/config.exemplo.json` se ainda não existir,
     já com `nome` e `dono` no nível de cima (é onde a API local os lê). Se o arquivo existe, não é
     tocado, só avisa quando faltar `nome` ou `dono`;
   - garante `escritorio/estado/` e o feed `eventos.jsonl` (vazio);
   - cria as pastas de trabalho `projetos/` e `cache/chrome-pdf/` (citadas pelas fichas);
   - confere o elenco (`escritorio/estado/elenco.json`), o catálogo (`catalogo/catalog.json`) e o gancho
     em `.claude/settings.json`;
   - instala as dependências da dashboard (`escritorio/dashboard`).

3. **Nome do escritório e do dono**: pergunte ao usuário, uma pergunta por vez, o nome do escritório
   e o nome do dono. Grave em `escritorio/config.json`, nos campos `nome` e `dono` do nível de cima e em
   `marca.nome`. Confirme com ele o que ficou gravado. O kit vem com "Meu Escritório" e o dono em branco.

4. **Conferir a coerência**: rode `node scripts/checar-escritorio.mjs`. Ele lê fichas, elenco, catálogo,
   arte e memória e sai com código 1 se algo estiver torto. Mostre o resumo ao usuário; se houver
   defeito, diga qual e de quem é.

5. **Subir a cena**: já existe uma configuração de preview chamada `escritorio` (`.claude/launch.json`),
   então use o preview com esse nome; ou, em último caso, rode `npm --prefix escritorio/dashboard run dev`
   em segundo plano. A porta é a 4178 (ou a de `ESCRITORIO_PORTA`). Abra `http://localhost:4178` e
   confirme que a cena carregou com os setores e as pessoas. Se a cena abrir vazia, a API local não está
   respondendo: confira a saída do servidor e a rota `/api/escritorio/`.

6. **Confirmar o gancho**: dispare um subagente qualquer (a partir de uma sessão aberta em `C:\Estudio`,
   pasta que carrega o `.claude/settings.json`) e verifique que a sala dele acende na cena. É a prova de
   que o gancho (`escritorio/motor/gancho.mjs`) está alimentando o feed `eventos.jsonl`.

7. **Fechar**: resuma o que ficou pronto, o endereço da cena e os próximos passos: adaptar a marca em
   `escritorio/config.json` (ver `docs/ADAPTAR.md`) e criar setores com `/novo-setor`.

## Regras

- Segredo nunca entra em `escritorio/config.json` nem em arquivo versionado: só em `.env`, que o
  `.gitignore` deixa de fora. Commit só quando o dono pedir (ou conforme a regra 9 do `CLAUDE.md`).
- Se algum passo falhar, mostre o erro real e pare; não siga por cima de uma etapa quebrada.
- Marca e segmento são configuração: não embuta dados de um negócio específico.
- Não recrie nem sobrescreva `elenco.json`, `catalog.json` ou a arte: são o estado vivo da cena.
