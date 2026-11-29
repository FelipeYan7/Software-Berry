package berry_backend.service;

import berry_backend.dto.ImagemResponse;
import berry_backend.exception.ArquivoGrandeDemaisException;
import berry_backend.exception.ConflitoException;
import berry_backend.exception.DadosInvalidosException;
import berry_backend.exception.RecursoNaoEncontradoException;
import berry_backend.model.Imagem;
import berry_backend.repository.ImagemRepository;
import berry_backend.repository.ProdutoImagemRepository;
import berry_backend.repository.ProdutoRepository;
import berry_backend.service.InspetorImagem.Dimensoes;
import berry_backend.service.InspetorImagem.Formato;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.unit.DataSize;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Upload, substituição e exclusão de imagens (somente ADMIN, ver SecurityConfig).
 *
 * Ordem segura das operações:
 * - o arquivo novo é gravado ANTES do banco; se o banco falhar (rollback), ele é apagado;
 * - o arquivo antigo (substituição/exclusão) só é apagado DEPOIS do commit.
 */
@Service
public class ImagemService {

    private final ImagemRepository repository;
    private final ProdutoImagemRepository fotos;
    private final ProdutoRepository produtos;
    private final ConfiguracaoLojaService configuracao;
    private final ArmazenamentoImagens armazenamento;
    private final DataSize tamanhoMaximo;
    private final int dimensaoMaxima;

    public ImagemService(ImagemRepository repository,
                         ProdutoImagemRepository fotos,
                         ProdutoRepository produtos,
                         ConfiguracaoLojaService configuracao,
                         ArmazenamentoImagens armazenamento,
                         @Value("${spring.servlet.multipart.max-file-size:5MB}") DataSize tamanhoMaximo,
                         @Value("${app.uploads.dimensao-maxima:8000}") int dimensaoMaxima) {
        this.repository = repository;
        this.fotos = fotos;
        this.produtos = produtos;
        this.configuracao = configuracao;
        this.armazenamento = armazenamento;
        this.tamanhoMaximo = tamanhoMaximo;
        this.dimensaoMaxima = dimensaoMaxima;
    }

    @Transactional(readOnly = true)
    public List<ImagemResponse> listar() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "idImagem")).stream()
                .map(ImagemResponse::from)
                .toList();
    }

    @Transactional
    public ImagemResponse enviar(MultipartFile arquivo) {
        ArquivoValidado validado = validar(arquivo);
        String novo = gravarComDescarteSeFalhar(validado);

        Imagem imagem = new Imagem();
        preencher(imagem, validado, novo);
        return ImagemResponse.from(repository.saveAndFlush(imagem));
    }

    /** Troca o arquivo mantendo o mesmo id. O arquivo anterior só é apagado após o commit. */
    @Transactional
    public ImagemResponse substituir(Long id, MultipartFile arquivo) {
        Imagem imagem = buscar(id);
        ArquivoValidado validado = validar(arquivo);       // inválido: nada muda
        String novo = gravarComDescarteSeFalhar(validado);

        String anterior = imagem.getCaminho();
        preencher(imagem, validado, novo);
        repository.saveAndFlush(imagem);
        // Produtos que usam esta imagem como capa passam a apontar para o arquivo novo.
        produtos.trocarFotoUrl(ImagemResponse.PREFIXO_URL + anterior, ImagemResponse.PREFIXO_URL + novo);
        apagarAposCommit(anterior);
        return ImagemResponse.from(imagem);
    }

    /** Imagem em uso por algum produto ou pela aparência da loja não pode ser excluída (HTTP 409). */
    @Transactional
    public void excluir(Long id) {
        Imagem imagem = buscar(id);
        if (fotos.existsByIdImagem(id) || produtos.existsByFotoUrl(ImagemResponse.PREFIXO_URL + imagem.getCaminho())) {
            throw new ConflitoException("Esta imagem está sendo usada por um produto. Remova-a do produto antes de excluir.");
        }
        if (configuracao.usaImagem(id)) {
            throw new ConflitoException("Esta imagem está sendo usada na aparência da loja (logo, ícone ou banner). "
                    + "Remova-a de lá antes de excluir.");
        }
        repository.delete(imagem);
        repository.flush();
        apagarAposCommit(imagem.getCaminho());
    }

    // ------------------------------------------------------------- validação

    private record ArquivoValidado(byte[] conteudo, Formato formato, Dimensoes dimensoes, String nomeOriginal) {
    }

    private ArquivoValidado validar(MultipartFile arquivo) {
        if (arquivo == null || arquivo.isEmpty()) {
            throw new DadosInvalidosException("Envie um arquivo de imagem.");
        }
        if (arquivo.getSize() > tamanhoMaximo.toBytes()) {
            throw new ArquivoGrandeDemaisException(
                    "A imagem pode ter no máximo " + tamanhoMaximo.toMegabytes() + " MB.");
        }

        byte[] conteudo = lerBytes(arquivo);
        Formato formato = InspetorImagem.detectar(conteudo)
                .orElseThrow(() -> new DadosInvalidosException("Formato não aceito. Envie uma imagem JPG, PNG ou WebP."));
        Dimensoes dimensoes = InspetorImagem.dimensoes(conteudo, formato)
                .orElseThrow(() -> new DadosInvalidosException(
                        "Não foi possível ler a imagem. O arquivo pode estar corrompido."));
        if (dimensoes.largura() < 1 || dimensoes.altura() < 1
                || dimensoes.largura() > dimensaoMaxima || dimensoes.altura() > dimensaoMaxima) {
            throw new DadosInvalidosException(
                    "A imagem pode ter no máximo " + dimensaoMaxima + " × " + dimensaoMaxima + " pixels.");
        }
        return new ArquivoValidado(conteudo, formato, dimensoes, higienizarNome(arquivo.getOriginalFilename()));
    }

    /**
     * O nome original é só informativo (nunca vira caminho): remove pastas,
     * caracteres de controle e símbolos proibidos, e limita o tamanho.
     */
    static String higienizarNome(String nome) {
        if (nome == null) return null;
        String semPasta = nome.substring(Math.max(nome.lastIndexOf('/'), nome.lastIndexOf('\\')) + 1);
        String limpo = semPasta.replaceAll("[\\p{Cntrl}<>:\"|?*]", "").trim();
        if (limpo.isEmpty()) return null;
        return limpo.length() > 255 ? limpo.substring(limpo.length() - 255) : limpo;
    }

    private static byte[] lerBytes(MultipartFile arquivo) {
        try {
            return arquivo.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException("Falha ao ler o arquivo enviado", e);
        }
    }

    // ----------------------------------------------------------- persistência

    private void preencher(Imagem imagem, ArquivoValidado validado, String caminho) {
        imagem.setCaminho(caminho);
        imagem.setTipoMime(validado.formato().mime);
        imagem.setTamanhoBytes((long) validado.conteudo().length);
        imagem.setLargura(validado.dimensoes().largura());
        imagem.setAltura(validado.dimensoes().altura());
        imagem.setNomeOriginal(validado.nomeOriginal());
        imagem.setCriadoEm(LocalDateTime.now());
    }

    private Imagem buscar(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Imagem não encontrada."));
    }

    /** Grava o arquivo e garante que ele seja apagado se a transação não for confirmada. */
    private String gravarComDescarteSeFalhar(ArquivoValidado validado) {
        String nome = armazenamento.gravar(validado.conteudo(), validado.formato().extensao);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) armazenamento.apagar(nome);
            }
        });
        return nome;
    }

    private void apagarAposCommit(String nome) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                armazenamento.apagar(nome);
            }
        });
    }
}
