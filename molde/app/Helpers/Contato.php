<?php

namespace App\Helpers;

use App\Models\User;
use Closure;

/**
 * Padrão único de e-mail e telefone para API, painel e comandos.
 * E-mail: minúsculas e sem espaço nas pontas. Telefone: só dígitos, vazio vira null.
 */
class Contato
{
    public static function email(mixed $valor): ?string
    {
        if (! is_scalar($valor)) {
            return null;
        }

        $email = strtolower(trim((string) $valor));

        return $email === '' ? null : $email;
    }

    public static function telefone(mixed $valor): ?string
    {
        if (! is_scalar($valor)) {
            return null;
        }

        $digitos = preg_replace('/\D/', '', (string) $valor);

        return $digitos === '' ? null : $digitos;
    }

    /**
     * Regra de unicidade que compara o valor já normalizado. A regra "unique"
     * comum do formulário compara o texto como digitado (telefone com máscara, e-mail com maiúscula)
     * e deixa passar duplicados que o banco recusa depois com erro 500.
     */
    public static function unicoEm(string $coluna, ?int $ignorarId = null): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) use ($coluna, $ignorarId): void {
            $normalizado = $coluna === 'phone' ? self::telefone($value) : self::email($value);

            if ($normalizado === null) {
                return;
            }

            $existe = User::query()
                ->where($coluna, $normalizado)
                ->when($ignorarId, fn ($q) => $q->whereKeyNot($ignorarId))
                ->exists();

            if ($existe) {
                $fail($coluna === 'phone' ? 'Este telefone já está cadastrado.' : 'Este e-mail já está cadastrado.');
            }
        };
    }
}
