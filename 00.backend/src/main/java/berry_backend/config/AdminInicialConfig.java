package berry_backend.config;

import berry_backend.model.Administrador;
import berry_backend.repository.AdministradorRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Cria o primeiro administrador ao iniciar a API, SOMENTE se:
 * - ADMIN_EMAIL e ADMIN_SENHA estiverem definidos; e
 * - ainda não existir administrador com esse e-mail.
 * A senha é gravada com hash BCrypt. Não existe endpoint público de cadastro de admin.
 */
@Configuration
public class AdminInicialConfig {

    private static final Logger log = LoggerFactory.getLogger(AdminInicialConfig.class);

    @Bean
    public ApplicationRunner criarAdminInicial(AdministradorRepository repository,
                                               PasswordEncoder passwordEncoder,
                                               @Value("${app.admin.email:}") String email,
                                               @Value("${app.admin.senha:}") String senha,
                                               @Value("${app.admin.nome:Administrador}") String nome) {
        return args -> {
            if (email.isBlank() || senha.isBlank()) return;
            if (repository.findByEmailIgnoreCase(email.trim()).isPresent()) return;

            Administrador admin = new Administrador();
            admin.setNome(nome);
            admin.setEmail(email.trim());
            admin.setSenha(passwordEncoder.encode(senha));
            repository.save(admin);
            log.info("Administrador inicial criado: {}", admin.getEmail());
        };
    }
}
