#!/bin/bash
set -e

echo "Iniciando o app..."

# Sem APP_KEY o Laravel não consegue cifrar cookies: a tela, o /admin e o /livewire
# respondem erro 500. Não geramos uma chave nova a cada boot (isso derrubaria todas
# as sessões e invalidaria dados cifrados). A chave precisa vir do ambiente.
CHAVE_NO_ARQUIVO=""
if [ -f .env ]; then
    CHAVE_NO_ARQUIVO=$(grep -E '^APP_KEY=' .env | tail -n 1 | cut -d '=' -f 2- | tr -d '"' | tr -d "'")
fi
if [ -z "${APP_KEY:-}" ] && [ -z "$CHAVE_NO_ARQUIVO" ]; then
    echo "ERRO: APP_KEY está vazia. O app não vai subir sem ela."
    echo "Gere uma chave uma única vez e grave nas variáveis de ambiente do serviço:"
    echo "  com PHP:      php artisan key:generate --show"
    echo "  sem PHP:      echo \"base64:\$(openssl rand -base64 32)\""
    echo "Guarde a mesma chave para sempre: trocar a chave desloga todo mundo."
    exit 1
fi

# Pastas que o Laravel precisa para rodar.
mkdir -p storage/framework/{sessions,views,cache}
mkdir -p storage/logs
mkdir -p bootstrap/cache

chmod -R 775 storage bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache 2>/dev/null || true

# Espera o banco aceitar conexão.
echo "Aguardando o banco de dados..."
for i in {1..30}; do
    if php artisan db:show &>/dev/null; then
        echo "Banco conectado."
        break
    fi
    echo "Tentativa $i/30..."
    sleep 2
done

echo "Aplicando migrações..."
php artisan migrate --force

echo "Ligando a pasta de arquivos públicos..."
mkdir -p storage/app/public
php artisan storage:link || true

# Fotos de perfil e imagens de item ficam em storage/app/public. Sem um volume
# montado nessa pasta ou em qualquer pasta acima dela (storage/app, storage ou a
# raiz do app), tudo some quando o container é recriado (a cada deploy).
volume_publico=0
pasta="$(pwd)/storage/app/public"
while :; do
    if awk -v p="$pasta" '$2 == p { achou = 1 } END { exit !achou }' /proc/mounts 2>/dev/null; then
        volume_publico=1
        break
    fi
    [ "$pasta" = "$(pwd)" ] && break
    pasta="$(dirname "$pasta")"
done
if [ "$volume_publico" -eq 0 ]; then
    echo "AVISO: $(pwd)/storage/app/public não está num volume. Os arquivos enviados"
    echo "AVISO: vão sumir no próximo deploy. Monte um volume nessa pasta (veja o README)."
fi

# O seed só cria o que falta: o administrador não é regravado a cada deploy.
# Em produção ele não gera senha nem semeia dado de exemplo (ver AdminUserSeeder).
# Se não sobrar nenhum administrador, o seed falha e o boot para aqui (set -e),
# para o app não subir sem ninguém que consiga entrar no painel.
echo "Conferindo dados iniciais..."
if ! php artisan db:seed --force; then
    echo "ERRO: o seed falhou. Em produção, ADMIN_EMAIL e ADMIN_PASSWORD precisam estar no ambiente. Veja a mensagem acima."
    exit 1
fi

echo "Limpando caches..."
php artisan config:clear
php artisan route:clear
php artisan view:clear
php artisan cache:clear

# Solta trava de tarefa agendada que tenha ficado presa quando o container anterior
# morreu no meio de uma rodada. O cache:clear acima não limpa essas travas.
php artisan schedule:clear-cache || true

PORT=${PORT:-8000}
# SERVER_MODE escolhe o servidor: `serve` (padrão, servidor embutido do PHP) ou
# `fpm` (nginx + php-fpm + supervisor, atende muitas requisições ao mesmo tempo).
SERVER_MODE=${SERVER_MODE:-serve}
echo "SERVER_MODE=$SERVER_MODE (porta $PORT)"

if [ "$SERVER_MODE" = "fpm" ]; then
    export PHP_FPM_MAX_CHILDREN=${PHP_FPM_MAX_CHILDREN:-12}
    echo "Modo fpm: nginx na porta $PORT, php-fpm com $PHP_FPM_MAX_CHILDREN processos."

    mkdir -p /run
    # envsubst só troca ${PORT}, para não mexer nas variáveis do próprio nginx.
    envsubst '${PORT}' < docker/nginx.conf > /etc/nginx/http.d/default.conf
    # A imagem traz pools padrão que escutam na porta 9000. Trocamos pelo nosso.
    rm -f /usr/local/etc/php-fpm.d/www.conf /usr/local/etc/php-fpm.d/zz-docker.conf
    envsubst '${PHP_FPM_MAX_CHILDREN}' < docker/php-fpm.pool.conf > /usr/local/etc/php-fpm.d/www.conf

    # O supervisor vira o processo principal: php-fpm, nginx e agendador.
    exec supervisord -c docker/supervisord.conf
else
    # Agendador genérico do Laravel (tarefas de routes/console.php), saída no log do container.
    echo "Modo serve: iniciando o agendador..."
    php artisan schedule:work &
    SCHEDULER_PID=$!
    trap 'kill $SCHEDULER_PID 2>/dev/null || true' EXIT TERM INT

    # PHP_CLI_SERVER_WORKERS sobe vários processos em paralelo. Só vale com --no-reload.
    WORKERS=${PHP_CLI_SERVER_WORKERS:-1}
    echo "Servidor embutido na porta $PORT (processos: $WORKERS)..."
    php artisan serve --host=0.0.0.0 --port=$PORT --no-reload
fi
