<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CadastroTest extends TestCase
{
    use RefreshDatabase;

    private function dados(array $extra = []): array
    {
        return array_merge([
            'name'                  => 'Maria Souza',
            'email'                 => 'Maria@Exemplo.com ',
            'phone'                 => '(11) 3333-4444',
            'password'              => 'senha-forte-1',
            'password_confirmation' => 'senha-forte-1',
        ], $extra);
    }

    public function test_cadastro_cria_conta_comum_e_devolve_token(): void
    {
        $resposta = $this->postJson('/api/v1/auth/register', $this->dados());

        $resposta->assertCreated()
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email']]);

        $user = User::where('email', 'maria@exemplo.com')->first();
        $this->assertNotNull($user, 'o e-mail deve ser gravado em minúsculas e sem espaços');
        $this->assertSame('1133334444', $user->phone);
        $this->assertSame('user', $user->role);
        $this->assertFalse($user->isAdmin());
        $this->assertNotSame('senha-forte-1', $user->password);
    }

    public function test_cadastro_nao_aceita_promover_a_admin(): void
    {
        $this->postJson('/api/v1/auth/register', $this->dados(['role' => 'admin']))
            ->assertCreated();

        $this->assertSame('user', User::where('email', 'maria@exemplo.com')->value('role'));
    }

    public function test_cadastro_recusa_email_repetido(): void
    {
        User::factory()->create(['email' => 'maria@exemplo.com']);

        $this->postJson('/api/v1/auth/register', $this->dados())
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');
    }

    public function test_cadastro_recusa_senha_curta_ou_diferente(): void
    {
        $this->postJson('/api/v1/auth/register', $this->dados([
            'password'              => 'curta',
            'password_confirmation' => 'outra',
        ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('password');

        $this->assertSame(0, User::count());
    }

    public function test_cadastro_recusa_nome_com_html(): void
    {
        $this->postJson('/api/v1/auth/register', $this->dados(['name' => '<script>x</script>']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }
}
