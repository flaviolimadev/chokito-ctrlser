<?php

namespace App\Filament\Pages\Auth;

use App\Helpers\Contato;
use Filament\Pages\Auth\Login;

/**
 * Login do painel com o e-mail no mesmo padrão da API (minúsculas, sem espaço).
 * Sem isso, quem digita o e-mail com maiúscula não entra no Postgres, que diferencia caixa.
 */
class Entrar extends Login
{
    protected function getCredentialsFromFormData(array $data): array
    {
        return [
            'email'    => Contato::email($data['email'] ?? null),
            'password' => $data['password'] ?? null,
        ];
    }
}
