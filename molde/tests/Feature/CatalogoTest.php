<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Item;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CatalogoTest extends TestCase
{
    use RefreshDatabase;

    private Category $livros;
    private Category $oculta;
    private Item $romance;
    private Item $poesia;
    private Item $inativo;
    private Item $daOculta;

    protected function setUp(): void
    {
        parent::setUp();

        $this->livros = Category::create(['nome' => 'Livros', 'ordem' => 1]);
        $this->oculta = Category::create(['nome' => 'Oculta', 'ativo' => false]);

        $this->romance  = Item::create(['category_id' => $this->livros->id, 'titulo' => 'Romance de verão', 'descricao' => 'Leve']);
        $this->poesia   = Item::create(['category_id' => $this->livros->id, 'titulo' => 'Poesia reunida']);
        $this->inativo  = Item::create(['category_id' => $this->livros->id, 'titulo' => 'Rascunho', 'ativo' => false]);
        $this->daOculta = Item::create(['category_id' => $this->oculta->id, 'titulo' => 'Fora da vitrine']);
    }

    public function test_lista_so_itens_ativos_de_categorias_ativas(): void
    {
        $ids = collect($this->getJson('/api/v1/catalogo/itens')->assertOk()->json('data'))
            ->pluck('id')->all();

        $this->assertEqualsCanonicalizing([$this->romance->id, $this->poesia->id], $ids);
    }

    public function test_categorias_mostram_total_de_itens_ativos(): void
    {
        $categorias = $this->getJson('/api/v1/catalogo/categorias')->assertOk()->json('data');

        $this->assertCount(1, $categorias);
        $this->assertSame('livros', $categorias[0]['slug']);
        $this->assertSame(2, $categorias[0]['total']);
    }

    public function test_filtra_por_categoria_e_busca(): void
    {
        $this->getJson('/api/v1/catalogo/itens?busca=poesia')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $this->poesia->id);

        $this->getJson('/api/v1/catalogo/itens?busca=POESIA')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $this->poesia->id);

        $this->getJson('/api/v1/catalogo/itens?categoria=livros')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $this->getJson('/api/v1/catalogo/itens?categoria=nao-existe')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_pagina_e_respeita_limite_por_pagina(): void
    {
        $this->getJson('/api/v1/catalogo/itens?por_pagina=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 2);

        $this->getJson('/api/v1/catalogo/itens?por_pagina=500')->assertStatus(422);
    }

    public function test_detalhe_do_item_e_404_para_inativo(): void
    {
        $this->getJson('/api/v1/catalogo/itens/' . $this->romance->id)
            ->assertOk()
            ->assertJsonPath('data.titulo', 'Romance de verão')
            ->assertJsonPath('data.favorito', false);

        $this->getJson('/api/v1/catalogo/itens/' . $this->inativo->id)->assertNotFound();
        $this->getJson('/api/v1/catalogo/itens/' . $this->daOculta->id)->assertNotFound();
        $this->getJson('/api/v1/catalogo/itens/999999')->assertNotFound();
    }

    public function test_visitante_nao_favorita(): void
    {
        $this->postJson('/api/v1/catalogo/itens/' . $this->romance->id . '/favorito')
            ->assertStatus(401);
    }

    public function test_favoritar_listar_e_desfavoritar(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $url = '/api/v1/catalogo/itens/' . $this->romance->id . '/favorito';

        $this->postJson($url)->assertOk()->assertJsonPath('favorito', true);
        // Favoritar de novo não duplica.
        $this->postJson($url)->assertOk();
        $this->assertDatabaseCount('favorites', 1);

        $this->getJson('/api/v1/catalogo/favoritos')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $this->romance->id)
            ->assertJsonPath('data.0.favorito', true);

        $this->getJson('/api/v1/catalogo/itens/' . $this->romance->id)
            ->assertJsonPath('data.favorito', true);

        $this->deleteJson($url)->assertOk()->assertJsonPath('favorito', false);
        $this->assertDatabaseCount('favorites', 0);
        $this->getJson('/api/v1/catalogo/favoritos')->assertJsonCount(0, 'data');
    }

    public function test_nao_favorita_item_inativo(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/catalogo/itens/' . $this->inativo->id . '/favorito')
            ->assertNotFound();
        $this->assertDatabaseCount('favorites', 0);
    }

    public function test_favoritos_de_uma_conta_nao_aparecem_para_outra(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();

        Sanctum::actingAs($ana);
        $this->postJson('/api/v1/catalogo/itens/' . $this->poesia->id . '/favorito')->assertOk();

        Sanctum::actingAs($bia);
        $this->getJson('/api/v1/catalogo/favoritos')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_busca_nao_diferencia_maiuscula_no_postgres(): void
    {
        // Os testes rodam em SQLite. Aqui conferimos o SQL que o Postgres receberia.
        $conexao = new \Illuminate\Database\PostgresConnection(fn () => null, 'app', '', []);
        $sql = $conexao->table('items')
            ->whereLike('titulo', '%poesia%', caseSensitive: false)
            ->toSql();

        $this->assertStringContainsString('ilike', strtolower($sql));
    }
}
