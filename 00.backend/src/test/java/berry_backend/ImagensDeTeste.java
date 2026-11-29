package berry_backend;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Imagens geradas na hora para os testes (nada de arquivos binários no repositório). */
public final class ImagensDeTeste {

    private ImagensDeTeste() {
    }

    public static byte[] png(int largura, int altura) {
        return gerar("png", largura, altura);
    }

    public static byte[] jpeg(int largura, int altura) {
        return gerar("jpg", largura, altura);
    }

    /** Cabeçalho WebP (VP8X) mínimo com as dimensões informadas. */
    public static byte[] webp(int largura, int altura) {
        byte[] b = new byte[30];
        escrever(b, 0, "RIFF");
        escrever(b, 8, "WEBP");
        escrever(b, 12, "VP8X");
        le24(b, 24, largura - 1);
        le24(b, 27, altura - 1);
        return b;
    }

    /** PNG válido no cabeçalho, mas declarando dimensões gigantes (tentativa de esgotar memória). */
    public static byte[] pngComDimensoesGigantes() {
        byte[] b = png(10, 10);
        // IHDR: largura em 16..19 e altura em 20..23 (big-endian)
        int enorme = 100_000;
        for (int i = 0; i < 4; i++) {
            b[16 + i] = (byte) (enorme >>> (24 - 8 * i));
            b[20 + i] = (byte) (enorme >>> (24 - 8 * i));
        }
        return b;
    }

    public static byte[] svg() {
        return "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"
                .getBytes(StandardCharsets.UTF_8);
    }

    private static byte[] gerar(String formato, int largura, int altura) {
        BufferedImage imagem = new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB);
        try (ByteArrayOutputStream saida = new ByteArrayOutputStream()) {
            ImageIO.write(imagem, formato, saida);
            return saida.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void escrever(byte[] b, int inicio, String texto) {
        for (int i = 0; i < texto.length(); i++) b[inicio + i] = (byte) texto.charAt(i);
    }

    private static void le24(byte[] b, int i, int valor) {
        b[i] = (byte) valor;
        b[i + 1] = (byte) (valor >> 8);
        b[i + 2] = (byte) (valor >> 16);
    }
}
