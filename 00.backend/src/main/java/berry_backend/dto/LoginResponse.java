package berry_backend.dto;

import java.time.Instant;

/** Token JWT a enviar no cabeçalho "Authorization: Bearer <token>". */
public record LoginResponse(String token, String nome, Instant expiraEm) {
}
