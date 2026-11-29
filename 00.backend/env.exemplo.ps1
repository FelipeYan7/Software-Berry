# =============================================================================
# EXEMPLO das variáveis de ambiente do backend (este arquivo NÃO tem segredos).
#
# O jeito recomendado é NÃO preencher à mão: rode "1-configurar-banco.cmd"
# (pasta principal), que cria o banco e gera 00.backend\.env.local.ps1 com
# valores aleatórios e seguros.
#
# Para configurar manualmente (ex.: banco já existente):
#   1. Copie este arquivo para 00.backend\.env.local.ps1
#   2. Troque os valores entre < >
#   3. Nunca envie o .env.local.ps1 para o GitHub (ele já está no .gitignore)
# =============================================================================

# Conexão com o MySQL (banco e usuário criados para o sistema)
$env:DB_URL      = 'jdbc:mysql://localhost:3306/sistema_vendas_dev'
$env:DB_USERNAME = 'vendas_app'
$env:DB_PASSWORD = '<senha do usuario do banco>'

# Segredo que assina o login do painel: texto aleatório com 32 caracteres ou mais
$env:JWT_SECRET  = '<texto aleatorio com pelo menos 32 caracteres>'

# Primeiro administrador do painel: criado na 1ª vez que o backend inicia
# (a senha é guardada criptografada). Depois pode apagar estas duas linhas.
$env:ADMIN_EMAIL = '<seu e-mail de login no painel>'
$env:ADMIN_SENHA = '<senha do painel, mínimo 8 caracteres>'

# Opcional: pasta onde ficam as imagens enviadas pelo painel (padrão: 00.backend\uploads)
# $env:UPLOADS_DIR = 'C:\dados-da-loja\uploads'
