@echo off
rem Banco local de desenvolvimento do Estudio: Postgres 17 portatil.
rem So escuta neste computador (127.0.0.1), sem senha. Nunca usar esta configuracao no ar.
rem Uso: banco-local iniciar | parar | status | criar NOME | listar
chcp 65001 >nul
setlocal
set "PG=C:\Estudio\envs\postgres\pgsql\bin"
set "DADOS=C:\Estudio\envs\postgres\data"
set "LOG=C:\Estudio\envs\postgres\postgres.log"

if /i "%~1"=="iniciar" goto iniciar
if /i "%~1"=="parar" goto parar
if /i "%~1"=="status" goto status
if /i "%~1"=="criar" goto criar
if /i "%~1"=="listar" goto listar
echo Uso: banco-local iniciar ^| parar ^| status ^| criar NOME ^| listar
exit /b 1

:iniciar
"%PG%\pg_isready.exe" -q -h 127.0.0.1 -p 5432
if not errorlevel 1 (
  echo Banco local ja esta no ar na porta 5432.
  exit /b 0
)
rem Sobe em processo separado: chamado por um programa que le a saida (um agente, por exemplo),
rem o pg_ctl direto prende a chamada, porque o servidor herda a saida de quem chamou.
powershell -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath '%PG%\pg_ctl.exe' -ArgumentList '-D','%DADOS%','-l','%LOG%','start'"
set /a TENTATIVA=0
:espera
"%PG%\pg_isready.exe" -q -h 127.0.0.1 -p 5432
if not errorlevel 1 (
  echo Banco local no ar na porta 5432.
  exit /b 0
)
set /a TENTATIVA+=1
if %TENTATIVA% geq 30 (
  echo O banco local nao respondeu em 30 segundos. Veja %LOG%
  exit /b 1
)
ping -n 2 127.0.0.1 >nul
goto espera

:parar
"%PG%\pg_ctl.exe" -D "%DADOS%" -m fast -w stop
exit /b %errorlevel%

:status
"%PG%\pg_isready.exe" -h 127.0.0.1 -p 5432
exit /b %errorlevel%

:criar
if "%~2"=="" (
  echo Diga o nome: banco-local criar nome_do_sistema ^(letras minusculas, numeros e _^)
  exit /b 1
)
"%PG%\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE ROLE %~2 LOGIN"
"%PG%\createdb.exe" -h 127.0.0.1 -p 5432 -U postgres -O %~2 -E UTF8 %~2
exit /b %errorlevel%

:listar
"%PG%\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -At -c "SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY 1"
exit /b %errorlevel%
