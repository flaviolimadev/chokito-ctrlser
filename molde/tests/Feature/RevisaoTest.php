<?php

namespace Tests\Feature;

use App\Helpers\ActivityLogger;
use App\Models\Item;
use App\Models\Setting;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RevisaoTest extends TestCase
{
    use RefreshDatabase;

    public function test_mensagem_de_validacao_sai_em_portugues(): void
    {
        $this->app->setLocale('pt_BR');

        $this->assertSame('O campo e-mail é obrigatório.', __('validation.required', ['attribute' => 'e-mail']));
        $this->assertSame('E-mail ou senha incorretos.', __('auth.failed'));
    }

    public function test_demo_entra_uma_vez_e_nao_volta_depois_de_apagado(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->assertGreaterThan(0, Item::count());
        $this->assertTrue(Setting::where('key', 'sistema.demo_semeado')->exists());
        $this->assertTrue(User::where('role', 'admin')->exists());

        Item::query()->delete();
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(0, Item::count());
    }

    public function test_banco_que_ja_tinha_admin_ganha_so_o_marcador_sem_demo(): void
    {
        User::factory()->create(['role' => 'admin']);

        $this->seed(DatabaseSeeder::class);

        $this->assertSame(0, Item::count());
        $this->assertTrue(Setting::where('key', 'sistema.demo_semeado')->exists());
    }

    public function test_seed_limpa_so_os_textos_de_exemplo_antigos(): void
    {
        Setting::create(['key' => 'contato.email', 'value' => 'contato@exemplo.com', 'group' => 'contato', 'is_public' => true]);
        Setting::create(['key' => 'app.slogan', 'value' => 'Slogan que o cliente escreveu.', 'group' => 'geral', 'is_public' => true]);

        $this->seed(DatabaseSeeder::class);

        $this->assertSame('', (string) Setting::get('contato.email'));
        $this->assertSame('Slogan que o cliente escreveu.', Setting::get('app.slogan'));
    }

    public function test_email_e_telefone_ficam_no_padrao_unico(): void
    {
        $user = User::factory()->create(['email' => ' Ana@Exemplo.com ', 'phone' => '(00) 1234-5678']);

        $this->assertSame('ana@exemplo.com', $user->email);
        $this->assertSame('0012345678', $user->phone);

        $user->update(['phone' => '']);
        $this->assertNull($user->fresh()->phone);
    }

    public function test_log_de_atividade_nao_guarda_senha_nem_token(): void
    {
        $user = User::factory()->create(['password' => 'senha-antiga-1']);
        $user->update(['password' => 'senha-nova-123', 'remember_token' => 'abc']);

        $log = ActivityLogger::logUpdated($user);

        $this->assertSame('[oculto]', $log->new_values['password']);
        $this->assertArrayNotHasKey('remember_token', $log->new_values);

        $criado = ActivityLogger::logCreated($user);
        $this->assertSame('[oculto]', $criado->new_values['password']);
    }

    public function test_trocar_senha_derruba_as_outras_sessoes(): void
    {
        $user = User::factory()->create(['password' => 'senha-antiga-1']);
        $outro = $user->createToken('outro')->plainTextToken;
        $atual = $user->createToken('atual')->plainTextToken;

        $this->withToken($atual)->postJson('/api/v1/profile/change-password', [
            'current_password'      => 'senha-antiga-1',
            'password'              => 'senha-nova-123',
            'password_confirmation' => 'senha-nova-123',
        ])->assertOk();

        $this->assertSame(1, $user->tokens()->count());
        $this->assertSame('atual', $user->tokens()->first()->name);
        $this->assertNotEmpty($outro);
    }
}
