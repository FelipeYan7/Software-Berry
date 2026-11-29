package berry_backend.service;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.Iterator;
import java.util.Optional;

/**
 * Identifica o formato pelo CONTEÚDO (assinatura dos primeiros bytes), nunca
 * pela extensão ou pelo Content-Type enviado pelo navegador, e lê as dimensões
 * sem decodificar a imagem inteira (evita estourar a memória com arquivos
 * pequenos que declaram dimensões gigantes).
 */
public final class InspetorImagem {

    public enum Formato {
        JPEG("image/jpeg", "jpg"),
        PNG("image/png", "png"),
        WEBP("image/webp", "webp");

        public final String mime;
        public final String extensao;

        Formato(String mime, String extensao) {
            this.mime = mime;
            this.extensao = extensao;
        }
    }

    public record Dimensoes(int largura, int altura) {
    }

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};

    private InspetorImagem() {
    }

    /** Formato reconhecido ou vazio (SVG, GIF, PDF, executáveis, texto... são recusados). */
    public static Optional<Formato> detectar(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return Optional.of(Formato.JPEG);
        }
        if (b.length >= 8 && Arrays.equals(Arrays.copyOf(b, 8), PNG)) {
            return Optional.of(Formato.PNG);
        }
        if (b.length >= 12 && ascii(b, 0, "RIFF") && ascii(b, 8, "WEBP")) {
            return Optional.of(Formato.WEBP);
        }
        return Optional.empty();
    }

    /** Dimensões lidas do cabeçalho; vazio se o arquivo estiver corrompido. */
    public static Optional<Dimensoes> dimensoes(byte[] b, Formato formato) {
        return formato == Formato.WEBP ? dimensoesWebp(b) : dimensoesImageIo(b);
    }

    private static Optional<Dimensoes> dimensoesImageIo(byte[] b) {
        try (ImageInputStream entrada = ImageIO.createImageInputStream(new ByteArrayInputStream(b))) {
            Iterator<ImageReader> leitores = ImageIO.getImageReaders(entrada);
            if (!leitores.hasNext()) return Optional.empty();
            ImageReader leitor = leitores.next();
            try {
                leitor.setInput(entrada, true, true);
                return Optional.of(new Dimensoes(leitor.getWidth(0), leitor.getHeight(0)));
            } finally {
                leitor.dispose();
            }
        } catch (IOException | RuntimeException e) {
            return Optional.empty();
        }
    }

    /** WebP: o Java não lê nativamente; as dimensões vêm do cabeçalho (VP8, VP8L ou VP8X). */
    private static Optional<Dimensoes> dimensoesWebp(byte[] b) {
        if (b.length < 30) return Optional.empty();
        if (ascii(b, 12, "VP8X")) {
            return Optional.of(new Dimensoes(1 + le24(b, 24), 1 + le24(b, 27)));
        }
        if (ascii(b, 12, "VP8L") && (b[20] & 0xFF) == 0x2F) {
            int bits = (b[21] & 0xFF) | (b[22] & 0xFF) << 8 | (b[23] & 0xFF) << 16 | (b[24] & 0xFF) << 24;
            return Optional.of(new Dimensoes(1 + (bits & 0x3FFF), 1 + ((bits >> 14) & 0x3FFF)));
        }
        if (ascii(b, 12, "VP8 ") && (b[23] & 0xFF) == 0x9D && (b[24] & 0xFF) == 0x01 && (b[25] & 0xFF) == 0x2A) {
            return Optional.of(new Dimensoes(le16(b, 26) & 0x3FFF, le16(b, 28) & 0x3FFF));
        }
        return Optional.empty();
    }

    private static boolean ascii(byte[] b, int inicio, String texto) {
        if (b.length < inicio + texto.length()) return false;
        for (int i = 0; i < texto.length(); i++) {
            if (b[inicio + i] != texto.charAt(i)) return false;
        }
        return true;
    }

    private static int le16(byte[] b, int i) {
        return (b[i] & 0xFF) | (b[i + 1] & 0xFF) << 8;
    }

    private static int le24(byte[] b, int i) {
        return (b[i] & 0xFF) | (b[i + 1] & 0xFF) << 8 | (b[i + 2] & 0xFF) << 16;
    }
}
