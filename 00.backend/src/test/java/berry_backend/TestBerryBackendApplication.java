package berry_backend;

import org.springframework.boot.SpringApplication;

/**
 * Sobe a API localmente com H2 em arquivo (perfil "local", em src/test/resources),
 * sem depender do MySQL compartilhado. Os dados ficam em 00.backend/.dados-locais/.
 *
 * Uso: ./mvnw spring-boot:test-run
 */
public class TestBerryBackendApplication {

    public static void main(String[] args) {
        SpringApplication.from(BerryBackendApplication::main)
                .withAdditionalProfiles("local")
                .run(args);
    }
}
