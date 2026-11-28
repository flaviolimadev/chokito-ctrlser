<?php

namespace App\Http\Requests\API\Auth;

use Illuminate\Foundation\Http\FormRequest;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $email = $this->input('email');
        $phone = $this->input('phone');

        $this->merge([
            'email' => is_scalar($email) ? strtolower(trim((string) $email)) : $email,
            'phone' => is_scalar($phone) && $phone !== '' ? preg_replace('/\D/', '', (string) $phone) : null,
        ]);
    }

    public function rules(): array
    {
        return [
            // Bloqueia só os caracteres perigosos para HTML e JSON. Acento, emoji e
            // parênteses passam: a tela escapa a saída.
            'name'     => ['required', 'string', 'max:100', 'not_regex:/[<>"]/u'],
            'email'    => ['required', 'email', 'max:150', 'unique:users,email'],
            'phone'    => ['nullable', 'string', 'regex:/^\d{10,15}$/', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required'      => 'O nome é obrigatório.',
            'name.max'           => 'O nome pode ter no máximo 100 caracteres.',
            'name.not_regex'     => 'O nome não pode conter os caracteres < > ou aspas.',
            'email.required'     => 'O e-mail é obrigatório.',
            'email.email'        => 'Informe um e-mail válido.',
            'email.unique'       => 'Este e-mail já está cadastrado.',
            'phone.regex'        => 'Informe um telefone válido, só números com DDD.',
            'phone.unique'       => 'Este telefone já está cadastrado.',
            'password.required'  => 'A senha é obrigatória.',
            'password.min'       => 'A senha deve ter no mínimo 8 caracteres.',
            'password.confirmed' => 'As senhas não coincidem.',
        ];
    }
}
