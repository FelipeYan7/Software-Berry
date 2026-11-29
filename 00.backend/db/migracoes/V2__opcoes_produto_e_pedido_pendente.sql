-- =============================================================================
-- V2 — Opções dos produtos e pedidos pendentes (MySQL 8)
-- =============================================================================
-- Seguro para executar mais de uma vez: cada alteração só é aplicada se ainda
-- não existir. Não apaga dados.
--
-- 1. produto.opcoes: variações disponíveis (ex.: sabores) em JSON, no formato
--    [{"nome":"Sabor","valores":["Tradicional","Nozes"]}]. NULL = sem variações.
-- 2. item_pedido.opcoes: cópia da escolha do cliente (ex.: "Sabor: Nozes"),
--    ampliada para caber várias escolhas.
-- 3. pedido.status: novo pedido nasce PENDENTE (abrir o WhatsApp não garante
--    que a mensagem foi enviada).
-- =============================================================================

-- 1. produto.opcoes (MySQL 8 não tem "ADD COLUMN IF NOT EXISTS") ---------------
SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'produto' AND COLUMN_NAME = 'opcoes');
SET @sql := IF(@existe = 0, 'ALTER TABLE produto ADD COLUMN opcoes LONGTEXT NULL', 'DO 0');
PREPARE comando FROM @sql;
EXECUTE comando;
DEALLOCATE PREPARE comando;

-- 2. item_pedido.opcoes: VARCHAR(255) -> VARCHAR(1000) (repetir não muda nada)
ALTER TABLE item_pedido MODIFY COLUMN opcoes VARCHAR(1000) NULL;

-- 3. status inicial do pedido
ALTER TABLE pedido ALTER COLUMN status SET DEFAULT 'PENDENTE';
