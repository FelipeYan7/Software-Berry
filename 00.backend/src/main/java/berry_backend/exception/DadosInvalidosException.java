package berry_backend.exception;

/** Regra de negócio violada por dados enviados pelo cliente (vira HTTP 400). */
public class DadosInvalidosException extends RuntimeException {

    public DadosInvalidosException(String mensagem) {
        super(mensagem);
    }
}
