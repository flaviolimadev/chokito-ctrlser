<?php

namespace App\Filament\Widgets;

use App\Models\User;
use Filament\Widgets\ChartWidget;
use Illuminate\Support\Carbon;

class UserRegistrationsChartWidget extends ChartWidget
{
    protected static ?string $heading = 'Novos Usuários (Últimos 30 Dias)';
    
    protected static ?int $sort = 3;
    
    protected int | string | array $columnSpan = 'half';

    protected function getData(): array
    {
        // Otimização: usar uma única query com GROUP BY
        $registrations = User::selectRaw('DATE(created_at) as date, COUNT(*) as total')
            ->where('created_at', '>=', Carbon::now()->subDays(30))
            ->groupBy('date')
            ->pluck('total', 'date')
            ->toArray();
        
        $data = [];
        $labels = [];
        
        for ($i = 29; $i >= 0; $i--) {
            $date = Carbon::now()->subDays($i)->format('Y-m-d');
            $labels[] = Carbon::now()->subDays($i)->format('d/m');
            
            $count = $registrations[$date] ?? 0;
            $data[] = $count;
        }
        
        return [
            'datasets' => [
                [
                    'label' => 'Novos Usuários',
                    'data' => $data,
                    'backgroundColor' => 'rgba(147, 51, 234, 0.1)',
                    'borderColor' => 'rgb(147, 51, 234)',
                    'borderWidth' => 2,
                    'fill' => true,
                ],
            ],
            'labels' => $labels,
        ];
    }

    protected function getType(): string
    {
        return 'line';
    }
}
