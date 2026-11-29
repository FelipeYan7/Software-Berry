-- =============================================================================
-- verificar-esquema.sql — CONFERÊNCIA SOMENTE LEITURA (MySQL 8 / MariaDB 10.4+)
-- =============================================================================
-- Não cria, não altera e não apaga nada: só consulta o information_schema.
-- Rode no banco que vai receber as migrações, ANTES e DEPOIS de aplicá-las:
--
--   mysql -u USUARIO -p --default-character-set=utf8mb4 NOME_DO_BANCO < verificar-esquema.sql
--
-- O que observar:
--   1. charset do banco e das tabelas: o esperado é utf8mb4 (acentos e emojis).
--   2. "colunas_faltando": deve sair VAZIO depois das migrações. Se aparecer
--      algo, a aplicação não sobe (ela confere o esquema ao iniciar).
--   3. "linhas_por_tabela": compare antes e depois — as migrações não apagam dados.
-- =============================================================================

-- 1. Charset padrão do banco ---------------------------------------------------
SELECT SCHEMA_NAME AS banco, DEFAULT_CHARACTER_SET_NAME AS charset_padrao, DEFAULT_COLLATION_NAME AS collation_padrao
FROM information_schema.SCHEMATA
WHERE SCHEMA_NAME = DATABASE();

-- 2. Charset de cada tabela do sistema ------------------------------------------
SELECT TABLE_NAME AS tabela, TABLE_COLLATION AS collation_tabela, ENGINE AS motor
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('produto', 'administrador', 'configuracao_loja', 'cliente', 'pedido',
                     'item_pedido', 'imagem', 'produto_imagem')
ORDER BY TABLE_NAME;

-- 3. Colunas de texto que NÃO estão em utf8mb4 (emojis falhariam nelas) ----------
SELECT TABLE_NAME AS tabela, COLUMN_NAME AS coluna, CHARACTER_SET_NAME AS charset
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND CHARACTER_SET_NAME IS NOT NULL
  AND CHARACTER_SET_NAME <> 'utf8mb4'
  AND TABLE_NAME IN ('produto', 'administrador', 'configuracao_loja', 'cliente', 'pedido',
                     'item_pedido', 'imagem', 'produto_imagem');

-- 4. Colunas esperadas pela aplicação que ainda não existem ---------------------
SELECT esperado.tabela, esperado.coluna AS colunas_faltando
FROM (
          SELECT 'produto' AS tabela, 'id_produto' AS coluna UNION ALL SELECT 'produto', 'nome'
UNION ALL SELECT 'produto', 'descricao'        UNION ALL SELECT 'produto', 'preco'
UNION ALL SELECT 'produto', 'foto_url'         UNION ALL SELECT 'produto', 'disponibilidade'
UNION ALL SELECT 'produto', 'opcoes'           UNION ALL SELECT 'produto', 'categoria'
UNION ALL SELECT 'produto', 'unidade'          UNION ALL SELECT 'produto', 'alergenicos'
UNION ALL SELECT 'administrador', 'id_admin'   UNION ALL SELECT 'administrador', 'nome'
UNION ALL SELECT 'administrador', 'email'      UNION ALL SELECT 'administrador', 'senha'
UNION ALL SELECT 'configuracao_loja', 'id'     UNION ALL SELECT 'configuracao_loja', 'dados'
UNION ALL SELECT 'configuracao_loja', 'atualizado_em'
UNION ALL SELECT 'cliente', 'id_cliente'       UNION ALL SELECT 'cliente', 'nome'
UNION ALL SELECT 'cliente', 'email'            UNION ALL SELECT 'cliente', 'senha'
UNION ALL SELECT 'cliente', 'telefone'         UNION ALL SELECT 'cliente', 'endereco'
UNION ALL SELECT 'pedido', 'id_pedido'         UNION ALL SELECT 'pedido', 'id_cliente'
UNION ALL SELECT 'pedido', 'data_pedido'       UNION ALL SELECT 'pedido', 'status'
UNION ALL SELECT 'pedido', 'rastreamento'      UNION ALL SELECT 'pedido', 'nome_cliente'
UNION ALL SELECT 'pedido', 'telefone_cliente'  UNION ALL SELECT 'pedido', 'forma_pagamento'
UNION ALL SELECT 'pedido', 'forma_entrega'     UNION ALL SELECT 'pedido', 'observacao'
UNION ALL SELECT 'pedido', 'taxa_entrega'      UNION ALL SELECT 'pedido', 'total'
UNION ALL SELECT 'pedido', 'chave_checkout'
UNION ALL SELECT 'item_pedido', 'id_item'      UNION ALL SELECT 'item_pedido', 'id_pedido'
UNION ALL SELECT 'item_pedido', 'id_produto'   UNION ALL SELECT 'item_pedido', 'nome_produto'
UNION ALL SELECT 'item_pedido', 'opcoes'       UNION ALL SELECT 'item_pedido', 'quantidade'
UNION ALL SELECT 'item_pedido', 'valor_unitario'
UNION ALL SELECT 'imagem', 'id_imagem'         UNION ALL SELECT 'imagem', 'caminho'
UNION ALL SELECT 'imagem', 'tipo_mime'         UNION ALL SELECT 'imagem', 'tamanho_bytes'
UNION ALL SELECT 'imagem', 'largura'           UNION ALL SELECT 'imagem', 'altura'
UNION ALL SELECT 'imagem', 'nome_original'     UNION ALL SELECT 'imagem', 'criado_em'
UNION ALL SELECT 'produto_imagem', 'id_produto_imagem' UNION ALL SELECT 'produto_imagem', 'id_produto'
UNION ALL SELECT 'produto_imagem', 'id_imagem' UNION ALL SELECT 'produto_imagem', 'ordem'
) AS esperado
LEFT JOIN information_schema.COLUMNS c
       ON c.TABLE_SCHEMA = DATABASE() AND c.TABLE_NAME = esperado.tabela AND c.COLUMN_NAME = esperado.coluna
WHERE c.COLUMN_NAME IS NULL
ORDER BY esperado.tabela, esperado.coluna;

-- 5. Quantidade de linhas (aproximada para InnoDB; serve para comparar antes/depois)
SELECT TABLE_NAME AS tabela, TABLE_ROWS AS linhas_por_tabela
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('produto', 'administrador', 'configuracao_loja', 'cliente', 'pedido',
                     'item_pedido', 'imagem', 'produto_imagem')
ORDER BY TABLE_NAME;
