<?php

namespace App\Helpers;

use App\Models\ActivityLog;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Request;

class ActivityLogger
{
    /**
     * Registra uma atividade no log
     */
    public static function log(
        string $action,
        ?string $modelType = null,
        ?int $modelId = null,
        ?string $description = null,
        ?array $oldValues = null,
        ?array $newValues = null
    ): ActivityLog {
        $user = Auth::user();
        
        return ActivityLog::create([
            'user_id' => $user?->id,
            'user_name' => $user?->name,
            'action' => $action,
            'model_type' => $modelType,
            'model_id' => $modelId,
            'description' => $description,
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'ip_address' => Request::ip(),
            'user_agent' => Request::userAgent(),
            'url' => Request::fullUrl(),
            'method' => Request::method(),
        ]);
    }

    /** Campos que nunca vão para o log, além dos ocultos do modelo. */
    private const SEMPRE_OCULTOS = ['password', 'remember_token'];

    /**
     * Troca o valor dos campos sensíveis por um aviso. Assim o log mostra que a
     * senha mudou sem guardar o hash nem o token de sessão.
     */
    private static function semSegredos($model, array $valores): array
    {
        $ocultos = array_unique(array_merge(self::SEMPRE_OCULTOS, $model->getHidden()));

        foreach ($ocultos as $campo) {
            if (array_key_exists($campo, $valores)) {
                $valores[$campo] = '[oculto]';
            }
        }

        return $valores;
    }

    /**
     * Registra criação de um modelo
     */
    public static function logCreated($model, ?string $description = null): ActivityLog
    {
        $modelName = class_basename($model);
        
        return self::log(
            action: 'create',
            modelType: get_class($model),
            modelId: $model->id,
            description: $description ?? "Criou {$modelName} #{$model->id}",
            newValues: self::semSegredos($model, $model->getAttributes())
        );
    }

    /**
     * Registra atualização de um modelo
     */
    public static function logUpdated($model, ?string $description = null): ?ActivityLog
    {
        $modelName = class_basename($model);
        // remember_token muda a cada login e logout: não é edição de ninguém.
        $changes = array_diff_key($model->getChanges(), array_flip(['remember_token', 'updated_at']));

        if ($changes === []) {
            return null;
        }

        $original = [];
        
        foreach (array_keys($changes) as $key) {
            $original[$key] = $model->getOriginal($key);
        }
        
        return self::log(
            action: 'update',
            modelType: get_class($model),
            modelId: $model->id,
            description: $description ?? "Atualizou {$modelName} #{$model->id}",
            oldValues: self::semSegredos($model, $original),
            newValues: self::semSegredos($model, $changes)
        );
    }

    /**
     * Registra exclusão de um modelo
     */
    public static function logDeleted($model, ?string $description = null): ActivityLog
    {
        $modelName = class_basename($model);
        
        return self::log(
            action: 'delete',
            modelType: get_class($model),
            modelId: $model->id,
            description: $description ?? "Excluiu {$modelName} #{$model->id}",
            oldValues: self::semSegredos($model, $model->getAttributes())
        );
    }

    /**
     * Registra visualização de um modelo
     */
    public static function logViewed($model, ?string $description = null): ActivityLog
    {
        $modelName = class_basename($model);
        
        return self::log(
            action: 'view',
            modelType: get_class($model),
            modelId: $model->id,
            description: $description ?? "Visualizou {$modelName} #{$model->id}"
        );
    }

    /**
     * Registra login
     */
    public static function logLogin(?string $description = null): ActivityLog
    {
        return self::log(
            action: 'login',
            description: $description ?? 'Fez login no sistema'
        );
    }

    /**
     * Registra logout
     */
    public static function logLogout(?string $description = null): ActivityLog
    {
        return self::log(
            action: 'logout',
            description: $description ?? 'Fez logout do sistema'
        );
    }
}

