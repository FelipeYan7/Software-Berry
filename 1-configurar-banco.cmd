@echo off
rem Passo 1 (uma vez por computador): cria o banco no MySQL, aplica as migracoes
rem e gera 00.backend\.env.local.ps1 com as credenciais (arquivo que NAO vai para o GitHub).
chcp 65001 >nul
cd /d "%~dp0\00.backend"
powershell -NoProfile -ExecutionPolicy Bypass -File "db\configurar-banco-local.ps1" %*
echo.
pause
