<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\User;

class CreateAdminUser extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'admin:create {name} {email} {password}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Criar um novo usuário administrador';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $name = $this->argument('name');
        $email = strtolower(trim((string) $this->argument('email')));
        $password = $this->argument('password');

        // Verificar se o email já existe
        if (User::where('email', $email)->exists()) {
            $this->error("Usuário com email {$email} já existe!");
            return 1;
        }

        // Criar o usuário admin
        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'role' => 'admin',
        ]);

        $this->info("Usuário admin criado com sucesso!");
        $this->info("Nome: {$user->name}");
        $this->info("Email: {$user->email}");
        $this->info("Role: {$user->role}");

        return 0;
    }
}
