-- =============================================================================
-- V1 — Estrutura inicial do banco (MySQL 8)
-- =============================================================================
-- Seguro para executar mais de uma vez: só CRIA o que ainda não existe.
-- Não apaga nem altera tabelas existentes.
--
-- Nomes de tabelas/colunas seguem o padrão do Spring Boot (camelCase -> snake_case).
-- A aplicação roda com spring.jpa.hibernate.ddl-auto=validate: ela CONFERE este
-- esquema ao iniciar, mas nunca o modifica.
--
-- Todas as tabelas usam utf8mb4 (acentos E emojis, ex.: 💕). Tabelas que já
-- existiam não são alteradas: confira-as com db/verificar-esquema.sql.
-- =============================================================================

-- Produtos do catálogo -------------------------------------------------------
CREATE TABLE IF NOT EXISTS produto (
    id_produto      BIGINT        NOT NULL AUTO_INCREMENT,
    nome            VARCHAR(255)  NOT NULL,
    descricao       VARCHAR(255)  NULL,
    preco           DECIMAL(10,2) NOT NULL,
    foto_url        VARCHAR(255)  NULL,
    disponibilidade BIT(1)        NOT NULL DEFAULT b'1',
    CONSTRAINT pk_produto PRIMARY KEY (id_produto)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Administradores do painel (senha SEMPRE em hash BCrypt) ---------------------
CREATE TABLE IF NOT EXISTS administrador (
    id_admin BIGINT       NOT NULL AUTO_INCREMENT,
    nome     VARCHAR(255) NULL,
    email    VARCHAR(255) NOT NULL,
    senha    VARCHAR(255) NOT NULL,
    CONSTRAINT pk_administrador PRIMARY KEY (id_admin),
    CONSTRAINT uk_administrador_email UNIQUE (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Configurações da loja: linha única (id = 1) com o conteúdo em JSON ----------
CREATE TABLE IF NOT EXISTS configuracao_loja (
    id            BIGINT      NOT NULL,
    dados         LONGTEXT    NOT NULL,
    atualizado_em DATETIME(6) NULL,
    CONSTRAINT pk_configuracao_loja PRIMARY KEY (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Clientes (conta do cliente será implementada depois) ------------------------
-- senha é opcional: contas criadas pelo login com Google não terão senha local.
CREATE TABLE IF NOT EXISTS cliente (
    id_cliente BIGINT       NOT NULL AUTO_INCREMENT,
    nome       VARCHAR(255) NULL,
    email      VARCHAR(255) NULL,
    senha      VARCHAR(255) NULL,
    telefone   VARCHAR(255) NULL,
    endereco   VARCHAR(255) NULL,
    CONSTRAINT pk_cliente PRIMARY KEY (id_cliente),
    CONSTRAINT uk_cliente_email UNIQUE (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Pedidos ---------------------------------------------------------------------
-- id_cliente é OPCIONAL: permite compra sem login. Os dados de contato ficam no
-- próprio pedido. Se o cliente for removido, o pedido continua (id vira NULL).
CREATE TABLE IF NOT EXISTS pedido (
    id_pedido        BIGINT        NOT NULL AUTO_INCREMENT,
    id_cliente       BIGINT        NULL,
    data_pedido      DATETIME(6)   NOT NULL,
    status           VARCHAR(30)   NOT NULL DEFAULT 'RECEBIDO',
    rastreamento     VARCHAR(255)  NULL,
    nome_cliente     VARCHAR(100)  NOT NULL,
    telefone_cliente VARCHAR(20)   NOT NULL,
    forma_pagamento  VARCHAR(60)   NULL,
    forma_entrega    VARCHAR(60)   NULL,
    observacao       VARCHAR(300)  NULL,
    taxa_entrega     DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total            DECIMAL(10,2) NOT NULL,
    CONSTRAINT pk_pedido PRIMARY KEY (id_pedido),
    CONSTRAINT fk_pedido_cliente FOREIGN KEY (id_cliente)
        REFERENCES cliente (id_cliente) ON DELETE SET NULL,
    INDEX idx_pedido_cliente_data (id_cliente, data_pedido)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Itens do pedido ---------------------------------------------------------------
-- Guarda uma CÓPIA do nome, das opções escolhidas e do preço no momento da compra:
-- o histórico não muda se o produto for editado ou excluído depois.
-- Excluir o pedido remove seus itens; excluir o produto apenas desvincula (NULL).
CREATE TABLE IF NOT EXISTS item_pedido (
    id_item        BIGINT        NOT NULL AUTO_INCREMENT,
    id_pedido      BIGINT        NOT NULL,
    id_produto     BIGINT        NULL,
    nome_produto   VARCHAR(255)  NOT NULL,
    opcoes         VARCHAR(255)  NULL,
    quantidade     INT           NOT NULL,
    valor_unitario DECIMAL(10,2) NOT NULL,
    CONSTRAINT pk_item_pedido PRIMARY KEY (id_item),
    CONSTRAINT fk_item_pedido_pedido FOREIGN KEY (id_pedido)
        REFERENCES pedido (id_pedido) ON DELETE CASCADE,
    CONSTRAINT fk_item_pedido_produto FOREIGN KEY (id_produto)
        REFERENCES produto (id_produto) ON DELETE SET NULL,
    CONSTRAINT ck_item_pedido_quantidade CHECK (quantidade > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
