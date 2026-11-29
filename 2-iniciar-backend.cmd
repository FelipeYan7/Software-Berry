@echo off
rem Passo 2: inicia o servidor (API) na porta 8081. Deixe esta janela ABERTA enquanto usar o sistema.
rem Para parar: pressione Ctrl+C nesta janela (ou feche a janela).
chcp 65001 >nul
cd /d "%~dp0\00.backend"
if not exist ".env.local.ps1" (
  echo.
  echo Arquivo 00.backend\.env.local.ps1 nao encontrado.
  echo Rode primeiro o "1-configurar-banco.cmd".
  echo.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -Command ". .\.env.local.ps1; .\mvnw.cmd spring-boot:run"
echo.
pause
