-- =============================================================================
-- V4 — Imagens enviadas pelo painel (MySQL 8)
-- =============================================================================
-- Seguro para executar mais de uma vez (CREATE TABLE IF NOT EXISTS). Não apaga dados.
--
-- Os ARQUIVOS ficam no disco do servidor (pasta definida em app.uploads.dir /
-- variável UPLOADS_DIR). O banco guarda somente o caminho relativo e os
-- metadados — nunca o conteúdo da imagem (sem Base64).
-- =============================================================================

CREATE TABLE IF NOT EXISTS imagem (
    id_imagem     BIGINT       NOT NULL AUTO_INCREMENT,
    caminho       VARCHAR(100) NOT NULL,   -- nome gerado pelo sistema (UUID + extensão)
    tipo_mime     VARCHAR(30)  NOT NULL,   -- image/jpeg | image/png | image/webp
    tamanho_bytes BIGINT       NOT NULL,
    largura       INT          NULL,
    altura        INT          NULL,
    nome_original VARCHAR(255) NULL,       -- só informativo, já higienizado
    criado_em     DATETIME(6)  NOT NULL,
    CONSTRAINT pk_imagem PRIMARY KEY (id_imagem),
    CONSTRAINT uk_imagem_caminho UNIQUE (caminho)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
