---
name: molde-fabrica-apps
description: 'O molde Laravel neutro da Fábrica de Apps fica em C:\Estudio\molde · cada sistema nasce de uma cópia em C:\Estudio\sistemas\<nome>, com git próprio; o PC precisa de PHP 8.3, Composer, Node e Postgres 17 portátil (scripts php83.cmd, composer83.cmd, banco-local.cmd e servir-sistema.cmd); publicar é outra etapa, só com o sim do dono'
metadata:
  type: reference
---

A Fábrica de Apps parte de um molde neutro guardado em `C:\Estudio\molde\`. É um Laravel 12 pronto, com Sanctum (login por token), Filament (`/admin`), front React servido pelo próprio Laravel, Postgres e marca por variáveis `BRAND_*`. Vem com um app de exemplo, o Catálogo (vitrine, busca, categorias, favoritos, perfil). Entidades: usuários, categorias, itens, favoritos, configurações e registro de atividades. O molde não traz dependências nem build.

**Fluxo:** copiar `C:\Estudio\molde\` para `C:\Estudio\sistemas\<nome>\`, dar git próprio à cópia, trocar a marca, trocar o Catálogo pelos recursos do sistema pedido, provar no PC com a Qualidade e a Segurança. Dentro da pasta do sistema rodam `composer install`, `npm install` e `npm run build`. O passo a passo e a prova de fogo estão em `C:\Estudio\molde\README.md`; a instalação do PC e a visão da Fábrica estão em `C:\Estudio\docs\MOLDE.md`.

**O que o PC precisa** (detalhes e comandos de instalação em `C:\Estudio\docs\MOLDE.md`): PHP 8.3 portátil em `C:\Estudio\envs\php83`, Postgres 17 portátil em `C:\Estudio\envs\postgres`, Composer e Node. Instalar qualquer coisa no PC pede o sim do dono.

**Scripts da casa** (em `C:\Estudio\scripts\`):
- `php83.cmd`: no lugar de `php` (o `php` solto do terminal pode ser outra versão). Exemplo: `php83 artisan migrate`.
- `composer83.cmd`: no lugar de `composer`, rodando no PHP 8.3 com cache em `C:\Estudio\cache\composer`.
- `banco-local.cmd`: `iniciar`, `parar`, `status`, `criar nome_do_sistema`, `listar`. Um banco e um usuário por sistema. Banco de desenvolvimento, sem senha, só em 127.0.0.1: nunca copiar essa configuração para o ar.
- `servir-sistema.cmd`: `iniciar NOME PORTA`, `parar PORTA`, `status PORTA`. Servidor de desenvolvimento, atende um pedido por vez.

**Armadilha do banco local:** chamar o `pg_ctl start` direto de um programa que lê a saída (um agente, por exemplo) prende a chamada para sempre, porque o servidor herda a saída de quem chamou; e parar essa chamada derruba o banco. O `banco-local.cmd iniciar` sobe o servidor em processo separado e devolve na hora.

**Cuidados que o molde já traz** (não remover ao adaptar):
- Seed de primeiro acesso: em produção falha com mensagem clara se faltar `ADMIN_EMAIL` ou `ADMIN_PASSWORD`, sem criar usuário e sem gerar senha; em ambiente local ou de teste a senha aleatória nunca é exibida nem gravada; o catálogo de exemplo só entra em banco local ou de teste recém criado.
- Depois do `migrate --seed`, rode `php83 artisan storage:link`; sem ele, foto de perfil e imagem de item respondem 403 no PC (na publicação o `start.sh` já faz).
- `tests/Unit` existe (com `.gitkeep`) para a suíte inteira rodar; a API responde em português, inclusive 401 sem token e 429 de limite de tentativas.
- Dados iniciais que só criam o que falta ([[sistemas-seeder-nao-sobrescreve-o-painel]]), trava de rotina solta no boot ([[sistemas-agendador-trava-presa-apos-reinicio]]), modo `fpm` por variável ([[sistemas-servidor-de-producao-php-fpm]]), IP real do visitante e limitadores com nome ([[sistemas-ip-real-atras-da-cdn]], [[sistemas-limitador-de-requisicao-com-nome]]) e roteador que não grava em disco ([[sistemas-nada-gravavel-em-pasta-publica]]).

**Prova de fogo:** o roteiro de 6 passos do `molde\README.md` (pela API e pelo banco) é o primeiro trabalho da Qualidade num sistema novo. Teste de uma cópia do molde: `php83 artisan test` (usa SQLite em memória) e a prova pela tela no navegador; carga, concorrência e servidor em modo `php-fpm` ficam para a Qualidade e a Segurança do sistema real.

**Publicar é outra etapa.** O README do molde descreve a publicação num painel de hospedagem com Postgres. Vale como roteiro, não como autorização: hospedagem, banco no ar e domínio geram custo e só entram com o sim do dono e a estimativa (regra 2 do `CLAUDE.md`).

**Neutralidade:** o molde não embute dado de negócio nem segredo (só `.env.example`). Cada sistema tem marca única, sem resíduo do Catálogo nem de outro projeto ([[sistemas-marca-unica-sem-residuo]]). Melhoria que serve a todos os sistemas vira sugestão para o molde, nunca uma mudança para resolver um sistema só. O que não se constrói aqui está na regra 12 do `CLAUDE.md`.

Ver [[equipe-sistemas]] e [[estrutura-escritorio]].
