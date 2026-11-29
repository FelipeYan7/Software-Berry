package berry_backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import java.time.LocalDateTime;

/**
 * Metadados de uma imagem enviada pelo painel. O arquivo fica no disco
 * (app.uploads.dir); aqui só o caminho relativo — nunca o conteúdo.
 */
@Entity
public class Imagem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long idImagem;

    /** Nome do arquivo gerado pelo sistema (UUID + extensão), relativo à pasta de uploads. */
    @Column(length = 100, nullable = false, unique = true)
    private String caminho;

    @Column(length = 30, nullable = false)
    private String tipoMime;

    @Column(nullable = false)
    private Long tamanhoBytes;

    private Integer largura;
    private Integer altura;
    private String nomeOriginal;

    @Column(nullable = false)
    private LocalDateTime criadoEm;

    public Long getIdImagem() {
        return idImagem;
    }

    public String getCaminho() {
        return caminho;
    }

    public void setCaminho(String caminho) {
        this.caminho = caminho;
    }

    public String getTipoMime() {
        return tipoMime;
    }

    public void setTipoMime(String tipoMime) {
        this.tipoMime = tipoMime;
    }

    public Long getTamanhoBytes() {
        return tamanhoBytes;
    }

    public void setTamanhoBytes(Long tamanhoBytes) {
        this.tamanhoBytes = tamanhoBytes;
    }

    public Integer getLargura() {
        return largura;
    }

    public void setLargura(Integer largura) {
        this.largura = largura;
    }

    public Integer getAltura() {
        return altura;
    }

    public void setAltura(Integer altura) {
        this.altura = altura;
    }

    public String getNomeOriginal() {
        return nomeOriginal;
    }

    public void setNomeOriginal(String nomeOriginal) {
        this.nomeOriginal = nomeOriginal;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public void setCriadoEm(LocalDateTime criadoEm) {
        this.criadoEm = criadoEm;
    }
}
