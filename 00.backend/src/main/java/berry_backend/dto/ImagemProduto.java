package berry_backend.dto;

/** Foto de um produto na resposta da API (url relativa ao backend, ex.: /uploads/x.jpg). */
public record ImagemProduto(Long id, String url) {
}
