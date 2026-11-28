<?php

namespace Database\Seeders;

use App\Models\Item;
use App\Models\Setting;
use App\Models\User;
use RuntimeException;
use Throwable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Primeiro acesso do app. O start.sh chama este seeder a cada boot, então ele é
 * idempotente:
 *
 * 1) cria o administrador só se o e-mail ainda não existir (nunca regrava a senha).
 *    Em produção (APP_ENV=production), ADMIN_EMAIL e ADMIN_PASSWORD vêm só do .env:
 *    faltando um deles, e só quando for preciso criar o administrador, o seed falha
 *    com mensagem clara, sem criar usuário e sem gerar senha. Em ambiente local ou de
 *    teste, sem ADMIN_PASSWORD o seeder gera uma senha aleatória que NÃO é impressa
 *    nem gravada em lugar nenhum (regra da casa: segredo nunca vai para log).
 *    Se no fim não houver nenhum administrador, o seeder falha e o boot para;
 * 2) semeia os dados de demonstração uma única vez, SÓ em ambiente local ou de teste
 *    e só quando o banco acabou de ser criado nesta execução (não havia administrador
 *    antes). Em produção nunca entra dado de exemplo. O marcador `sistema.demo_semeado`
 *    impede que o catálogo de exemplo volte depois que o cliente apagar os itens.
 *    Falha no demo só gera aviso, não derruba o boot.
 *
 * E-mail, nome e senha vêm do .env (ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD).
 */
class AdminUserSeeder extends Seeder
{
    private const EMAIL_PADRAO = 'admin@exemplo.com';

    public function run(): void
    {
        $producao = app()->environment('production');
        $emailEnv = strtolower(trim((string) env('ADMIN_EMAIL', '')));
        $email = $emailEnv !== '' ? $emailEnv : self::EMAIL_PADRAO;

        // Banco recém criado = nenhum administrador antes desta execução. Só nele
        // o catálogo de demonstração pode ser semeado.
        $bancoNovo = ! User::where('role', 'admin')->exists();

        if (! User::where('email', $email)->exists()) {
            $senha = (string) env('ADMIN_PASSWORD', '');
            $gerada = $senha === '';

            if ($producao) {
                if ($emailEnv === '' || $emailEnv === self::EMAIL_PADRAO) {
                    throw new RuntimeException(
                        'ADMIN_EMAIL não definido (ou ainda é o e-mail de exemplo) em produção. '
                        . 'Preencha ADMIN_EMAIL no ambiente do serviço. Nenhum usuário foi criado.'
                    );
                }
                if ($gerada) {
                    throw new RuntimeException(
                        'ADMIN_PASSWORD está vazio em produção. Preencha ADMIN_PASSWORD no ambiente do serviço. '
                        . 'Nenhum usuário foi criado e nenhuma senha foi gerada.'
                    );
                }
            } elseif ($gerada) {
                // Ambiente local ou de teste: senha aleatória, nunca exibida nem gravada.
                $senha = Str::password(16, symbols: false);
            }

            User::create([
                'name'     => (string) env('ADMIN_NAME', 'Administrador'),
                'email'    => $email,
                'password' => $senha,
                'role'     => 'admin',
            ]);

            $this->command?->info("Administrador criado: {$email}");
            if ($gerada) {
                $this->command?->warn(
                    'ADMIN_PASSWORD estava vazio: o usuário foi criado com uma senha aleatória que não é exibida. '
                    . 'Para definir a sua, preencha ADMIN_PASSWORD no .env e rode php artisan migrate:fresh --seed '
                    . '(apaga o banco local), ou crie outro administrador com php artisan admin:create.'
                );
            }
        }

        if (! User::where('role', 'admin')->exists()) {
            throw new RuntimeException(
                "Nenhum administrador no banco. O e-mail {$email} (ADMIN_EMAIL) já existe sem papel admin: "
                . 'troque ADMIN_EMAIL ou rode php artisan admin:create.'
            );
        }

        $this->semearDemoUmaVez($bancoNovo);
    }

    private function semearDemoUmaVez(bool $bancoNovo): void
    {
        // Dado de exemplo nunca vai para o ar: em produção não semeia nem grava o marcador.
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $marcador = 'sistema.demo_semeado';

        if (Setting::where('key', $marcador)->exists()) {
            return;
        }

        try {
            // Banco que já tinha administrador (app atualizado de uma versão sem o
            // marcador) só ganha o marcador: o catálogo que o cliente esvaziou não volta.
            if ($bancoNovo && Item::count() === 0) {
                $this->command?->info('Primeiro boot: semeando dados de demonstração.');
                $this->call(CatalogoDemoSeeder::class);
            }
        } catch (Throwable $e) {
            $this->command?->warn('Dados de demonstração não foram semeados: ' . $e->getMessage());

            return;
        }

        Setting::updateOrCreate(['key' => $marcador], [
            'value'       => now()->toIso8601String(),
            'group'       => 'sistema',
            'is_public'   => false,
            'description' => 'Data em que o catálogo de demonstração foi semeado. Enquanto existir, o demo não volta.',
        ]);
    }
}
