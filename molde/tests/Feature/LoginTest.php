<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LoginTest extends TestCase
{
    use RefreshDatabase;

    private function criarConta(): User
    {
        return User::factory()->create([
            'email'    => 'joao@exemplo.com',
            'password' => 'senha-certa-1',
        ]);
    }

    public function test_login_com_senha_certa_devolve_token_que_funciona(): void
    {
        $this->criarConta();

        $token = $this->postJson('/api/v1/auth/login', [
            'email'    => ' JOAO@exemplo.com',
            'password' => 'senha-certa-1',
        ])->assertOk()->json('token');

        $this->assertNotEmpty($token);

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'joao@exemplo.com');
    }

    public function test_login_com_senha_errada_nao_revela_se_email_existe(): void
    {
        $this->criarConta();

        $errada = $this->postJson('/api/v1/auth/login', [
            'email'    => 'joao@exemplo.com',
            'password' => 'senha-errada',
        ])->assertStatus(401);

        $inexistente = $this->postJson('/api/v1/auth/login', [
            'email'    => 'ninguem@exemplo.com',
            'password' => 'senha-errada',
        ])->assertStatus(401);

        $this->assertSame($errada->json('message'), $inexistente->json('message'));
        $this->assertArrayNotHasKey('token', $errada->json());
    }

    public function test_sair_invalida_o_token(): void
    {
        $this->criarConta();

        $token = $this->postJson('/api/v1/auth/login', [
            'email'    => 'joao@exemplo.com',
            'password' => 'senha-certa-1',
        ])->json('token');

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

        // O guard guarda o usuário da requisição anterior: limpa antes de conferir.
        $this->app['auth']->forgetGuards();

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertStatus(401);
    }

    public function test_rota_protegida_sem_token_responde_401(): void
    {
        $this->getJson('/api/v1/auth/me')->assertStatus(401);
        $this->getJson('/api/v1/catalogo/favoritos')->assertStatus(401);
    }

    public function test_limite_de_tentativas_de_login(): void
    {
        $this->criarConta();

        // O balde por IP e conta aceita 25 tentativas por minuto.
        for ($i = 1; $i <= 25; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email'    => 'joao@exemplo.com',
                'password' => 'errada-' . $i,
            ])->assertStatus(401);
        }

        // A próxima é barrada, mesmo com a senha certa.
        $this->postJson('/api/v1/auth/login', [
            'email'    => 'joao@exemplo.com',
            'password' => 'senha-certa-1',
        ])->assertStatus(429);
    }

    public function test_limite_de_cadastros_para_o_mesmo_email(): void
    {
        // O balde por IP e e-mail aceita 15 tentativas em 10 minutos.
        for ($i = 1; $i <= 15; $i++) {
            $this->postJson('/api/v1/auth/register', [
                'name'  => 'Teste',
                'email' => 'alvo@exemplo.com',
            ])->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/register', [
            'name'                  => 'Teste',
            'email'                 => 'alvo@exemplo.com',
            'password'              => 'senha-forte-1',
            'password_confirmation' => 'senha-forte-1',
        ])->assertStatus(429);
    }
}
