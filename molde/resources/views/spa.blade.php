@php
    // Marca em fonte única: config/brand.php. Nada de dado de usuário aqui (a casca é cacheável).
    $marca = config('brand');
    $nome = $marca['nome'] ?? 'Seu App';
    $descricao = $marca['descricao'] ?? '';
    $icone = $marca['icone'] ?? '/favicon.svg';
    $imagemOg = $marca['imagem_og'] ?? null;
    $cor = (string) ($marca['cor_principal'] ?? '#2563eb');
    $corHsl = null;
    if (preg_match('/^#?([0-9a-f]{6})$/i', $cor, $m)) {
        $n = hexdec($m[1]);
        $r = (($n >> 16) & 255) / 255; $g = (($n >> 8) & 255) / 255; $b = ($n & 255) / 255;
        $max = max($r, $g, $b); $min = min($r, $g, $b); $l = ($max + $min) / 2; $h = 0; $s = 0;
        if ($max !== $min) {
            $d = $max - $min;
            $s = $l > 0.5 ? $d / (2 - $max - $min) : $d / ($max + $min);
            if ($max === $r) { $h = ($g - $b) / $d + ($g < $b ? 6 : 0); }
            elseif ($max === $g) { $h = ($b - $r) / $d + 2; }
            else { $h = ($r - $g) / $d + 4; }
            $h *= 60;
        }
        $corHsl = round($h) . ' ' . round($s * 100) . '% ' . round($l * 100) . '%';
    }
    $paraFront = [
        'nome'          => $nome,
        'nome_curto'    => $marca['nome_curto'] ?? $nome,
        'descricao'     => $descricao,
        'cor_principal' => $cor,
        'icone'         => $icone,
    ];
@endphp
<!DOCTYPE html>
<html lang="pt-BR" translate="no" class="notranslate">
<head>
    <meta charset="utf-8">
    <meta name="google" content="notranslate">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $nome }}</title>
    <link rel="icon" href="{{ $icone }}">
    <meta name="theme-color" content="{{ $cor }}">
    <meta name="description" content="{{ $descricao }}">
    <meta property="og:title" content="{{ $nome }}">
    <meta property="og:description" content="{{ $descricao }}">
    @if ($imagemOg)
    <meta property="og:image" content="{{ url($imagemOg) }}">
    @endif
    <meta property="og:url" content="{{ url('/') }}">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="pt_BR">
    @if ($corHsl)
    <style>:root{--primary:{{ $corHsl }};--ring:{{ $corHsl }};}</style>
    @endif
    <script>window.__BRAND__ = @json($paraFront);</script>
    @viteReactRefresh
    @vite(['resources/js/main.tsx'])
</head>
<body>
    <div id="root"></div>
</body>
</html>
