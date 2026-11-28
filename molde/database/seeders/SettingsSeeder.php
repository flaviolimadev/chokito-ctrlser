<?php

namespace Database\Seeders;

use App\Models\Setting;
use Illuminate\Database\Seeder;

/**
 * Configurações iniciais. Só cria o que não existe: nunca sobrescreve o que o
 * administrador já mudou no painel.
 */
class SettingsSeeder extends Seeder
{
    public function run(): void
    {
        $padrao = [
            // O nome do app vem de BRAND_NOME (variável de ambiente), não daqui.
            ['key' => 'app.slogan', 'value' => '', 'group' => 'geral', 'is_public' => true, 'description' => 'Frase abaixo do nome na Vitrine. Vazio usa BRAND_DESCRICAO.'],
            ['key' => 'contato.email', 'value' => '', 'group' => 'contato', 'is_public' => true, 'description' => 'E-mail de contato no rodapé do app. Vazio esconde.'],
            ['key' => 'contato.link', 'value' => '', 'group' => 'contato', 'is_public' => true, 'description' => 'Link de comunidade ou atendimento (https://...) no rodapé. Vazio esconde o botão.'],
        ];

        foreach ($padrao as $s) {
            Setting::firstOrCreate(['key' => $s['key']], $s);
        }

        $this->limparExemplosAntigos();
    }

    /**
     * Versões antigas do molde gravavam textos de exemplo que agora aparecem no
     * rodapé e na Vitrine. Só limpa quando o valor ainda é exatamente o exemplo
     * antigo: o que o administrador escreveu fica como está. Salva pelo modelo
     * para o cache das configurações públicas ser renovado.
     */
    private function limparExemplosAntigos(): void
    {
        $antigos = [
            'contato.email' => 'contato@exemplo.com',
            'app.slogan'    => 'Tudo o que você procura em um só lugar.',
        ];

        foreach ($antigos as $key => $exemplo) {
            $s = Setting::where('key', $key)->first();
            if ($s && trim((string) $s->value) === $exemplo) {
                $s->value = '';
                $s->save();
            }
        }
    }
}
