package berry_backend.service;

import berry_backend.dto.LoginRequest;
import berry_backend.dto.LoginResponse;
import berry_backend.exception.CredenciaisInvalidasException;
import berry_backend.model.Administrador;
import berry_backend.repository.AdministradorRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

@Service
public class AuthService {

    private static final String ESCOPO_ADMIN = "ADMIN";

    private final AdministradorRepository administradores;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;
    private final Duration validade;
    private final String hashFicticio;

    public AuthService(AdministradorRepository administradores,
                       PasswordEncoder passwordEncoder,
                       JwtEncoder jwtEncoder,
                       @Value("${app.jwt.validade:8h}") Duration validade) {
        this.administradores = administradores;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
        this.validade = validade;
        this.hashFicticio = passwordEncoder.encode(java.util.UUID.randomUUID().toString());
    }

    @Transactional(readOnly = true)
    public LoginResponse autenticarAdmin(LoginRequest dados) {
        Administrador encontrado = administradores.findByEmailIgnoreCase(dados.email().trim()).orElse(null);
        // O BCrypt roda SEMPRE (com um hash fictício quando o e-mail não existe): assim o
        // tempo de resposta não revela quais e-mails são de administradores.
        String hash = encontrado != null && encontrado.getSenha() != null ? encontrado.getSenha() : hashFicticio;
        boolean senhaConfere = passwordEncoder.matches(dados.senha(), hash);
        if (encontrado == null || encontrado.getSenha() == null || !senhaConfere) {
            throw new CredenciaisInvalidasException();
        }
        Administrador admin = encontrado;

        Instant agora = Instant.now();
        Instant expiraEm = agora.plus(validade);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(admin.getEmail())
                .issuedAt(agora)
                .expiresAt(expiraEm)
                .claim("scope", ESCOPO_ADMIN)
                .build();
        JwsHeader cabecalho = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(cabecalho, claims)).getTokenValue();

        return new LoginResponse(token, admin.getNome(), expiraEm);
    }
}
