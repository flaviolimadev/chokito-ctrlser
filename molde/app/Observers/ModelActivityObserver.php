<?php

namespace App\Observers;

use App\Helpers\ActivityLogger;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

class ModelActivityObserver
{
    /**
     * Handle the model "created" event.
     */
    public function created(Model $model): void
    {
        // Só registra se houver usuário autenticado (admin)
        if (Auth::check() && Auth::user()->role === 'admin') {
            ActivityLogger::logCreated($model);
        }
    }

    /**
     * Handle the model "updated" event.
     */
    public function updated(Model $model): void
    {
        // Só registra se houver usuário autenticado (admin) e se houve mudanças
        if (Auth::check() && Auth::user()->role === 'admin' && $model->wasChanged()) {
            ActivityLogger::logUpdated($model);
        }
    }

    /**
     * Handle the model "deleted" event.
     */
    public function deleted(Model $model): void
    {
        // Só registra se houver usuário autenticado (admin)
        if (Auth::check() && Auth::user()->role === 'admin') {
            ActivityLogger::logDeleted($model);
        }
    }
}

