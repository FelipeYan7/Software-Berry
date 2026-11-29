<#
.SYNOPSIS
  Prepara o banco MySQL LOCAL de desenvolvimento (sistema_vendas_dev).

.DESCRIPTION
  1. Pede a senha do usuário root do MySQL (digitada por você, não é salva).
  2. Cria, se ainda não existirem, o banco sistema_vendas_dev e o usuário
     vendas_app, com acesso SOMENTE a esse banco.
  3. Aplica os scripts de db/migracoes em ordem (V1, V2, ...). Eles só criam
     o que falta: nada é apagado.
  4. Gera 00.backend/.env.local.ps1 (fora do controle de versão) com as
     variáveis DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET, ADMIN_EMAIL e
     ADMIN_SENHA. Se o arquivo já existir, os valores dele são reaproveitados.

  Pode ser executado de novo sempre que surgir uma migração nova.

.EXAMPLE
  Mais simples: dê dois cliques em "1-configurar-banco.cmd", na pasta principal do projeto.

.EXAMPLE
  cd 00.backend
  powershell -ExecutionPolicy Bypass -File .\db\configurar-banco-local.ps1

.EXAMPLE
  Outro nome de banco/usuário (ex.: um segundo projeto no mesmo MySQL):
  powershell -ExecutionPolicy Bypass -File .\db\configurar-banco-local.ps1 -Banco loja_teste -UsuarioApp loja_teste_app
#>
param(
    # Vazio = procura o mysql.exe instalado (MySQL Server 8.0, 8.4, 9.x...) ou no PATH.
    [string]$MysqlExe = '',
    [string]$Banco = 'sistema_vendas_dev',
    [string]$UsuarioApp = 'vendas_app'
)

$ErrorActionPreference = 'Stop'
$RaizBackend = Split-Path $PSScriptRoot -Parent
$ArquivoEnv = Join-Path $RaizBackend '.env.local.ps1'
$PastaMigracoes = Join-Path $PSScriptRoot 'migracoes'

# Os nomes entram em comandos SQL: só letras, números e "_".
foreach ($nome in @($Banco, $UsuarioApp)) {
    if ($nome -notmatch '^[A-Za-z0-9_]{1,32}$') { throw "Nome inválido: '$nome'. Use só letras, números e _ (até 32)." }
}

if (-not $MysqlExe) {
    $MysqlExe = Get-ChildItem 'C:\Program Files\MySQL\MySQL Server *\bin\mysql.exe' -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
    if (-not $MysqlExe) { $MysqlExe = (Get-Command mysql.exe -ErrorAction SilentlyContinue).Source }
}
if (-not $MysqlExe -or -not (Test-Path $MysqlExe)) {
    throw "Não encontrei o mysql.exe. Instale o MySQL Server (veja GUIA_DE_INSTALACAO.md) ou informe o caminho com -MysqlExe."
}
Write-Host "Usando o MySQL em: $MysqlExe" -ForegroundColor Cyan

function New-Segredo([int]$Bytes) {
    $buffer = New-Object byte[] $Bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buffer)
    return ([Convert]::ToBase64String($buffer) -replace '[^A-Za-z0-9]', '')
}

function ConvertTo-TextoSimples([securestring]$Seguro) {
    $ponteiro = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Seguro)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ponteiro) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ponteiro) }
}

function Invoke-Mysql([string]$Usuario, [string]$Senha, [string]$Sql, [string]$NomeBanco = '') {
    # A senha vai por variável de ambiente temporária, nunca pela linha de comando.
    $env:MYSQL_PWD = $Senha
    try {
        $argumentos = @('-u', $Usuario, '-h', '127.0.0.1', '--default-character-set=utf8mb4')
        if ($NomeBanco) { $argumentos += $NomeBanco }
        $Sql | & $MysqlExe @argumentos
        if ($LASTEXITCODE -ne 0) { throw "O comando mysql falhou (código $LASTEXITCODE)." }
    }
    finally { Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue }
}

# --- 1. Credenciais da aplicação (reaproveita as existentes) -------------------
if (Test-Path $ArquivoEnv) {
    Write-Host "Reaproveitando credenciais de $ArquivoEnv" -ForegroundColor Cyan
    . $ArquivoEnv
} else {
    Write-Host 'Primeira execução: vamos definir o administrador inicial do painel.' -ForegroundColor Cyan
    $env:ADMIN_EMAIL = Read-Host 'E-mail do administrador'
    $env:ADMIN_SENHA = ConvertTo-TextoSimples (Read-Host 'Senha do administrador (mín. 8 caracteres)' -AsSecureString)
    if ($env:ADMIN_SENHA.Length -lt 8) { throw 'A senha do administrador precisa de pelo menos 8 caracteres.' }
    $env:DB_URL = "jdbc:mysql://localhost:3306/$Banco"
    $env:DB_USERNAME = $UsuarioApp
    $env:DB_PASSWORD = (New-Segredo 24) + '_Vd9!'   # sufixo atende políticas de senha do MySQL
    $env:JWT_SECRET = New-Segredo 48
}

# --- 2. Banco e usuário (como root) ----------------------------------------------
$senhaRoot = ConvertTo-TextoSimples (Read-Host 'Senha do usuário root do MySQL' -AsSecureString)
$senhaSql = $env:DB_PASSWORD -replace "'", "''"
Invoke-Mysql 'root' $senhaRoot @"
CREATE DATABASE IF NOT EXISTS $Banco CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS '$UsuarioApp'@'localhost' IDENTIFIED BY '$senhaSql';
ALTER USER '$UsuarioApp'@'localhost' IDENTIFIED BY '$senhaSql';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON $Banco.* TO '$UsuarioApp'@'localhost';
"@
$senhaRoot = $null
Write-Host "Banco '$Banco' e usuário '$UsuarioApp' prontos." -ForegroundColor Green

# --- 3. Migrações (como vendas_app, só no banco de desenvolvimento) -------------
Get-ChildItem $PastaMigracoes -Filter 'V*__*.sql' |
    Sort-Object { [int]($_.Name -replace '^V(\d+)__.*', '$1') } |
    ForEach-Object {
        Write-Host "Aplicando $($_.Name)..."
        Invoke-Mysql $UsuarioApp $env:DB_PASSWORD (Get-Content $_.FullName -Raw -Encoding UTF8) $Banco
    }

# --- 4. Arquivo local de variáveis (NÃO versionado) -----------------------------
function Format-Valor([string]$Valor) { "'" + ($Valor -replace "'", "''") + "'" }
@"
# Gerado por db/configurar-banco-local.ps1 — NÃO versionar, NÃO compartilhar.
# Carregue no terminal com:  . .\.env.local.ps1
`$env:DB_URL      = $(Format-Valor $env:DB_URL)
`$env:DB_USERNAME = $(Format-Valor $env:DB_USERNAME)
`$env:DB_PASSWORD = $(Format-Valor $env:DB_PASSWORD)
`$env:JWT_SECRET  = $(Format-Valor $env:JWT_SECRET)
# Usados só na primeira inicialização para criar o admin (pode apagar depois):
`$env:ADMIN_EMAIL = $(Format-Valor $env:ADMIN_EMAIL)
`$env:ADMIN_SENHA = $(Format-Valor $env:ADMIN_SENHA)
"@ | Set-Content -Path $ArquivoEnv -Encoding UTF8

Write-Host ''
Write-Host 'Tabelas criadas:' -ForegroundColor Green
Invoke-Mysql $UsuarioApp $env:DB_PASSWORD 'SHOW TABLES;' $Banco
Write-Host ''
Write-Host "Pronto! Variáveis salvas em $ArquivoEnv" -ForegroundColor Green
Write-Host 'Próximo passo: dois cliques em "2-iniciar-backend.cmd" (pasta principal do projeto).'
