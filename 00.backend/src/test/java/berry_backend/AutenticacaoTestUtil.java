package berry_backend;

import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Obtém um token real pelo endpoint de login, usando o admin de teste do H2. */
public final class AutenticacaoTestUtil {

    public static final String EMAIL_ADMIN = "admin@teste.local";
    public static final String SENHA_ADMIN = "senha-de-teste-123";

    private AutenticacaoTestUtil() {
    }

    public static String loginJson(String email, String senha) {
        return "{\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}";
    }

    public static String cabecalhoAdmin(MockMvc mvc) throws Exception {
        String corpo = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(EMAIL_ADMIN, SENHA_ADMIN)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + corpo.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    /** Gera um token assinado com a chave de teste, com escopo e validade escolhidos. */
    public static String cabecalhoComEscopo(JwtEncoder encoder, String escopo, Instant emitidoEm, Instant expiraEm) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject("alguem@teste.local")
                .issuedAt(emitidoEm)
                .expiresAt(expiraEm)
                .claim("scope", escopo)
                .build();
        return "Bearer " + encoder.encode(
                JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    /** Token válido de um usuário autenticado SEM perfil ADMIN. */
    public static String cabecalhoCliente(JwtEncoder encoder) {
        return cabecalhoComEscopo(encoder, "CLIENTE", Instant.now(), Instant.now().plusSeconds(600));
    }
}
