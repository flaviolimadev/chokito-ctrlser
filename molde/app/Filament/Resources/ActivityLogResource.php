<?php

namespace App\Filament\Resources;

use App\Filament\Resources\ActivityLogResource\Pages;
use App\Models\ActivityLog;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

class ActivityLogResource extends Resource
{
    protected static ?string $model = ActivityLog::class;

    protected static ?string $navigationIcon = 'heroicon-o-clipboard-document-list';
    
    protected static ?string $navigationLabel = 'Logs de Atividades';
    
    protected static ?string $modelLabel = 'Log de Atividade';
    
    protected static ?string $pluralModelLabel = 'Logs de Atividades';
    
    protected static ?string $navigationGroup = 'Sistema';
    
    protected static ?int $navigationSort = 99;

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Section::make('Informações do Usuário')
                    ->schema([
                        Forms\Components\TextInput::make('user_name')
                            ->label('Usuário')
                            ->disabled(),
                        Forms\Components\TextInput::make('ip_address')
                            ->label('IP')
                            ->disabled(),
                    ])->columns(2),
                
                Forms\Components\Section::make('Ação Realizada')
                    ->schema([
                        Forms\Components\TextInput::make('action')
                            ->label('Ação')
                            ->disabled(),
                        Forms\Components\TextInput::make('model_type')
                            ->label('Modelo')
                            ->disabled(),
                        Forms\Components\TextInput::make('model_id')
                            ->label('ID do Registro')
                            ->disabled(),
                        Forms\Components\Textarea::make('description')
                            ->label('Descrição')
                            ->disabled()
                            ->columnSpanFull(),
                    ])->columns(3),
                
                Forms\Components\Section::make('Valores Alterados')
                    ->schema([
                        Forms\Components\KeyValue::make('old_values')
                            ->label('Valores Antigos')
                            ->disabled()
                            ->columnSpanFull(),
                        Forms\Components\KeyValue::make('new_values')
                            ->label('Valores Novos')
                            ->disabled()
                            ->columnSpanFull(),
                    ]),
                
                Forms\Components\Section::make('Detalhes Técnicos')
                    ->schema([
                        Forms\Components\TextInput::make('method')
                            ->label('Método HTTP')
                            ->disabled(),
                        Forms\Components\TextInput::make('url')
                            ->label('URL')
                            ->disabled()
                            ->columnSpanFull(),
                        Forms\Components\Textarea::make('user_agent')
                            ->label('User Agent')
                            ->disabled()
                            ->rows(2)
                            ->columnSpanFull(),
                    ])->collapsible()->collapsed(),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('created_at')
                    ->label('Data/Hora')
                    ->dateTime('d/m/Y H:i:s')
                    ->sortable()
                    ->searchable(),
                
                Tables\Columns\TextColumn::make('user_name')
                    ->label('Usuário')
                    ->searchable()
                    ->sortable()
                    ->default('Sistema'),
                
                Tables\Columns\BadgeColumn::make('action')
                    ->label('Ação')
                    ->formatStateUsing(fn (string $state): string => match ($state) {
                        'create' => '✨ Criar',
                        'update' => '✏️ Atualizar',
                        'delete' => '🗑️ Excluir',
                        'view' => '👁️ Visualizar',
                        'login' => '🔑 Login',
                        'logout' => '🚪 Logout',
                        default => $state,
                    })
                    ->colors([
                        'success' => 'create',
                        'info' => 'update',
                        'danger' => 'delete',
                        'warning' => 'view',
                        'primary' => ['login', 'logout'],
                    ]),
                
                Tables\Columns\TextColumn::make('model_type')
                    ->label('Modelo')
                    ->formatStateUsing(fn (?string $state): string => 
                        $state ? class_basename($state) : '-'
                    )
                    ->searchable()
                    ->toggleable(),
                
                Tables\Columns\TextColumn::make('model_id')
                    ->label('ID')
                    ->sortable()
                    ->toggleable(),
                
                Tables\Columns\TextColumn::make('description')
                    ->label('Descrição')
                    ->limit(50)
                    ->searchable()
                    ->tooltip(function (Tables\Columns\TextColumn $column): ?string {
                        $state = $column->getState();
                        if ($state && strlen($state) > 50) {
                            return $state;
                        }
                        return null;
                    }),
                
                Tables\Columns\TextColumn::make('ip_address')
                    ->label('IP')
                    ->searchable()
                    ->toggleable(isToggledHiddenByDefault: true),
                
                Tables\Columns\TextColumn::make('method')
                    ->label('Método')
                    ->badge()
                    ->colors([
                        'success' => 'GET',
                        'warning' => 'POST',
                        'danger' => 'DELETE',
                        'info' => 'PUT',
                    ])
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('action')
                    ->label('Ação')
                    ->options([
                        'create' => '✨ Criar',
                        'update' => '✏️ Atualizar',
                        'delete' => '🗑️ Excluir',
                        'view' => '👁️ Visualizar',
                        'login' => '🔑 Login',
                        'logout' => '🚪 Logout',
                    ]),
                
                Tables\Filters\SelectFilter::make('model_type')
                    ->label('Modelo')
                    ->options(function () {
                        return ActivityLog::distinct()
                            ->pluck('model_type')
                            ->filter()
                            ->mapWithKeys(fn ($item) => [$item => class_basename($item)])
                            ->toArray();
                    }),
                
                Tables\Filters\SelectFilter::make('user_id')
                    ->label('Usuário')
                    ->relationship('user', 'name')
                    ->searchable()
                    ->preload(),
                
                Tables\Filters\Filter::make('created_at')
                    ->form([
                        Forms\Components\DatePicker::make('created_from')
                            ->label('De'),
                        Forms\Components\DatePicker::make('created_until')
                            ->label('Até'),
                    ])
                    ->query(function (Builder $query, array $data): Builder {
                        return $query
                            ->when(
                                $data['created_from'],
                                fn (Builder $query, $date): Builder => $query->whereDate('created_at', '>=', $date),
                            )
                            ->when(
                                $data['created_until'],
                                fn (Builder $query, $date): Builder => $query->whereDate('created_at', '<=', $date),
                            );
                    }),
            ])
            ->actions([
                Tables\Actions\ViewAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make()
                        ->label('Excluir Logs Selecionados')
                        ->requiresConfirmation(),
                ]),
            ])
            ->defaultSort('created_at', 'desc')
            ->poll('10s'); // Atualiza a cada 10 segundos
    }

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListActivityLogs::route('/'),
            'view' => Pages\ViewActivityLog::route('/{record}'),
        ];
    }
    
    // Desabilitar criação e edição de logs manualmente
    public static function canCreate(): bool
    {
        return false;
    }
    
    public static function canEdit($record): bool
    {
        return false;
    }
}
