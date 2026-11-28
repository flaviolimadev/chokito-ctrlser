<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Item;
use Illuminate\Database\Seeder;

/**
 * Dados fictícios para a vitrine de exemplo. Troque à vontade pelo painel.
 */
class CatalogoDemoSeeder extends Seeder
{
    public function run(): void
    {
        $catalogo = [
            ['Livros', 'livros', 'Leituras para todas as idades.', [
                ['O Jardim das Horas', 'Romance leve sobre uma família que reabre a velha floricultura da cidade.', 'Sob consulta'],
                ['Guia da Horta em Casa', 'Passo a passo para cultivar temperos e verduras em pouco espaço.', null],
                ['Histórias de Ninar', 'Coletânea ilustrada com doze contos curtos para crianças.', null],
            ]],
            ['Cursos', 'cursos', 'Aprenda algo novo no seu ritmo.', [
                ['Fotografia com o Celular', 'Enquadramento, luz natural e edição simples em seis aulas.', 'Inscrições abertas'],
                ['Culinária do Dia a Dia', 'Receitas práticas para a semana inteira, sem desperdício.', null],
                ['Organização Pessoal', 'Rotina, agenda e listas que funcionam de verdade.', null],
            ]],
            ['Eventos', 'eventos', 'Encontros, oficinas e feiras da comunidade.', [
                ['Feira de Artesanato', 'Expositores locais, música ao vivo e área para crianças.', 'Entrada livre'],
                ['Oficina de Cerâmica', 'Uma tarde para modelar sua primeira peça com argila.', 'Vagas limitadas'],
            ]],
            ['Serviços', 'servicos', 'Profissionais e soluções perto de você.', [
                ['Jardinagem e Paisagismo', 'Manutenção de jardins, podas e projetos de áreas verdes.', 'Orçamento gratuito'],
                ['Aulas de Violão', 'Do primeiro acorde às músicas favoritas, presencial ou on-line.', null],
            ]],
        ];

        foreach ($catalogo as $ordem => [$nome, $slug, $descricao, $itens]) {
            $categoria = Category::firstOrCreate(
                ['slug' => $slug],
                ['nome' => $nome, 'descricao' => $descricao, 'ordem' => $ordem, 'ativo' => true],
            );

            foreach ($itens as [$titulo, $texto, $preco]) {
                Item::firstOrCreate(
                    ['titulo' => $titulo],
                    [
                        'category_id' => $categoria->id,
                        'descricao'   => $texto,
                        'preco_texto' => $preco,
                        'ativo'       => true,
                    ],
                );
            }
        }
    }
}
