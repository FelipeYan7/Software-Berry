package berry_backend.dto;

import berry_backend.model.Produto;

import java.math.BigDecimal;
import java.util.List;

/** Produto no formato JSON esperado pelo frontend (id, imagem, ativo, categoria, opcoes...). */
public record ProdutoResponse(
        Long id,
        String nome,
        String descricao,
        BigDecimal preco,
        String imagem,
        boolean ativo,
        String categoria,
        String unidade,
        String alergenicos,
        List<ImagemProduto> imagens,
        List<OpcaoProduto> opcoes
) {
    /** "imagem" é a capa: a primeira foto enviada ou, sem fotos, a ilustração/URL do produto. */
    public static ProdutoResponse from(Produto produto, List<ImagemProduto> imagens, List<OpcaoProduto> opcoes) {
        return new ProdutoResponse(
                produto.getIdProduto(),
                produto.getNome(),
                produto.getDescricao(),
                produto.getPreco(),
                imagens.isEmpty() ? produto.getFotoUrl() : imagens.get(0).url(),
                Boolean.TRUE.equals(produto.getDisponibilidade()),
                produto.getCategoria(),
                produto.getUnidade(),
                produto.getAlergenicos(),
                imagens,
                opcoes
        );
    }
}
