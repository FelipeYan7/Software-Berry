@echo off
rem Passo 3: serve o site na porta 5500 e abre o navegador. Deixe esta janela ABERTA.
rem Para parar: pressione Ctrl+C nesta janela (ou feche a janela).
chcp 65001 >nul
cd /d "%~dp0"
set PYTHON=python
where python >nul 2>nul || set PYTHON=py
rem Abre o navegador 3 segundos depois, quando o servidor ja estiver no ar.
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:5500"
%PYTHON% 07.frontend\servidor-dev.py 5500
echo.
pause
