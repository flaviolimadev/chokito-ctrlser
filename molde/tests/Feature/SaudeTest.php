<?php

namespace Tests\Feature;

use Tests\TestCase;

class SaudeTest extends TestCase
{
    public function test_rota_de_saude_responde(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJson(['ok' => true]);
    }
}
