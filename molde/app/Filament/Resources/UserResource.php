<?php

namespace App\Filament\Resources;

use App\Filament\Resources\UserResource\Pages;
use App\Helpers\Contato;
use App\Models\User;
use Filament\Notifications\Notification;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Auth;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class UserResource extends Resource
{
    protected static ?string $model = User::class;

    protected static ?string $navigationIcon = 'heroicon-o-users';

    protected static ?string $navigationGroup = 'Usuários';

    protected static ?string $navigationLabel = 'Usuários';

    protected static ?string $modelLabel = 'Usuário';

    protected static ?string $pluralModelLabel = 'Usuários';

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make('Dados do usuário')
                ->schema([
                    Forms\Components\TextInput::make('name')
                        ->label('Nome')
                        ->required()
                        ->maxLength(100),
                    Forms\Components\TextInput::make('email')
                        ->label('E-mail')
                        ->email()
                        ->required()
                        ->rule(fn (?User $record) => Contato::unicoEm('email', $record?->getKey()))
                        ->dehydrateStateUsing(fn ($state) => Contato::email($state))
                        ->maxLength(150),
                    Forms\Components\TextInput::make('phone')
                        ->label('Telefone')
                        ->tel()
                        ->rule(fn (?User $record) => Contato::unicoEm('phone', $record?->getKey()))
                        ->dehydrateStateUsing(fn ($state) => Contato::telefone($state))
                        ->maxLength(20),
                    Forms\Components\Select::make('role')
                        ->label('Tipo')
                        ->options([
                            'user' => 'Usuário',
                            'admin' => 'Administrador',
                        ])
                        ->required()
                        ->default('user')
                        ->helperText('Só administradores entram neste painel.'),
                    Forms\Components\FileUpload::make('avatar')
                        ->label('Foto')
                        ->image()
                        ->avatar()
                        ->disk('public')
                        ->directory('avatars')
                        ->maxSize(2048),
                ])->columns(2),

            Forms\Components\Section::make('Senha')
                ->schema([
                    Forms\Components\TextInput::make('password')
                        ->label('Senha')
                        ->password()
                        ->revealable()
                        ->minLength(8)
                        ->maxLength(255)
                        ->dehydrated(fn ($state) => filled($state))
                        ->required(fn (string $context): bool => $context === 'create')
                        ->helperText('Na edição, deixe em branco para manter a senha atual.'),
                    Forms\Components\TextInput::make('password_confirmation')
                        ->label('Confirmar senha')
                        ->password()
                        ->revealable()
                        ->same('password')
                        ->dehydrated(false)
                        ->required(fn (string $context): bool => $context === 'create'),
                ])->columns(2),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\ImageColumn::make('avatar')
                    ->label('')
                    ->disk('public')
                    ->circular(),
                Tables\Columns\TextColumn::make('name')
                    ->label('Nome')
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('email')
                    ->label('E-mail')
                    ->searchable()
                    ->copyable(),
                Tables\Columns\TextColumn::make('phone')
                    ->label('Telefone')
                    ->searchable()
                    ->toggleable(),
                Tables\Columns\TextColumn::make('role')
                    ->label('Tipo')
                    ->badge()
                    ->formatStateUsing(fn (string $state): string => $state === 'admin' ? 'Administrador' : 'Usuário')
                    ->color(fn (string $state): string => $state === 'admin' ? 'danger' : 'gray'),
                Tables\Columns\TextColumn::make('favorites_count')
                    ->label('Favoritos')
                    ->counts('favorites')
                    ->sortable(),
                Tables\Columns\TextColumn::make('created_at')
                    ->label('Cadastro')
                    ->dateTime('d/m/Y H:i')
                    ->sortable(),
            ])
            ->defaultSort('created_at', 'desc')
            ->filters([
                Tables\Filters\SelectFilter::make('role')
                    ->label('Tipo')
                    ->options([
                        'user' => 'Usuário',
                        'admin' => 'Administrador',
                    ]),
            ])
            ->actions([
                Tables\Actions\EditAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    // Nunca apaga a própria conta nem o último administrador.
                    Tables\Actions\DeleteBulkAction::make()
                        ->action(function (Collection $records): void {
                            $alvos = $records->reject(fn (User $u) => $u->getKey() === Auth::id());
                            $pulouPropria = $alvos->count() !== $records->count();

                            $adminsRestantes = User::where('role', 'admin')
                                ->whereKeyNot($alvos->modelKeys())
                                ->count();

                            if ($adminsRestantes === 0) {
                                Notification::make()
                                    ->title('Nada foi excluído.')
                                    ->body('O painel precisa de pelo menos um administrador.')
                                    ->danger()
                                    ->send();

                                return;
                            }

                            $alvos->each->delete();

                            Notification::make()
                                ->title($alvos->count() . ' usuário(s) excluído(s).')
                                ->body($pulouPropria ? 'Sua própria conta foi mantida.' : null)
                                ->success()
                                ->send();
                        }),
                ]),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListUsers::route('/'),
            'create' => Pages\CreateUser::route('/create'),
            'edit' => Pages\EditUser::route('/{record}/edit'),
        ];
    }
}
