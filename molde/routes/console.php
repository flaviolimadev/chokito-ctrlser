<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Mostra uma frase inspiradora');

// Tarefas agendadas do app entram aqui com Schedule::command(...).
// Regra: todo ->withoutOverlapping() leva um tempo de trava em minutos proporcional
// à frequência (rodada de 15 min: 30). O padrão é 24 horas, e uma trava órfã depois
// de um reinício faria o comando ficar um dia sem rodar.

// Apaga do banco os tokens de acesso vencidos (a validade fica em SANCTUM_EXPIRATION).
Schedule::command('sanctum:prune-expired --hours=24')->daily();
