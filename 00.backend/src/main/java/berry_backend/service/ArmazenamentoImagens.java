package berry_backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

/**
 * Arquivos de imagem no disco, dentro da pasta configurada em app.uploads.dir
 * (variável UPLOADS_DIR). Os nomes são sempre gerados aqui (UUID + extensão do
 * formato detectado): o nome enviado pelo usuário nunca vira caminho.
 */
@Component
public class ArmazenamentoImagens {

    private static final Logger log = LoggerFactory.getLogger(ArmazenamentoImagens.class);

    private final Path pasta;

    public ArmazenamentoImagens(@Value("${app.uploads.dir}") String pasta) {
        this.pasta = Path.of(pasta).toAbsolutePath().normalize();
    }

    public Path pasta() {
        return pasta;
    }

    /**
     * Grava num arquivo temporário e só então move para o nome final, para
     * nunca existir uma imagem pela metade com o nome definitivo.
     * @return nome do arquivo gerado (relativo à pasta).
     */
    public String gravar(byte[] conteudo, String extensao) {
        String nome = UUID.randomUUID() + "." + extensao;
        Path temporario = null;
        try {
            Files.createDirectories(pasta);
            temporario = Files.createTempFile(pasta, ".envio-", ".part");
            Files.write(temporario, conteudo);
            mover(temporario, pasta.resolve(nome));
            return nome;
        } catch (IOException e) {
            apagarSilenciosamente(temporario);
            throw new UncheckedIOException("Falha ao gravar a imagem em " + pasta, e);
        }
    }

    /** Apaga o arquivo; uma falha só é registrada (o arquivo vira órfão, sem afetar o sistema). */
    public void apagar(String nome) {
        Path arquivo = pasta.resolve(nome).normalize();
        if (!arquivo.startsWith(pasta)) {           // defesa: nunca sai da pasta de uploads
            log.warn("Tentativa de apagar arquivo fora da pasta de uploads: {}", nome);
            return;
        }
        apagarSilenciosamente(arquivo);
    }

    private static void mover(Path origem, Path destino) throws IOException {
        try {
            Files.move(origem, destino, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(origem, destino);
        }
    }

    private static void apagarSilenciosamente(Path arquivo) {
        if (arquivo == null) return;
        try {
            Files.deleteIfExists(arquivo);
        } catch (IOException e) {
            log.warn("Não foi possível apagar {}", arquivo, e);
        }
    }
}
