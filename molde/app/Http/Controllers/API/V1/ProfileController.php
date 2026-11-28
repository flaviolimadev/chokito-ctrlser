<?php

namespace App\Http\Controllers\API\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json(['user' => UserResource::make($request->user())->resolve()]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($request->has('phone')) {
            $phone = $request->input('phone');
            $request->merge([
                'phone' => is_scalar($phone) && $phone !== '' ? preg_replace('/\D/', '', (string) $phone) : null,
            ]);
        }

        $validated = $request->validate([
            'name'   => ['sometimes', 'required', 'string', 'max:100', 'not_regex:/[<>"]/u'],
            'phone'  => ['sometimes', 'nullable', 'string', 'regex:/^\d{10,15}$/', Rule::unique('users', 'phone')->ignore($user->id)],
            'avatar' => ['sometimes', 'nullable', 'image', 'max:2048'],
        ], [
            'name.required'  => 'O nome é obrigatório.',
            'name.not_regex' => 'O nome não pode conter os caracteres < > ou aspas.',
            'phone.regex'    => 'Informe um telefone válido, só números com DDD.',
            'phone.unique'   => 'Este telefone já está cadastrado.',
            'avatar.image'   => 'A foto precisa ser uma imagem.',
            'avatar.max'     => 'A foto pode ter no máximo 2 MB.',
        ]);

        if ($request->hasFile('avatar')) {
            if ($user->avatar) {
                Storage::disk('public')->delete($user->avatar);
            }
            $validated['avatar'] = $request->file('avatar')->store('avatars', 'public');
        } else {
            unset($validated['avatar']);
        }

        $user->update($validated);

        return response()->json([
            'message' => 'Perfil atualizado.',
            'user'    => UserResource::make($user->fresh())->resolve(),
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => ['required', 'string'],
            'password'         => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'current_password.required' => 'A senha atual é obrigatória.',
            'password.required'         => 'A nova senha é obrigatória.',
            'password.min'              => 'A nova senha deve ter no mínimo 8 caracteres.',
            'password.confirmed'        => 'A confirmação de senha não confere.',
        ]);

        if (! Hash::check((string) $request->input('current_password'), $request->user()->password)) {
            return response()->json(['message' => 'Senha atual incorreta.'], 422);
        }

        $user = $request->user();
        $user->update(['password' => $request->input('password')]);

        // Senha nova derruba as outras sessões: só o token deste aparelho continua valendo.
        $atual = $user->currentAccessToken();
        $user->tokens()
            ->when($atual && isset($atual->id), fn ($q) => $q->whereKeyNot($atual->id))
            ->delete();

        return response()->json(['message' => 'Senha alterada.']);
    }
}
