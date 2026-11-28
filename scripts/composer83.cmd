@echo off
rem Composer rodando no PHP 8.3 do Estudio, com o cache dentro de C:\Estudio\cache.
rem Uso (dentro da pasta do sistema): composer83 install
set "COMPOSER_CACHE_DIR=C:\Estudio\cache\composer"
"C:\Estudio\envs\php83\php.exe" -d memory_limit=-1 "C:\ProgramData\ComposerSetup\bin\composer.phar" %*
