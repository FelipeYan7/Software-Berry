package berry_backend.config;

import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

/** O relógio é passado como parâmetro: o teste não espera o tempo real. */
class LimitadorDeTaxaTest {

    private final LimitadorDeTaxa limitador = new LimitadorDeTaxa(3, Duration.ofMinutes(10));

    @Test
    void permiteAteOLimiteERecusaODepois() {
        assertThat(limitador.tentar("1.1.1.1", 0)).isZero();
        assertThat(limitador.tentar("1.1.1.1", 1_000)).isZero();
        assertThat(limitador.tentar("1.1.1.1", 2_000)).isZero();
        // 4ª tentativa: espera até a 1ª sair da janela (10 min - 3 s)
        assertThat(limitador.tentar("1.1.1.1", 3_000)).isEqualTo(597);
    }

    @Test
    void janelaDeslizanteLiberaNovasTentativas() {
        for (int i = 0; i < 3; i++) limitador.tentar("1.1.1.1", 0);
        assertThat(limitador.tentar("1.1.1.1", 599_999)).isPositive();
        assertThat(limitador.tentar("1.1.1.1", 600_000)).isZero();   // 10 min depois
    }

    @Test
    void cadaIpTemSeuProprioLimite() {
        for (int i = 0; i < 3; i++) limitador.tentar("1.1.1.1", 0);
        assertThat(limitador.tentar("1.1.1.1", 0)).isPositive();
        assertThat(limitador.tentar("2.2.2.2", 0)).isZero();
    }

    @Test
    void tentativaRecusadaNaoProlongaOBloqueio() {
        for (int i = 0; i < 3; i++) limitador.tentar("1.1.1.1", 0);
        for (int i = 0; i < 50; i++) limitador.tentar("1.1.1.1", 1_000);   // insistência
        assertThat(limitador.tentar("1.1.1.1", 600_000)).isZero();
    }
}
