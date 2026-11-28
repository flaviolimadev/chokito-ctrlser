<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // A SPA usa token Bearer (localStorage): visitante sem token recebe 401 na API.

        // IP real do visitante atrás de uma CDN. Precisa ser o primeiro da pilha,
        // antes de qualquer limitador. Ver RealIpBehindCdn.
        $middleware->prepend(\App\Http\Middleware\RealIpBehindCdn::class);

        // Confia nos proxies da hospedagem (contêiner atrás de proxy reverso).
        $middleware->trustProxies(at: '*', headers: \Illuminate\Http\Request::HEADER_X_FORWARDED_FOR |
            \Illuminate\Http\Request::HEADER_X_FORWARDED_HOST |
            \Illuminate\Http\Request::HEADER_X_FORWARDED_PORT |
            \Illuminate\Http\Request::HEADER_X_FORWARDED_PROTO);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Mensagens da API em português (o Laravel as devolve em inglês).
        // Só para quem pede JSON: o painel Filament e as páginas web seguem o fluxo normal.
        $exceptions->render(function (\Illuminate\Auth\AuthenticationException $e, \Illuminate\Http\Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json(['message' => __('api.nao_autenticado')], 401);
            }
        });

        $exceptions->render(function (\Illuminate\Http\Exceptions\ThrottleRequestsException $e, \Illuminate\Http\Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json(['message' => __('api.muitas_tentativas')], 429, $e->getHeaders());
            }
        });
    })->create();
