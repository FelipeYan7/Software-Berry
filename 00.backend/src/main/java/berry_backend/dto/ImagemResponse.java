package berry_backend.dto;

import berry_backend.model.Imagem;

import java.time.LocalDateTime;

/**
 * Imagem enviada. "url" é relativa ao servidor da API (ex.: /uploads/abc.jpg):
 * o frontend completa com a origem do backend.
 */
public record ImagemResponse(
        Long id,
        String url,
        String tipo,
        Long tamanhoBytes,
        Integer largura,
        Integer altura,
        String nomeOriginal,
        LocalDateTime criadoEm
) {
    public static final String PREFIXO_URL = "/uploads/";

    public static ImagemResponse from(Imagem imagem) {
        return new ImagemResponse(
                imagem.getIdImagem(),
                PREFIXO_URL + imagem.getCaminho(),
                imagem.getTipoMime(),
                imagem.getTamanhoBytes(),
                imagem.getLargura(),
                imagem.getAltura(),
                imagem.getNomeOriginal(),
                imagem.getCriadoEm()
        );
    }
}
