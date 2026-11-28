<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * IP real do visitante atrás de uma CDN.
 *
 * Muitas hospedagens descartam os cabeçalhos de IP vindos da CDN e gravam o IP de
 * quem abriu a conexão, que é a borda da CDN. Sem correção, todo limite por IP vira
 * um balde único dividido entre todos os visitantes daquele ponto de presença.
 * A solução é a CDN enviar o IP do visitante num cabeçalho próprio (regra de borda
 * que adiciona `X-Visitor-IP`). Quando o cabeçalho não existe, nada muda.
 *
 * Roda antes de qualquer limitador (topo da pilha global).
 */
class RealIpBehindCdn
{
    private const HEADERS = ['X-Visitor-IP'];

    public function handle(Request $request, Closure $next): Response
    {
        // Quem realmente abriu a conexão. Guardado porque o cabeçalho acima pode ser
        // forjado: o teto amarrado à borda garante que forjar nunca dá mais folga do
        // que não mandar cabeçalho nenhum. Lido antes de apagar o X-Forwarded-For.
        $request->attributes->set('ip_borda', $this->ipDaBorda($request));

        foreach (self::HEADERS as $nome) {
            $ip = trim((string) $request->headers->get($nome, ''));

            if ($ip === '' || filter_var($ip, FILTER_VALIDATE_IP) === false) {
                continue;
            }

            $request->server->set('REMOTE_ADDR', $ip);
            // Um X-Forwarded-For forjado seria usado no lugar do IP real por causa
            // do trustProxies. Removido.
            $request->headers->remove('X-Forwarded-For');
            $request->headers->remove('Forwarded');
            // Com IP real os limitadores podem apertar o teto por IP.
            $request->attributes->set('ip_real', true);
            break;
        }

        return $next($request);
    }

    /**
     * IP de quem falou com o proxy da hospedagem. Não usa $request->ip() porque este
     * middleware roda antes do TrustProxies, e ali o REMOTE_ADDR é o do próprio proxy.
     * O X-Forwarded-For é lido do fim para o começo: o último item é o que o proxy viu,
     * o único que o cliente não consegue forjar. Sem cabeçalho, vale o REMOTE_ADDR.
     */
    private function ipDaBorda(Request $request): string
    {
        $cadeia = trim((string) $request->headers->get('X-Forwarded-For', ''));

        if ($cadeia !== '') {
            $saltos = array_map('trim', explode(',', $cadeia));
            $ultimo = (string) end($saltos);

            if (filter_var($ultimo, FILTER_VALIDATE_IP) !== false) {
                return $ultimo;
            }
        }

        return (string) $request->server->get('REMOTE_ADDR', '');
    }
}
