<?php

namespace App\Filament\Resources;

use App\Filament\Resources\ItemResource\Pages;
use App\Models\Item;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class ItemResource extends Resource
{
    protected static ?string $model = Item::class;

    protected static ?string $navigationIcon = 'heroicon-o-squares-2x2';

    protected static ?string $navigationGroup = 'Catálogo';

    protected static ?string $navigationLabel = 'Itens';

    protected static ?string $modelLabel = 'Item';

    protected static ?string $pluralModelLabel = 'Itens';

    protected static ?int $navigationSort = 2;

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make('Conteúdo')
                ->schema([
                    Forms\Components\TextInput::make('titulo')
                        ->label('Título')
                        ->required()
                        ->maxLength(150),
                    Forms\Components\Select::make('category_id')
                        ->label('Categoria')
                        ->relationship('category', 'nome')
                        ->searchable()
                        ->preload(),
                    Forms\Components\Textarea::make('descricao')
                        ->label('Descrição')
                        ->rows(5)
                        ->columnSpanFull(),
                    Forms\Components\TextInput::make('preco_texto')
                        ->label('Texto de preço')
                        ->helperText('Opcional, só para exibir na vitrine. Ex.: Sob consulta.')
                        ->maxLength(60),
                    Forms\Components\Toggle::make('ativo')
                        ->label('Visível na vitrine')
                        ->default(true),
                ])->columns(2),

            Forms\Components\Section::make('Imagem')
                ->schema([
                    Forms\Components\FileUpload::make('imagem')
                        ->label('Imagem')
                        ->image()
                        ->imageEditor()
                        ->disk('public')
                        ->directory('catalogo')
                        ->maxSize(4096),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\ImageColumn::make('imagem')
                    ->label('')
                    ->disk('public')
                    ->square(),
                Tables\Columns\TextColumn::make('titulo')
                    ->label('Título')
                    ->searchable()
                    ->sortable()
                    ->limit(50),
                Tables\Columns\TextColumn::make('category.nome')
                    ->label('Categoria')
                    ->sortable(),
                Tables\Columns\TextColumn::make('preco_texto')
                    ->label('Preço')
                    ->toggleable(),
                Tables\Columns\TextColumn::make('favorites_count')
                    ->label('Favoritos')
                    ->counts('favorites')
                    ->sortable(),
                Tables\Columns\IconColumn::make('ativo')
                    ->label('Visível')
                    ->boolean(),
                Tables\Columns\TextColumn::make('created_at')
                    ->label('Criado em')
                    ->dateTime('d/m/Y H:i')
                    ->sortable()
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->defaultSort('created_at', 'desc')
            ->filters([
                Tables\Filters\SelectFilter::make('category_id')
                    ->label('Categoria')
                    ->relationship('category', 'nome'),
                Tables\Filters\TernaryFilter::make('ativo')->label('Visível'),
            ])
            ->actions([
                Tables\Actions\EditAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListItems::route('/'),
            'create' => Pages\CreateItem::route('/create'),
            'edit' => Pages\EditItem::route('/{record}/edit'),
        ];
    }
}
