-- =============================================================================
-- V3 — Informações complementares do produto e chave do checkout (MySQL 8)
-- =============================================================================
-- Seguro para executar mais de uma vez: cada alteração só é aplicada se ainda
-- não existir. Não apaga dados. Produtos já cadastrados recebem os padrões
-- 'Geral' (categoria) e 'unidade' (unidade).
--
-- 1. produto.categoria / unidade / alergenicos: campos que o painel já envia.
-- 2. pedido.chave_checkout: identificador aleatório (UUID) gerado pelo
--    navegador para cada carrinho. Reenviar o mesmo carrinho ATUALIZA o pedido
--    pendente em vez de criar outro (evita duplicados). Única por pedido.
--
-- (MySQL 8 não tem "ADD COLUMN IF NOT EXISTS"; por isso cada bloco consulta o
--  information_schema e só executa o ALTER quando a coluna/índice ainda falta.)
-- =============================================================================

-- 1a. produto.categoria
SET @sql := IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
                AND TABLE_NAME = 'produto' AND COLUMN_NAME = 'categoria') = 0,
               'ALTER TABLE produto ADD COLUMN categoria VARCHAR(60) NOT NULL DEFAULT ''Geral''', 'DO 0');
PREPARE comando FROM @sql; EXECUTE comando; DEALLOCATE PREPARE comando;

-- 1b. produto.unidade
SET @sql := IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
                AND TABLE_NAME = 'produto' AND COLUMN_NAME = 'unidade') = 0,
               'ALTER TABLE produto ADD COLUMN unidade VARCHAR(20) NOT NULL DEFAULT ''unidade''', 'DO 0');
PREPARE comando FROM @sql; EXECUTE comando; DEALLOCATE PREPARE comando;

-- 1c. produto.alergenicos
SET @sql := IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
                AND TABLE_NAME = 'produto' AND COLUMN_NAME = 'alergenicos') = 0,
               'ALTER TABLE produto ADD COLUMN alergenicos VARCHAR(255) NULL', 'DO 0');
PREPARE comando FROM @sql; EXECUTE comando; DEALLOCATE PREPARE comando;

-- 2a. pedido.chave_checkout
SET @sql := IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
                AND TABLE_NAME = 'pedido' AND COLUMN_NAME = 'chave_checkout') = 0,
               'ALTER TABLE pedido ADD COLUMN chave_checkout VARCHAR(36) NULL', 'DO 0');
PREPARE comando FROM @sql; EXECUTE comando; DEALLOCATE PREPARE comando;

-- 2b. chave única (NULL é permitido em vários pedidos antigos)
SET @sql := IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE()
                AND TABLE_NAME = 'pedido' AND INDEX_NAME = 'uk_pedido_chave_checkout') = 0,
               'ALTER TABLE pedido ADD CONSTRAINT uk_pedido_chave_checkout UNIQUE (chave_checkout)', 'DO 0');
PREPARE comando FROM @sql; EXECUTE comando; DEALLOCATE PREPARE comando;
