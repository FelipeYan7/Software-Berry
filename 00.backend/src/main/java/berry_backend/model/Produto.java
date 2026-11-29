package berry_backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Lob;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.math.BigDecimal;

@Entity
public class Produto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long idProduto;

    private String nome;
    private String descricao;
    private BigDecimal preco;
    private String fotoUrl;
    private Boolean disponibilidade;

    /** NOT NULL no banco (V3): o padrão aqui espelha o DEFAULT da coluna. */
    @Column(length = 60)
    private String categoria = "Geral";

    /** Como é vendido: unidade, cento, caixa, kit, kg, fatia. NOT NULL no banco (V3). */
    @Column(length = 20)
    private String unidade = "unidade";

    private String alergenicos;

    /** Variações disponíveis em JSON (ex.: sabores). Nulo = sem variações. LONGTEXT no MySQL. */
    @Lob
    @Column(length = 16_777_216)
    private String opcoes;

    public Produto() {
    }

    public String getCategoria() {
        return categoria;
    }

    public void setCategoria(String categoria) {
        this.categoria = categoria;
    }

    public String getUnidade() {
        return unidade;
    }

    public void setUnidade(String unidade) {
        this.unidade = unidade;
    }

    public String getAlergenicos() {
        return alergenicos;
    }

    public void setAlergenicos(String alergenicos) {
        this.alergenicos = alergenicos;
    }

    public String getOpcoes() {
        return opcoes;
    }

    public void setOpcoes(String opcoes) {
        this.opcoes = opcoes;
    }

    public Long getIdProduto() {
        return idProduto;
    }

    public void setIdProduto(Long idProduto) {
        this.idProduto = idProduto;
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public String getDescricao() {
        return descricao;
    }

    public void setDescricao(String descricao) {
        this.descricao = descricao;
    }

    public BigDecimal getPreco() {
        return preco;
    }

    public void setPreco(BigDecimal preco) {
        this.preco = preco;
    }

    public String getFotoUrl() {
        return fotoUrl;
    }

    public void setFotoUrl(String fotoUrl) {
        this.fotoUrl = fotoUrl;
    }

    public Boolean getDisponibilidade() {
        return disponibilidade;
    }

    public void setDisponibilidade(Boolean disponibilidade) {
        this.disponibilidade = disponibilidade;
    }
}