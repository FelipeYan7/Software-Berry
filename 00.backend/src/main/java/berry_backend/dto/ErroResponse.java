package berry_backend.dto;

import java.util.Map;

/** Corpo padrão de erro: o frontend exibe "mensagem" direto no toast. */
public record ErroResponse(String mensagem, Map<String, String> campos) {

    public ErroResponse(String mensagem) {
        this(mensagem, Map.of());
    }
}
