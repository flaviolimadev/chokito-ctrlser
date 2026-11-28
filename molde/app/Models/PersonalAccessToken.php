<?php

namespace App\Models;

use Laravel\Sanctum\PersonalAccessToken as SanctumPersonalAccessToken;

/**
 * Override Sanctum's PersonalAccessToken to skip last_used_at UPDATE.
 *
 * The default Sanctum guard calls forceFill(['last_used_at' => now()])->save()
 * on every authenticated request. With many concurrent users this causes
 * row-level lock contention on the same token row (when a user makes
 * multiple parallel requests) and adds one extra DB round-trip per request.
 *
 * Skipping this update reduces DB writes significantly with no functional impact.
 */
class PersonalAccessToken extends SanctumPersonalAccessToken
{
    public function save(array $options = []): bool
    {
        // Skip saving when the ONLY dirty attribute is last_used_at
        if (array_keys($this->getDirty()) === ['last_used_at']) {
            return true;
        }

        return parent::save($options);
    }
}
