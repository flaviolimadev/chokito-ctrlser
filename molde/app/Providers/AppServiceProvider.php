<?php

namespace App\Providers;

use App\Models\Category;
use App\Models\Item;
use App\Models\Setting;
use App\Models\User;
use App\Observers\ModelActivityObserver;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        $this->limitadores();

        // Não grava last_used_at a cada requisição (menos escrita no banco).
        Sanctum::usePersonalAccessTokenModel(\App\Models\PersonalAccessToken::class);

        // Registro de atividade dos modelos principais.
        foreach ([User::class, Category::class, Item::class, Setting::class] as $model) {
            $model::observe(ModelActivityObserver::class);
        }
    }

    /**
     * Limitadores de cadastro e login, usados como `throttle:cadastro` e
     * `throttle:login` nas rotas públicas.
     *
     * Atrás de uma CDN o IP que o Laravel enxerga pode ser o da borda,
     * compartilhado por muita gente. Um balde único por IP derrubaria o
     * cadastro de todos ao mesmo tempo. Por isso cada rota usa vários baldes:
     *   1) IP e alvo: quem erra e tenta de novo tem folga;
     *   2) IP real: teto adaptativo, aperta sozinho quando o IP real chega;
     *   3) IP da borda: teto folgado para quem forja o cabeçalho do IP real;
     *   4) alvo sozinho: trocar de IP não zera o limite do mesmo e-mail.
     * A requisição é barrada se qualquer balde estourar.
     * Os números são um ponto de partida: meça o tráfego do seu app antes de mudar.
     */
    private function limitadores(): void
    {
        RateLimiter::for('cadastro', function (Request $request) {
            // `is_scalar` porque o limitador roda antes da validação: um campo
            // enviado como lista quebraria a conversão para texto.
            $email = $request->input('email');
            $alvo = is_scalar($email) ? strtolower(trim((string) $email)) : '';

            // O teto por IP só aperta quando o IP é real (ver RealIpBehindCdn).
            $ipReal = (bool) $request->attributes->get('ip_real', false);
            $tetoPorIp = $ipReal ? 10 : 150;
            $ipBorda = (string) $request->attributes->get('ip_borda', '') ?: $request->ip();

            $baldes = [
                Limit::perMinutes(10, 15)->by('cad:' . $request->ip() . '|' . $alvo),
                Limit::perMinutes(10, $tetoPorIp)->by('cad-ip:' . $request->ip()),
                // Amarrado ao IP que abriu a conexão: forjar o cabeçalho do IP real
                // não cria baldes infinitos.
                Limit::perMinutes(10, 150)->by('cad-borda:' . $ipBorda),
            ];

            if ($alvo !== '') {
                $baldes[] = Limit::perMinutes(10, 15)->by('cad-alvo:' . $alvo);
            }

            return $baldes;
        });

        RateLimiter::for('login', function (Request $request) {
            // Mesmo desenho do cadastro. O alvo é a conta (e-mail). Os tetos por IP
            // são mais folgados porque várias pessoas no mesmo IP entram com frequência;
            // quem segura tentativa em massa de senha é o balde da conta.
            $email = $request->input('email');
            $conta = is_scalar($email) ? strtolower(trim((string) $email)) : '';
            $ipBorda = (string) $request->attributes->get('ip_borda', '') ?: $request->ip();

            $baldes = [
                Limit::perMinute(25)->by('login:' . $request->ip() . '|' . $conta),
                Limit::perMinute(200)->by('login-ip:' . $request->ip()),
                Limit::perMinute(200)->by('login-borda:' . $ipBorda),
            ];

            if ($conta !== '') {
                $baldes[] = Limit::perMinute(30)->by('login-conta:' . $conta);
            }

            return $baldes;
        });
    }
}
