package berry_backend.exception;

/** Operação incompatível com o estado atual do recurso (vira HTTP 409). */
public class ConflitoException extends RuntimeException {

    public ConflitoException(String mensagem) {
        super(mensagem);
    }
}
