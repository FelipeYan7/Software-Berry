package berry_backend.exception;

/** Lançada quando um recurso pedido pelo id não existe (vira HTTP 404). */
public class RecursoNaoEncontradoException extends RuntimeException {

    public RecursoNaoEncontradoException(String mensagem) {
        super(mensagem);
    }
}
