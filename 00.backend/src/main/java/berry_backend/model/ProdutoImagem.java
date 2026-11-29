package berry_backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

/** Foto de um produto, em ordem (ordem 0 = capa). Mesmo estilo de ItemPedido: ids diretos. */
@Entity
public class ProdutoImagem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long idProdutoImagem;

    private Long idProduto;
    private Long idImagem;
    private Integer ordem;

    public ProdutoImagem() {
    }

    public ProdutoImagem(Long idProduto, Long idImagem, Integer ordem) {
        this.idProduto = idProduto;
        this.idImagem = idImagem;
        this.ordem = ordem;
    }

    public Long getIdProdutoImagem() {
        return idProdutoImagem;
    }

    public Long getIdProduto() {
        return idProduto;
    }

    public Long getIdImagem() {
        return idImagem;
    }

    public Integer getOrdem() {
        return ordem;
    }
}
