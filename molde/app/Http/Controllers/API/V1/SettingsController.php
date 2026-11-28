<?php

namespace App\Http\Controllers\API\V1;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class SettingsController extends Controller
{
    /**
     * Configurações públicas, agrupadas por grupo. Só sai o que estiver marcado
     * como público no painel. Cache de 60 segundos, limpo ao salvar.
     */
    public function index(): JsonResponse
    {
        $data = Cache::remember(Setting::CACHE_KEY, 60, function () {
            $grupos = [];

            Setting::query()
                ->where('is_public', true)
                ->orderBy('key')
                ->get(['key', 'value', 'group'])
                ->each(function (Setting $s) use (&$grupos) {
                    $grupos[$s->group ?: 'geral'][$s->key] = $s->value;
                });

            return $grupos;
        });

        return response()->json(['settings' => $data]);
    }
}
