<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PainelTest extends TestCase
{
    use RefreshDatabase;

    public function test_visitante_vai_para_o_login_do_painel(): void
    {
        $this->get('/admin')->assertRedirect('/admin/login');
    }

    public function test_conta_comum_nao_entra_no_painel(): void
    {
        $user = User::factory()->create(['role' => 'user']);

        $this->actingAs($user)->get('/admin')->assertForbidden();
        $this->actingAs($user)->get('/admin/items')->assertForbidden();
    }

    public function test_administrador_entra_no_painel(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->get('/admin')->assertOk();
    }

    public function test_cadastro_pela_api_nunca_ganha_acesso_ao_painel(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name'                  => 'Ana',
            'email'                 => 'ana@exemplo.com',
            'password'              => 'senha-forte-1',
            'password_confirmation' => 'senha-forte-1',
            'role'                  => 'admin',
        ])->assertCreated();

        $ana = User::where('email', 'ana@exemplo.com')->firstOrFail();

        $this->actingAs($ana)->get('/admin')->assertForbidden();
    }
}
