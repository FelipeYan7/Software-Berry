-- =============================================================================
-- V5 — Fotos dos produtos (MySQL 8)
-- =============================================================================
-- Seguro para executar mais de uma vez (CREATE TABLE IF NOT EXISTS). Não apaga dados.
--
-- Liga cada produto às imagens enviadas (tabela imagem, V4), em ordem.
-- A primeira (menor "ordem") é a capa; produto.foto_url continua guardando a
-- URL da capa, para compatibilidade com o que já existe.
--
-- Excluir o produto remove só as ligações (as imagens continuam, permitindo o
-- "Desfazer" do painel). Uma imagem em uso não pode ser excluída (RESTRICT).
-- =============================================================================

CREATE TABLE IF NOT EXISTS produto_imagem (
    id_produto_imagem BIGINT NOT NULL AUTO_INCREMENT,
    id_produto        BIGINT NOT NULL,
    id_imagem         BIGINT NOT NULL,
    ordem             INT    NOT NULL,
    CONSTRAINT pk_produto_imagem PRIMARY KEY (id_produto_imagem),
    CONSTRAINT uk_produto_imagem UNIQUE (id_produto, id_imagem),
    CONSTRAINT fk_produto_imagem_produto FOREIGN KEY (id_produto)
        REFERENCES produto (id_produto) ON DELETE CASCADE,
    CONSTRAINT fk_produto_imagem_imagem FOREIGN KEY (id_imagem)
        REFERENCES imagem (id_imagem) ON DELETE RESTRICT,
    INDEX idx_produto_imagem_ordem (id_produto, ordem)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
