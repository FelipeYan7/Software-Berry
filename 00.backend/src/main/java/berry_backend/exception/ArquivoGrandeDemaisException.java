package berry_backend.exception;

/** Arquivo acima do tamanho permitido (vira HTTP 413). */
public class ArquivoGrandeDemaisException extends RuntimeException {

    public ArquivoGrandeDemaisException(String mensagem) {
        super(mensagem);
    }
}
