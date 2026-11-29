package berry_backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/**
 * Configurações da loja (identidade, tema, checkout, atendimento, FAQ).
 * Linha única (id = 1) com o conteúdo em JSON: as configurações mudam junto
 * com a interface, e guardá-las como documento evita várias tabelas.
 */
@Entity
@Table(name = "configuracao_loja")
public class ConfiguracaoLoja {

    public static final long ID_UNICO = 1L;

    @Id
    private Long id = ID_UNICO;

    /** Tamanho acima de 16 MB faz o MySQL usar LONGTEXT (sem ele, seria TINYTEXT: 255 caracteres). */
    @Lob
    @Column(nullable = false, length = 16_777_216)
    private String dados;

    private LocalDateTime atualizadoEm;

    public Long getId() {
        return id;
    }

    public String getDados() {
        return dados;
    }

    public void setDados(String dados) {
        this.dados = dados;
    }

    public LocalDateTime getAtualizadoEm() {
        return atualizadoEm;
    }

    public void setAtualizadoEm(LocalDateTime atualizadoEm) {
        this.atualizadoEm = atualizadoEm;
    }
}
