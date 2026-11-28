<?php

use Illuminate\Support\Facades\Route;

// Casca da SPA, igual para todo visitante e por isso cacheável na borda.
// A autenticação é por token Bearer guardado no navegador: a casca não usa sessão
// nem CSRF, então não precisa acordar o PHP a cada acesso. Com `max-age=120` a CDN
// guarda a casca por 2 minutos. Os arquivos em /build/* têm hash no nome.
//
// Os middlewares de sessão saem só desta rota: resposta com cookie a CDN não guarda.
// Regra que vem junto: a casca nunca carrega dado de usuário (nome, token). Esse dado
// o front busca na API depois de montar.
//
// Antes de ligar cache amplo na CDN, crie a regra de não guardar para `/api/*` e
// `/admin/*`. O painel e qualquer resposta personalizada ficam fora deste coringa,
// que é o que o `^(?!admin|api)` garante.
Route::get('/{any}', fn () => response(view('spa'))
    ->header('Cache-Control', 'public, max-age=120, s-maxage=120'))
    ->withoutMiddleware([
        \Illuminate\Session\Middleware\StartSession::class,
        \Illuminate\View\Middleware\ShareErrorsFromSession::class,
        \Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class,
    ])
    ->where('any', '^(?!admin|api|livewire|storage|up$).*$');
