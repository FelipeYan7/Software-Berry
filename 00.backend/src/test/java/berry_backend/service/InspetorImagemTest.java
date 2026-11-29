package berry_backend.service;

import berry_backend.ImagensDeTeste;
import berry_backend.service.InspetorImagem.Dimensoes;
import berry_backend.service.InspetorImagem.Formato;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class InspetorImagemTest {

    @Test
    void reconheceFormatosPeloConteudoEleDimensoes() {
        byte[] png = ImagensDeTeste.png(40, 30);
        byte[] jpeg = ImagensDeTeste.jpeg(64, 48);
        byte[] webp = ImagensDeTeste.webp(300, 200);

        assertThat(InspetorImagem.detectar(png)).contains(Formato.PNG);
        assertThat(InspetorImagem.dimensoes(png, Formato.PNG)).contains(new Dimensoes(40, 30));
        assertThat(InspetorImagem.detectar(jpeg)).contains(Formato.JPEG);
        assertThat(InspetorImagem.dimensoes(jpeg, Formato.JPEG)).contains(new Dimensoes(64, 48));
        assertThat(InspetorImagem.detectar(webp)).contains(Formato.WEBP);
        assertThat(InspetorImagem.dimensoes(webp, Formato.WEBP)).contains(new Dimensoes(300, 200));
    }

    @Test
    void recusaSvgTextoEExecutavelMesmoComNomeDeImagem() {
        assertThat(InspetorImagem.detectar(ImagensDeTeste.svg())).isEmpty();
        assertThat(InspetorImagem.detectar("isto não é imagem".getBytes(StandardCharsets.UTF_8))).isEmpty();
        assertThat(InspetorImagem.detectar(new byte[]{'M', 'Z', (byte) 0x90, 0})).isEmpty();   // .exe
        assertThat(InspetorImagem.detectar(new byte[0])).isEmpty();
    }

    @Test
    void arquivoCorrompidoNaoTemDimensoes() {
        byte[] assinaturaPngSemConteudo = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3};
        assertThat(InspetorImagem.detectar(assinaturaPngSemConteudo)).contains(Formato.PNG);
        assertThat(InspetorImagem.dimensoes(assinaturaPngSemConteudo, Formato.PNG)).isEmpty();
    }

    @Test
    void leDimensoesGigantesSemDecodificarAImagem() {
        assertThat(InspetorImagem.dimensoes(ImagensDeTeste.pngComDimensoesGigantes(), Formato.PNG))
                .contains(new Dimensoes(100_000, 100_000));
    }
}
