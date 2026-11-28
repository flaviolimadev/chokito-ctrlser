<?php

namespace App\Filament\Resources;

use App\Filament\Resources\SettingResource\Pages;
use App\Models\Setting;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class SettingResource extends Resource
{
    protected static ?string $model = Setting::class;

    protected static ?string $navigationIcon = 'heroicon-o-cog-6-tooth';

    protected static ?string $navigationGroup = 'Configurações';

    protected static ?string $navigationLabel = 'Configurações';

    protected static ?string $modelLabel = 'Configuração';

    protected static ?string $pluralModelLabel = 'Configurações';

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\TextInput::make('key')
                ->label('Chave')
                ->helperText('Ex.: contato.whatsapp')
                ->required()
                ->maxLength(150)
                ->regex('/^[a-z0-9_.]+$/')
                ->unique(ignoreRecord: true),
            Forms\Components\TextInput::make('group')
                ->label('Grupo')
                ->helperText('Ex.: contato, aparencia, geral')
                ->maxLength(60),
            Forms\Components\Textarea::make('value')
                ->label('Valor')
                ->rows(3)
                ->columnSpanFull(),
            Forms\Components\Textarea::make('description')
                ->label('Descrição')
                ->rows(2)
                ->columnSpanFull(),
            Forms\Components\Toggle::make('is_public')
                ->label('Pública')
                ->helperText('Públicas saem em /api/v1/settings. O app usa app.slogan (Vitrine), contato.email e contato.link (rodapé).'),
        ])->columns(2);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('key')
                    ->label('Chave')
                    ->searchable()
                    ->sortable()
                    ->copyable(),
                Tables\Columns\TextColumn::make('group')
                    ->label('Grupo')
                    ->badge()
                    ->sortable(),
                Tables\Columns\TextColumn::make('value')
                    ->label('Valor')
                    ->limit(60),
                Tables\Columns\IconColumn::make('is_public')
                    ->label('Pública')
                    ->boolean(),
            ])
            ->defaultSort('key')
            ->filters([
                Tables\Filters\TernaryFilter::make('is_public')->label('Pública'),
            ])
            ->actions([
                Tables\Actions\EditAction::make(),
                Tables\Actions\DeleteAction::make(),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ManageSettings::route('/'),
        ];
    }
}
