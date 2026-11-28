<?php

// Marca do app em fonte única. A view do SPA (resources/views/spa.blade.php)
// lê daqui e entrega ao front em window.__BRAND__; o front cai nos padrões de
// resources/js/lib/brand.ts quando a view não informa.
// Para trocar a marca, mude as variáveis BRAND_* no .env.

return [
    'nome'         => env('BRAND_NOME', env('APP_NAME', 'Seu App')),
    'nome_curto'   => env('BRAND_NOME_CURTO', env('BRAND_NOME', env('APP_NAME', 'Seu App'))),
    'descricao'    => env('BRAND_DESCRICAO', 'Catálogo com vitrine, favoritos e perfil.'),
    // Cor principal em hexadecimal (#rrggbb). Vira a cor primária de toda a interface.
    // Valor vazio (por exemplo BRAND_COR=#... sem aspas no .env) cai no padrão.
    'cor_principal' => env('BRAND_COR') ?: '#2563eb',
    // Caminho público do ícone e da imagem de compartilhamento (opcionais).
    'icone'        => env('BRAND_ICONE', '/favicon.svg'),
    'imagem_og'    => env('BRAND_IMAGEM_OG'),
];
