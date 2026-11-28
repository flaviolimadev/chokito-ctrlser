# O molde da Fábrica de Apps

A Fábrica de Apps não começa cada sistema do zero. Ela parte de um **molde** neutro, guardado em
`C:\Estudio\molde\`, e troca só o que é do sistema pedido.

## Onde fica

```
C:\Estudio\molde\             o molde. Ninguém desenvolve um sistema aqui dentro
C:\Estudio\molde\README.md    o passo a passo completo e a prova de fogo
C:\Estudio\sistemas\<nome>\   um sistema por pasta, cópia do molde, com git próprio
```

Os agentes `fabrica-*` leem o molde em `C:\Estudio\molde\` e trabalham na pasta do sistema.

## O que o molde é

Um aplicativo Laravel 12 pronto, com um app de exemplo (um Catálogo: vitrine, busca, categorias,
favoritos e perfil). A base já traz:

- **API** em Laravel com login por token (Sanctum): cadastro, entrar, sair, perfil e troca de senha.
- **Painel** em Filament 3 no endereço `/admin`, só para quem tem papel `admin`.
- **Tela** em React com Vite e Tailwind, servida pelo próprio Laravel.
- **Marca por variável de ambiente** (`BRAND_*`): nome, descrição, cor, ícone e imagem de compartilhamento.
- **Publicação** com Dockerfile (recomendado) ou Nixpacks, banco Postgres.

Entidades do molde: usuários, categorias, itens, favoritos, configurações e registro de atividades.
Nada além disso. O molde é neutro e continua neutro. Ele não traz dependências nem build.

## Instalar o ambiente de sistemas no PC

Só é preciso para construir sistemas. O escritório e a cena abrem sem isso. A criação de vídeo e de arte (designer, fabrica-social e o setor Vídeo) precisa do motor de criação do estúdio, que não vem neste kit.
Tudo é portátil, dentro de `C:\Estudio\envs`, e não mexe no resto do Windows. **Instalar qualquer coisa
no PC pede o sim do dono.** Baixe sempre do site oficial e confira a soma de verificação que o site
publica.

1. **Node.js 20 ou superior** (site oficial: nodejs.org). Confira com `node -v` e `npm -v`.
2. **Git** (site oficial: git-scm.com).
3. **PHP 8.3 portátil** (site oficial: windows.php.net, build "Non Thread Safe" x64, arquivo zip).
   Descompacte em `C:\Estudio\envs\php83`. Copie `php.ini-development` para `php.ini` e ajuste:
   `extension_dir = "C:/Estudio/envs/php83/ext"` e ligue estas extensões: `curl`, `fileinfo`, `gd`,
   `intl`, `mbstring`, `exif` (depois de `mbstring`), `openssl`, `pdo_pgsql`, `pdo_sqlite`, `pgsql`,
   `sodium`, `sqlite3` e `zip`. Teste: `C:\Estudio\scripts\php83.cmd -v` deve mostrar 8.3.x.
   O molde precisa de PHP 8.3: o `composer.json` aceita 8.2, mas o `composer.lock` trava pacotes que
   exigem 8.3 ou mais, e a publicação usa a imagem `php:8.3`. Se existir outro PHP no PC (XAMPP, por
   exemplo), não use o `php` solto: use sempre o `php83.cmd`.
4. **Composer** (site oficial: getcomposer.org, instalador de Windows). O instalador grava o
   `composer.phar` em `C:\ProgramData\ComposerSetup\bin\composer.phar`, que é onde o `composer83.cmd`
   o procura. Se instalar em outro lugar, ajuste o caminho dentro do `composer83.cmd`.
5. **Postgres 17 portátil** (site oficial: postgresql.org, "Download", Windows, arquivo zip dos binários
   da EnterpriseDB). Descompacte em `C:\Estudio\envs\postgres` de modo que fique
   `C:\Estudio\envs\postgres\pgsql\bin`. Crie o diretório de dados e inicie o banco só para uso local:

   ```
   C:\Estudio\envs\postgres\pgsql\bin\initdb.exe -D C:\Estudio\envs\postgres\data -U postgres -E UTF8 --auth=trust
   ```

   A opção `--auth=trust` deixa o banco sem senha, e por isso ele só pode escutar neste computador
   (127.0.0.1, porta 5432, que é o padrão do `banco-local.cmd`). Não é serviço do Windows e não liga
   sozinho com o PC. **Essa configuração é só para o PC: nunca copiar para o ar.**

## Os quatro scripts

Ficam em `C:\Estudio\scripts\`:

- **`php83.cmd`**: no lugar de `php`. Exemplos: `php83 artisan migrate`, `php83 artisan test`, `php83 -v`.
- **`composer83.cmd`**: no lugar de `composer`, rodando no PHP 8.3 e guardando o cache em
  `C:\Estudio\cache\composer`. Exemplo (dentro da pasta do sistema): `composer83 install`.
- **`banco-local.cmd`**: `iniciar`, `parar`, `status`, `criar nome_do_sistema` (cria o usuário e o banco
  com o mesmo nome, em minúsculas e com `_`) e `listar`. Um banco por sistema. No `.env` do sistema:
  `DB_HOST=127.0.0.1`, `DB_PORT=5432`, `DB_DATABASE` e `DB_USERNAME` com o nome do sistema e
  `DB_PASSWORD` vazio.
- **`servir-sistema.cmd`**: `iniciar NOME PORTA` (sobe o sistema em processo separado, só neste
  computador), `parar PORTA` e `status PORTA`. Com a palavra `rede` no fim do `iniciar`, escuta também
  na rede local, para abrir no celular pela mesma Wi-Fi: só com o sim do dono, com o modo de depuração
  desligado, e o firewall do Windows quem libera é ele. É servidor de desenvolvimento e atende um
  pedido por vez.

Outros pontos do ambiente:

- As dependências da tela instalam e o build roda no PC (`npm ci` e `npm run build`). Caches em
  `C:\Estudio\cache\npm` e `C:\Estudio\cache\composer`.
- Os testes do molde usam SQLite em memória (`phpunit.xml`) e rodam no PC: `php83 artisan test`.
- **Depois do `migrate --seed`, rode `php83 artisan storage:link`.** Sem ele, foto de perfil e imagem de
  item respondem 403 no PC (na publicação o `start.sh` já faz).
- **Chamar o `pg_ctl start` direto de um programa que lê a saída (um agente) prende a chamada.** Use
  sempre o `banco-local.cmd iniciar`.

## Como a Fábrica usa o molde

1. **Copiar o molde.** Cada sistema nasce de uma CÓPIA de `C:\Estudio\molde\` em
   `C:\Estudio\sistemas\<nome>\`. A cópia ganha git próprio (`git init` dentro da pasta do sistema),
   separado do git do escritório. O molde original não muda. Comando para Windows (no `cmd`), trocando
   `<nome>` pelo nome do sistema:

   ```
   xcopy C:\Estudio\molde C:\Estudio\sistemas\<nome>\ /E /I
   ```
2. **Preparar a cópia.** Dentro da pasta do sistema: `composer83 install`, `npm install` e
   `npm run build`. O `.env` do sistema é criado a partir do `.env.example`; segredo quem preenche é o
   dono.
3. **Trocar a marca.** Tudo vem das variáveis `BRAND_*` (veja `molde\.env.example`). Cada sistema tem
   marca única: título, descrição, ícone e imagem de compartilhamento são do sistema novo, sem
   referência a outro projeto nem ao Catálogo de exemplo.
4. **Criar os recursos.** O Catálogo é o exemplo de como um recurso atravessa todas as camadas
   (migração, modelo, Resource do painel, controlador da API, tela em React, teste e dados de exemplo).
   Para cada entidade do sistema pedido, repita essas camadas. Quando o Catálogo não fizer parte do
   sistema, apague os arquivos dele nas mesmas camadas.
5. **Provar no PC.** A Qualidade testa o fluxo principal de ponta a ponta no sistema rodando, e a
   Segurança revisa. Só depois disso se fala em publicar.

O passo a passo detalhado de cada item (variáveis, estrutura de pastas e prova de fogo) está em
`C:\Estudio\molde\README.md`.

## Publicar é outra etapa

Publicar não faz parte de construir. Só acontece com o sim do dono para aquela publicação.

- Onde publicar é pergunta para o dono, não suposição.
- Hospedagem, banco e domínio geram custo. Antes de qualquer um deles, o dono recebe a estimativa e
  decide.
- Provisionar, rodar migration em banco no ar, mexer em DNS, CDN ou firewall e enviar código para
  repositório remoto pedem o sim dele para cada ação.
- O README do molde descreve a publicação num painel de hospedagem com Postgres. Vale como roteiro para
  quando ele pedir, não como autorização.

## Quem usa o molde

Os agentes do setor Fábrica de Apps:

- **fabrica-apps**: líder. Recebe o pedido e o layout e escreve o roteiro das fases, partindo do molde.
- **fabrica-banco**: banco e migrations (base em `molde\database\migrations`).
- **fabrica-backend**: API, Sanctum e painel Filament, reaproveitando o molde.
- **fabrica-frontend**: entrada do layout no front React (base em `molde\resources\js`).
- **fabrica-fidelidade**: confere a tela contra o layout e garante que não sobrou resíduo do molde.
- **fabrica-integracao**: e-mail, armazenamento de arquivos e webhooks.
- **fabrica-deploy**: publicação com o Dockerfile e o `start.sh` do molde, quando o dono pedir.
- **fabrica-provisionamento**: projeto, banco e variáveis no painel de hospedagem, quando o dono pedir.
- **fabrica-dominio**: orientação de domínio e DNS, quando o dono pedir.

Quem distribui o trabalho entre eles é a sessão principal. Papéis de todos os setores de sistemas e a
ordem das etapas: `memory\equipe-sistemas.md`. Lições de engenharia: os arquivos `memory\sistemas-*.md`.

## Regras da casa

- **Marca única por sistema.** Nenhuma referência ao molde, ao Catálogo de exemplo ou a outro projeto.
- **Não altere o molde para um sistema só.** Melhoria que serve a todos vira sugestão para o molde.
- **Nada de segredo em arquivo versionado.** Credencial só em `.env` local, fora do git, preenchido
  pelo dono. O molde traz só o `.env.example`.
- **O molde é neutro.** Não embuta dado de um negócio específico. Ele é o ponto de partida de qualquer
  sistema.
- **O que não se constrói aqui** está na regra 12 do `CLAUDE.md`.
