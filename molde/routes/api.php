<?php

use App\Http\Controllers\API\V1\AuthController;
use App\Http\Controllers\API\V1\CatalogoController;
use App\Http\Controllers\API\V1\ProfileController;
use App\Http\Controllers\API\V1\SettingsController;
use Illuminate\Support\Facades\Route;

Route::get('health', fn () => response()->json(['ok' => true]));

Route::prefix('v1')->group(function () {

    // Rotas públicas.
    // Cadastro e login usam limitadores nomeados (AppServiceProvider), nunca
    // `throttle:N,M` simples: atrás de uma CDN o IP visto pode ser compartilhado.
    Route::post('auth/register', [AuthController::class, 'register'])
        ->middleware('throttle:cadastro');
    Route::post('auth/login', [AuthController::class, 'login'])
        ->middleware('throttle:login');

    Route::get('settings', [SettingsController::class, 'index']);

    // Catálogo público (app de exemplo).
    Route::get('catalogo/categorias', [CatalogoController::class, 'categorias']);
    Route::get('catalogo/itens', [CatalogoController::class, 'itens']);
    Route::get('catalogo/itens/{item}', [CatalogoController::class, 'item'])
        ->whereNumber('item');

    // Rotas autenticadas.
    Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('auth/me', [AuthController::class, 'me']);

        Route::get('profile', [ProfileController::class, 'show']);
        Route::put('profile', [ProfileController::class, 'update']);
        // POST aceita envio de foto (multipart), que o PHP não lê em PUT.
        Route::post('profile', [ProfileController::class, 'update']);
        Route::post('profile/change-password', [ProfileController::class, 'changePassword']);

        Route::get('catalogo/favoritos', [CatalogoController::class, 'favoritos']);
        Route::post('catalogo/itens/{item}/favorito', [CatalogoController::class, 'favoritar'])
            ->whereNumber('item');
        Route::delete('catalogo/itens/{item}/favorito', [CatalogoController::class, 'desfavoritar'])
            ->whereNumber('item');
    });
});
