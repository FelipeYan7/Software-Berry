package berry_backend.service;

import berry_backend.ImagensDeTeste;
import berry_backend.dto.ImagemResponse;
import berry_backend.model.Imagem;
import berry_backend.repository.ImagemRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

/**
 * Simula o banco falhando DEPOIS de o arquivo ter sido gravado: o arquivo novo
 * precisa ser descartado e o antigo (na substituição) precisa continuar existindo.
 */
@SpringBootTest
class ImagemFalhaNoBancoTest {

    @MockitoSpyBean private ImagemRepository repository;
    @Autowired private ImagemService service;
    @Autowired private ArmazenamentoImagens armazenamento;

    @BeforeEach
    void limpar() {
        reset(repository);
        repository.deleteAll();
    }

    @Test
    void envioComFalhaNoBancoNaoDeixaArquivoOrfao() throws IOException {
        long antes = arquivosNaPasta();
        doThrow(new IllegalStateException("banco indisponível (simulado)")).when(repository).saveAndFlush(any());

        assertThatThrownBy(() -> service.enviar(png()))
                .hasMessageContaining("banco indisponível");

        assertThat(arquivosNaPasta()).isEqualTo(antes);
    }

    @Test
    void substituicaoComFalhaNoBancoPreservaOArquivoAntigo() throws IOException {
        ImagemResponse original = service.enviar(png());
        Path antigo = armazenamento.pasta().resolve(original.url().replace("/uploads/", ""));
        long antes = arquivosNaPasta();

        doThrow(new IllegalStateException("banco indisponível (simulado)")).when(repository).saveAndFlush(any());
        assertThatThrownBy(() -> service.substituir(original.id(), png()))
                .hasMessageContaining("banco indisponível");

        assertThat(Files.exists(antigo)).isTrue();                // antigo intacto
        assertThat(arquivosNaPasta()).isEqualTo(antes);           // novo descartado
        reset(repository);
        Imagem noBanco = repository.findById(original.id()).orElseThrow();
        assertThat(noBanco.getCaminho()).isEqualTo(antigo.getFileName().toString());
    }

    private static MockMultipartFile png() {
        return new MockMultipartFile("arquivo", "x.png", "image/png", ImagensDeTeste.png(8, 8));
    }

    private long arquivosNaPasta() throws IOException {
        Files.createDirectories(armazenamento.pasta());
        try (Stream<Path> arquivos = Files.list(armazenamento.pasta())) {
            return arquivos.count();
        }
    }
}
