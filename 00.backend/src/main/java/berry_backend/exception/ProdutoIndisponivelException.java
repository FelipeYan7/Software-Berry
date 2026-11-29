package berry_backend.exception;

import java.util.List;

/** Pedido com produto excluído ou inativo (vira HTTP 409). */
public class ProdutoIndisponivelException extends RuntimeException {

    public ProdutoIndisponivelException(List<String> descricoes) {
        super("Produto indisponível: " + String.join(", ", descricoes)
                + ". Atualize o carrinho e tente novamente.");
    }
}
