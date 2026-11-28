# Molde de app

Ponto de partida neutro que a Fábrica de Apps usa para criar apps novos.
Já vem com conta de usuário, painel de administração e um app de exemplo funcionando: um catálogo
com vitrine, busca, categorias, favoritos e perfil.

A ideia é sempre a mesma: copiar o molde, trocar a marca, trocar o catálogo de exemplo pelos
recursos do app pedido e publicar.

## O que vem pronto

* **API** em Laravel 12 com login por token (Sanctum): cadastro, entrar, sair, perfil com foto e troca de senha.
* **Limite de tentativas** no cadastro e no login, por conta e por IP, preparado para rodar atrás de CDN.
* **Painel** em Filament 3 no endereço `/admin`. Só entra quem tem papel `admin`. Gerencia usuários,
  categorias, itens, configurações e registro de atividades.
* **Tela** em React com Vite, Tailwind e componentes de interface prontos. Telas: Vitrine, Detalhe,
  Favoritos, Perfil, Entrar, Cadastro e Não encontrado.
* **Marca por variável de ambiente**: nome, descrição, cor principal, ícone e imagem de compartilhamento.
* **Deploy** com Dockerfile (recomendado) ou Nixpacks, banco Postgres.

## Como a Fábrica de Apps usa o molde

### 1. Trocar a marca

Tudo vem das variáveis `BRAND_*` (veja `.env.example`). Não precisa mexer em código:

| Variável | Para que serve |
|---|---|
| `BRAND_NOME` | Nome do app no cabeçalho e no título da página |
| `BRAND_NOME_CURTO` | Nome curto, usado em espaço pequeno |
| `BRAND_DESCRICAO` | Descrição para buscadores e compartilhamento |
| `BRAND_COR` | Cor principal, em hexadecimal |
| `BRAND_ICONE` | Caminho do ícone (padrão `/favicon.svg`) |
| `BRAND_IMAGEM_OG` | Imagem de compartilhamento em redes sociais |

A leitura fica em `config/brand.php`. A view `resources/views/spa.blade.php` entrega esses dados
para a tela em `window.__BRAND__` e aplica a cor antes da página aparecer.
Ajuste também `APP_NAME`, que aparece no painel.

Regra da Fábrica: cada app tem marca única. Título, descrição, ícone e imagem de compartilhamento
são do app novo, sem referência a outro projeto.

### 2. Criar os recursos do app

O catálogo é o exemplo de como um recurso atravessa todas as camadas. Para um recurso novo:

1. **Migração** em `database/migrations` e **modelo** em `app/Models`.
2. **Painel**: um Resource em `app/Filament/Resources` (o painel descobre sozinho).
3. **API**: controlador em `app/Http/Controllers/API/V1` e rotas em `routes/api.php`.
   Rotas de quem está logado ficam dentro do grupo `auth:sanctum`.
4. **Tela**: cliente em `resources/js/lib`, página em `resources/js/pages` e rota em `resources/js/App.tsx`.
5. **Teste Feature** em `tests/Feature`, no mesmo jeito dos que já existem.
6. **Dados de exemplo**, se fizer sentido, num seeder chamado pelo `AdminUserSeeder`
   dentro de `semearDemoUmaVez`, que roda uma única vez, só no banco recém criado.

Quando o catálogo não fizer parte do app, apague os arquivos dele nas mesmas camadas
(modelos `Category`, `Item`, `Favorite`, Resources, `CatalogoController`, telas e `CatalogoDemoSeeder`)
e tire do `AdminUserSeeder` a chamada `semearDemoUmaVez` e o método de mesmo nome.

O catálogo de demonstração entra só em ambiente local ou de teste, no primeiro boot de um banco novo
(sem nenhum administrador antes). Em produção o seed não semeia dado de exemplo em nenhum caso.
Depois disso o marcador `sistema.demo_semeado` (em Configurações) impede que ele volte, mesmo que o
cliente apague todos os itens. App que já existia e é atualizado ganha só o marcador (fora de produção), sem o demo.

Na atualização, o seed também apaga os textos de exemplo antigos de `contato.email` e `app.slogan`
quando eles ainda são exatamente o exemplo das versões anteriores. O que o administrador escreveu fica.

### 3. Publicar em um painel de deploy com Postgres

Passo a passo para um painel de deploy que roda contêiner (Docker) com Postgres. Os nomes das
abas variam de painel para painel, mas o fluxo é o mesmo.

1. Crie um serviço **Postgres** no projeto e anote host, banco, usuário e senha.
2. Crie um serviço **App** apontando para o repositório do app, com build pelo **Dockerfile**.
3. Em **Ambiente**, cole o `.env.example` e preencha:
   * `APP_KEY`: gere uma única vez com `php artisan key:generate --show` ou, sem PHP,
     `echo "base64:$(openssl rand -base64 32)"`. Sem ela o `start.sh` recusa subir.
     Nunca troque depois: a chave nova desloga todo mundo;
   * `APP_URL` com o domínio do app;
   * `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` do Postgres;
   * `ADMIN_EMAIL` e `ADMIN_PASSWORD` do primeiro administrador;
   * as variáveis `BRAND_*`.
4. Em **Volumes**, crie uma montagem do tipo volume com destino `/app/storage/app/public`
   (ou numa pasta acima, como `/app/storage`). É ali que ficam fotos de perfil e imagens de item.
   Sem o volume, os arquivos somem a cada deploy e o `start.sh` mostra um aviso no log.
5. Em **Domínios**, aponte para a porta `8000`.
6. Publique. No boot o `start.sh` confere a `APP_KEY`, espera o banco, aplica as migrações, liga
   `/storage` ao disco público, roda o seed (que só cria o que falta), limpa os caches e sobe o
   servidor junto com o agendador do Laravel. Se o seed falhar ou não houver administrador, o boot para.
7. Para mais tráfego, defina `SERVER_MODE=fpm` (nginx com php-fpm). Mantenha uma réplica só,
   para as tarefas agendadas não rodarem em dobro.

O seed cria o administrador só se o e-mail ainda não existir e nunca regrava a senha.
Em produção, `ADMIN_EMAIL` (diferente do e-mail de exemplo) e `ADMIN_PASSWORD` são obrigatórios: vazios,
o seed falha com mensagem clara, sem criar usuário e sem gerar senha. Só em ambiente local ou de teste
uma senha aleatória é gerada, e ela nunca é exibida nem gravada em log.
Para criar outro administrador: `php artisan admin:create "Nome" email@exemplo.com senha`.

## Estrutura de pastas

```
app/
  Console/Commands/      comando admin:create
  Filament/              painel: Resources, Pages, Widgets
  Http/Controllers/API/  API versão 1 (auth, perfil, configurações, catálogo)
  Http/Middleware/       IP real atrás de CDN
  Http/Requests/         validação de cadastro e login
  Http/Resources/        formato das respostas JSON
  Models/                User, Category, Item, Favorite, Setting, ActivityLog
  Providers/             limitadores de tentativa e painel
config/brand.php         marca do app
database/                migrações, factories e seeders
docker/                  nginx, php-fpm e supervisor (modo fpm)
public/                  arquivos públicos e build da tela
resources/js/            tela em React (pages, components, lib, contexts, hooks)
resources/views/spa.blade.php   página única que carrega a tela
routes/                  api.php, web.php e console.php (tarefas agendadas)
tests/Feature/           testes de cadastro, login, painel e catálogo
Dockerfile, nixpacks.toml, start.sh, server.php   publicação
```

## Rodar no computador

```
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
npm install
npm run build
php artisan serve
```

O `php artisan storage:link` cria o atalho `public/storage`. Sem ele, foto de perfil e imagem de item respondem 403 no computador (na publicação o `start.sh` já faz isso).

Para desenvolver a tela com recarga automática, rode `npm run dev` junto com o `php artisan serve`.

## Testes

```
php artisan test
```

Os testes usam SQLite em memória (veja `phpunit.xml`) e cobrem: cadastro, login, limite de
tentativas, permissão do painel, listagem do catálogo e favoritos.

## Prova de fogo

Um app só está pronto quando passa por este roteiro de ponta a ponta, no endereço publicado:

1. **Cadastrar**: criar uma conta nova na tela de Cadastro. Deve entrar direto na área logada.
2. **Entrar**: sair e entrar de novo com a mesma conta. Senha errada mostra a mensagem de erro.
3. **Criar item no painel**: entrar em `/admin` com o administrador, criar uma categoria e um item ativo.
   Conferir que a conta comum do passo 1 não abre o painel.
4. **Ver na vitrine**: o item aparece na Vitrine, na categoria certa e na busca.
5. **Favoritar**: favoritar o item e ver em Favoritos. Desfavoritar tira da lista.
6. **Editar perfil**: trocar nome, telefone e foto, e trocar a senha. Entrar com a senha nova.

Se algum passo falhar, o app não vai para o cliente.
