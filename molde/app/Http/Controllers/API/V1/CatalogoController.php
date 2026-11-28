<?php

namespace App\Http\Controllers\API\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ItemResource;
use App\Models\Category;
use App\Models\Favorite;
use App\Models\Item;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CatalogoController extends Controller
{
    /** Usuário do token, se houver. As rotas públicas aceitam visitante. */
    private function usuario(Request $request): ?User
    {
        $user = $request->user('sanctum');

        return $user instanceof User ? $user : null;
    }

    private function marcarFavoritos(?User $user): void
    {
        ItemResource::$favoritos = $user
            ? Favorite::where('user_id', $user->id)->pluck('item_id')->map(fn ($id) => (int) $id)->all()
            : null;
    }

    public function categorias(): JsonResponse
    {
        $categorias = Category::ativas()
            ->withCount(['items' => fn ($q) => $q->where('ativo', true)])
            ->orderBy('ordem')
            ->orderBy('nome')
            ->get(['id', 'nome', 'slug', 'descricao']);

        return response()->json([
            'data' => $categorias->map(fn (Category $c) => [
                'id'        => $c->id,
                'nome'      => $c->nome,
                'slug'      => $c->slug,
                'descricao' => $c->descricao,
                'total'     => (int) $c->items_count,
            ])->values(),
        ]);
    }

    public function itens(Request $request): JsonResponse
    {
        $request->validate([
            'categoria' => ['nullable', 'string', 'max:120'],
            'busca'     => ['nullable', 'string', 'max:100'],
            'por_pagina' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = Item::ativos()
            ->with('category')
            ->where(fn ($q) => $q->whereNull('category_id')
                ->orWhereHas('category', fn ($c) => $c->where('ativo', true)));

        if ($slug = $request->input('categoria')) {
            $query->whereHas('category', fn ($c) => $c->where('slug', $slug));
        }

        if ($busca = trim((string) $request->input('busca'))) {
            $termo = '%' . str_replace(['%', '_'], ['\%', '\_'], $busca) . '%';
            // whereLike sem diferenciar maiúscula: vira ILIKE no Postgres e LIKE no SQLite.
            $query->where(fn ($q) => $q->whereLike('titulo', $termo, caseSensitive: false)
                ->orWhereLike('descricao', $termo, caseSensitive: false));
        }

        $this->marcarFavoritos($this->usuario($request));

        $pagina = $query->latest('id')->paginate((int) $request->input('por_pagina', 12));

        return ItemResource::collection($pagina)->response();
    }

    public function item(Request $request, int $item): JsonResponse
    {
        $registro = Item::ativos()->with('category')->find($item);

        if (! $registro || ($registro->category && ! $registro->category->ativo)) {
            return response()->json(['message' => 'Item não encontrado.'], 404);
        }

        $this->marcarFavoritos($this->usuario($request));

        return response()->json(['data' => ItemResource::make($registro)->resolve()]);
    }

    public function favoritos(Request $request): JsonResponse
    {
        $user = $request->user();

        $itens = Item::ativos()
            ->with('category')
            ->whereHas('favorites', fn ($q) => $q->where('user_id', $user->id))
            ->latest('id')
            ->get();

        $this->marcarFavoritos($user);

        return response()->json(['data' => ItemResource::collection($itens)->resolve()]);
    }

    public function favoritar(Request $request, int $item): JsonResponse
    {
        if (! Item::ativos()->whereKey($item)->exists()) {
            return response()->json(['message' => 'Item não encontrado.'], 404);
        }

        Favorite::firstOrCreate(['user_id' => $request->user()->id, 'item_id' => $item]);

        return response()->json(['message' => 'Item salvo nos favoritos.', 'favorito' => true]);
    }

    public function desfavoritar(Request $request, int $item): JsonResponse
    {
        Favorite::where('user_id', $request->user()->id)->where('item_id', $item)->delete();

        return response()->json(['message' => 'Item removido dos favoritos.', 'favorito' => false]);
    }
}
