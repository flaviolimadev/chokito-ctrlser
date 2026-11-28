<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MensagensDaApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_rota_privada_sem_token_responde_401_em_portugues(): void
    {
        $this->getJson('/api/v1/auth/me')
            ->assertStatus(401)
            ->assertExactJson(['message' => 'Você precisa entrar para acessar este recurso.']);
    }

    public function test_limite_de_tentativas_responde_429_em_portugues(): void
    {
        User::factory()->create(['email' => 'joao@exemplo.com', 'password' => 'senha-certa-1']);

        // O balde por IP e conta do login aceita 25 tentativas por minuto.
        for ($i = 1; $i <= 25; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email'    => 'joao@exemplo.com',
                'password' => 'errada-' . $i,
            ])->assertStatus(401);
        }

        $resposta = $this->postJson('/api/v1/auth/login', [
            'email'    => 'joao@exemplo.com',
            'password' => 'senha-certa-1',
        ]);

        $resposta->assertStatus(429)
            ->assertExactJson(['message' => 'Muitas tentativas. Aguarde um pouco e tente de novo.']);
        $this->assertNotNull($resposta->headers->get('Retry-After'));
    }
}
