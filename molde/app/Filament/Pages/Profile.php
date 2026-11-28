<?php

namespace App\Filament\Pages;

use App\Helpers\Contato;
use Filament\Forms;
use Filament\Forms\Concerns\InteractsWithForms;
use Filament\Forms\Contracts\HasForms;
use Filament\Forms\Form;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Illuminate\Support\Facades\Auth;

class Profile extends Page implements HasForms
{
    use InteractsWithForms;

    protected static ?string $navigationIcon = 'heroicon-o-user-circle';

    protected static string $view = 'filament.pages.profile';

    protected static ?string $title = 'Meu perfil';

    protected static ?string $navigationLabel = 'Meu perfil';

    protected static ?string $navigationGroup = 'Sistema';

    protected static ?string $slug = 'perfil';

    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill(Auth::user()->only(['name', 'email', 'phone', 'avatar']));
    }

    public function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Section::make('Seus dados')
                    ->schema([
                        Forms\Components\TextInput::make('name')
                            ->label('Nome')
                            ->required()
                            ->maxLength(100),
                        Forms\Components\TextInput::make('email')
                            ->label('E-mail')
                            ->email()
                            ->required()
                            ->rule(fn () => Contato::unicoEm('email', Auth::id()))
                            ->dehydrateStateUsing(fn ($state) => Contato::email($state))
                            ->maxLength(150),
                        Forms\Components\TextInput::make('phone')
                            ->label('Telefone')
                            ->tel()
                            ->rule(fn () => Contato::unicoEm('phone', Auth::id()))
                            ->dehydrateStateUsing(fn ($state) => Contato::telefone($state))
                            ->maxLength(20),
                        Forms\Components\FileUpload::make('avatar')
                            ->label('Foto')
                            ->image()
                            ->avatar()
                            ->disk('public')
                            ->directory('avatars'),
                    ])
                    ->columns(2),

                Forms\Components\Section::make('Trocar senha')
                    ->description('Preencha só se quiser trocar a senha.')
                    ->schema([
                        Forms\Components\TextInput::make('current_password')
                            ->label('Senha atual')
                            ->password()
                            ->requiredWith('password')
                            ->currentPassword()
                            ->dehydrated(false),
                        Forms\Components\TextInput::make('password')
                            ->label('Nova senha')
                            ->password()
                            ->minLength(8)
                            ->same('password_confirmation')
                            ->dehydrated(fn ($state) => filled($state)),
                        Forms\Components\TextInput::make('password_confirmation')
                            ->label('Confirmar nova senha')
                            ->password()
                            ->dehydrated(false),
                    ])
                    ->columns(3),
            ])
            ->statePath('data');
    }

    public function save(): void
    {
        $data = $this->form->getState();

        Auth::user()->update($data);

        Notification::make()
            ->title('Perfil atualizado.')
            ->success()
            ->send();
    }
}
