<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ItemResource extends JsonResource
{
    /** Ids dos itens favoritados por quem está logado (null = visitante). */
    public static ?array $favoritos = null;

    public function toArray(Request $request): array
    {
        return [
            'id'          => $this->id,
            'titulo'      => $this->titulo,
            'descricao'   => $this->descricao,
            'imagem_url'  => $this->imagemUrl(),
            'preco_texto' => $this->preco_texto,
            'categoria'   => $this->whenLoaded('category', fn () => $this->category ? [
                'id'   => $this->category->id,
                'nome' => $this->category->nome,
                'slug' => $this->category->slug,
            ] : null),
            'favorito'    => self::$favoritos === null ? false : in_array($this->id, self::$favoritos, true),
            'criado_em'   => optional($this->created_at)->toIso8601String(),
        ];
    }
}
