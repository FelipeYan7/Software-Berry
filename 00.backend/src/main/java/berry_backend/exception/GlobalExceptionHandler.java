package berry_backend.exception;

import berry_backend.dto.ErroResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.LinkedHashMap;
import java.util.Map;

/** Converte exceções em respostas JSON padronizadas ({@link ErroResponse}). */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler({RecursoNaoEncontradoException.class})
    @ResponseStatus(HttpStatus.NOT_FOUND)
    public ErroResponse naoEncontrado(RecursoNaoEncontradoException e) {
        return new ErroResponse(e.getMessage());
    }

    @ExceptionHandler(CredenciaisInvalidasException.class)
    @ResponseStatus(HttpStatus.UNAUTHORIZED)
    public ErroResponse credenciaisInvalidas(CredenciaisInvalidasException e) {
        return new ErroResponse(e.getMessage());
    }

    @ExceptionHandler(DadosInvalidosException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErroResponse dadosInvalidos(DadosInvalidosException e) {
        return new ErroResponse(e.getMessage());
    }

    @ExceptionHandler({ProdutoIndisponivelException.class, ConflitoException.class})
    @ResponseStatus(HttpStatus.CONFLICT)
    public ErroResponse conflito(RuntimeException e) {
        return new ErroResponse(e.getMessage());
    }

    /** Ex.: dois envios simultâneos com a mesma chave do checkout (restrição única). */
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public ErroResponse violacaoDeIntegridade() {
        return new ErroResponse("Não foi possível gravar agora por um conflito de dados. Tente novamente.");
    }

    @ExceptionHandler({ArquivoGrandeDemaisException.class, MaxUploadSizeExceededException.class})
    @ResponseStatus(HttpStatus.CONTENT_TOO_LARGE)
    public ErroResponse arquivoGrandeDemais(Exception e) {
        return new ErroResponse(e instanceof ArquivoGrandeDemaisException
                ? e.getMessage()
                : "Arquivo grande demais. Envie uma imagem menor.");
    }

    /** Envio sem o campo "arquivo" ou que não é multipart. */
    @ExceptionHandler({MissingServletRequestPartException.class, MultipartException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErroResponse envioDeArquivoInvalido() {
        return new ErroResponse("Envie um arquivo de imagem no campo \"arquivo\".");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    public ErroResponse rotaInexistente() {
        return new ErroResponse("Recurso não encontrado.");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErroResponse dadosInvalidos(MethodArgumentNotValidException e) {
        Map<String, String> campos = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors()
                .forEach(erro -> campos.putIfAbsent(erro.getField(), erro.getDefaultMessage()));
        String mensagem = campos.values().stream().findFirst().orElse("Dados inválidos.");
        return new ErroResponse(mensagem, campos);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErroResponse requisicaoMalformada() {
        return new ErroResponse("Requisição inválida.");
    }

    /*
     * Erros do PROTOCOLO (método ou formato errado) são culpa de quem chamou:
     * respondem 405/415/406 e não poluem o log com stack trace (antes caíam no 500).
     */
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    @ResponseStatus(HttpStatus.METHOD_NOT_ALLOWED)
    public ErroResponse metodoNaoSuportado(HttpRequestMethodNotSupportedException e) {
        log.warn("Método não suportado: {}", e.getMethod());
        return new ErroResponse("Operação não suportada neste endereço.");
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    @ResponseStatus(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
    public ErroResponse formatoNaoSuportado(HttpMediaTypeNotSupportedException e) {
        log.warn("Content-Type não suportado: {}", e.getContentType());
        return new ErroResponse("Formato de envio não suportado.");
    }

    @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
    @ResponseStatus(HttpStatus.NOT_ACCEPTABLE)
    public ErroResponse formatoNaoAceito() {
        return new ErroResponse("Formato de resposta não disponível.");
    }

    /** Erro inesperado: registra no log e não expõe detalhes internos ao cliente. */
    @ExceptionHandler(Exception.class)
    @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
    public ErroResponse erroInterno(Exception e) {
        log.error("Erro não tratado", e);
        return new ErroResponse("Erro interno. Tente novamente mais tarde.");
    }
}
