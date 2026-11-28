@echo off
rem Servidor local de um sistema da casa (php artisan serve com o PHP 8.3 do Estudio).
rem Sobe em processo separado, para nao prender quem chamou e nao morrer com a sessao.
rem So escuta neste computador (127.0.0.1). E servidor de desenvolvimento: atende um pedido por vez.
rem Uso: servir-sistema iniciar NOME PORTA [rede] | parar PORTA | status PORTA
rem Com a palavra rede no fim, escuta tambem na rede local (celular na mesma Wi-Fi). So com o sim do dono.
chcp 65001 >nul
setlocal
set "PHP=C:\Estudio\envs\php83\php.exe"

if /i "%~1"=="iniciar" goto iniciar
if /i "%~1"=="parar" goto parar
if /i "%~1"=="status" goto status
echo Uso: servir-sistema iniciar NOME PORTA ^| parar PORTA ^| status PORTA
exit /b 1

:iniciar
if "%~3"=="" (
  echo Diga o nome e a porta: servir-sistema iniciar central-de-conteudo 8020
  exit /b 1
)
if not exist "C:\Estudio\sistemas\%~2\artisan" (
  echo Nao achei o sistema em C:\Estudio\sistemas\%~2
  exit /b 1
)
curl -s -o nul --max-time 3 http://127.0.0.1:%~3/api/health
if not errorlevel 1 (
  echo Ja ha um servidor respondendo na porta %~3.
  exit /b 0
)
set "ESCUTA=127.0.0.1"
if /i "%~4"=="rede" set "ESCUTA=0.0.0.0"
powershell -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath '%PHP%' -ArgumentList 'artisan','serve','--host=%ESCUTA%','--port=%~3' -WorkingDirectory 'C:\Estudio\sistemas\%~2'"
set /a TENTATIVA=0
:espera
curl -s -o nul --max-time 3 http://127.0.0.1:%~3/api/health
if not errorlevel 1 (
  echo %~2 no ar em http://127.0.0.1:%~3
  exit /b 0
)
set /a TENTATIVA+=1
if %TENTATIVA% geq 20 (
  echo O servidor de %~2 nao respondeu na porta %~3. Veja storage\logs\laravel.log do sistema.
  exit /b 1
)
ping -n 2 127.0.0.1 >nul
goto espera

:parar
if "%~2"=="" (
  echo Diga a porta: servir-sistema parar 8020
  exit /b 1
)
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='php.exe'\" | Where-Object { $_.CommandLine -like '*--port=%~2*' -or $_.CommandLine -like '*127.0.0.1:%~2*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
echo Servidor da porta %~2 parado.
exit /b 0

:status
curl -s -o nul --max-time 3 -w "porta %~2: %%{http_code}" http://127.0.0.1:%~2/api/health
echo.
exit /b 0
