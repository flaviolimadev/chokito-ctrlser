# Etapa 1: Node compila a tela
FROM node:22-alpine AS frontend

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . ./
RUN npm run build

# Etapa 2: PHP de produção
# A imagem fpm traz o php-fpm e o php de terminal. O servidor é escolhido no start.sh
# pela variável SERVER_MODE: `serve` (padrão) ou `fpm` (nginx + php-fpm + supervisor).
FROM php:8.3-fpm-alpine AS app

# Pacotes do sistema. nginx, supervisor e gettext (envsubst) só são usados no modo fpm.
RUN apk add --no-cache \
    bash \
    git \
    curl \
    nginx \
    supervisor \
    gettext \
    libpng-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    libzip-dev \
    oniguruma-dev \
    postgresql-dev \
    icu-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j$(nproc) \
        pdo \
        pdo_pgsql \
        pgsql \
        mbstring \
        zip \
        exif \
        pcntl \
        bcmath \
        gd \
        intl \
        opcache

# Limites de envio de arquivo e memória do PHP (a imagem vem sem php.ini).
COPY docker/php.ini /usr/local/etc/php/conf.d/zz-app.ini

# Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# Dependências PHP em camada separada, para aproveitar cache
COPY composer.json composer.lock ./
RUN composer install --no-dev --optimize-autoloader --no-interaction --no-scripts

# Código do app
COPY . ./

# Tela compilada na etapa 1
COPY --from=frontend /app/public/build ./public/build

# Permissões
RUN mkdir -p storage/framework/{sessions,views,cache/data} storage/logs bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache

# Scripts do composer depois do autoload
RUN composer run-script post-autoload-dump || true

EXPOSE 8000

CMD ["bash", "start.sh"]
