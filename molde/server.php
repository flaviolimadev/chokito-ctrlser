<?php

/**
 * Roteador do servidor embutido do PHP (php artisan serve).
 *
 * Não grava nada em disco: arquivo estático real sai direto de public/,
 * o resto vai para o Laravel. A raiz (URI vazia ou "/") sempre vai para o Laravel,
 * porque alguns proxies mandam REQUEST_URI vazio e o PHP tentaria servir a pasta.
 */

$uri = urldecode(
    parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/'
);

if ($uri === '' || $uri === '/') {
    require_once __DIR__ . '/public/index.php';
    return;
}

// is_file não aceita pasta, só arquivo de verdade.
if (is_file(__DIR__ . '/public' . $uri)) {
    return false;
}

require_once __DIR__ . '/public/index.php';
