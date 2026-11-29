package berry_backend.controller;

import berry_backend.AutenticacaoTestUtil;
import berry_backend.ImagensDeTeste;
import berry_backend.model.Imagem;
import berry_backend.repository.ImagemRepository;
import berry_backend.service.ArmazenamentoImagens;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Upload real (arquivos em target/uploads-teste + metadados no H2). */
@SpringBootTest
@AutoConfigureMockMvc
class ImagemIntegrationTest {

    @Autowired private MockMvc mvc;
    @Autowired private ImagemRepository imagens;
    @Autowired private ArmazenamentoImagens armazenamento;
    @Autowired private JwtEncoder jwtEncoder;

    private String admin;

    @BeforeEach
    void preparar() throws Exception {
        imagens.deleteAll();
        admin = AutenticacaoTestUtil.cabecalhoAdmin(mvc);
    }

    // ------------------------------------------------------------- envio

    @Test
    void enviaImagemGravaArquivoNoDiscoESoMetadadosNoBanco() throws Exception {
        long arquivosAntes = arquivosNaPasta();

        enviar(arquivo("foto.png", ImagensDeTeste.png(40, 30)), admin)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.url").value(org.hamcrest.Matchers.matchesPattern("/uploads/[0-9a-f-]{36}\\.png")))
                .andExpect(jsonPath("$.tipo").value("image/png"))
                .andExpect(jsonPath("$.largura").value(40))
                .andExpect(jsonPath("$.altura").value(30))
                .andExpect(jsonPath("$.nomeOriginal").value("foto.png"));

        Imagem gravada = imagens.findAll().get(0);
        assertThat(Files.exists(armazenamento.pasta().resolve(gravada.getCaminho()))).isTrue();
        assertThat(arquivosNaPasta()).isEqualTo(arquivosAntes + 1);
        assertThat(gravada.getTamanhoBytes()).isPositive();
    }

    @Test
    void imagemEnviadaEhServidaPublicamenteComCacheLongo() throws Exception {
        String url = urlDe(enviar(arquivo("a.jpg", ImagensDeTeste.jpeg(20, 20)), admin));

        mvc.perform(get(url))                                     // sem token
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL,
                        org.hamcrest.Matchers.containsString("immutable")));
        mvc.perform(head(url)).andExpect(status().isOk());       // HEAD também é público
        mvc.perform(post(url)).andExpect(status().isUnauthorized()); // escrita direta não
    }

    @Test
    void aceitaWebp() throws Exception {
        enviar(arquivo("banner.webp", ImagensDeTeste.webp(1920, 800)), admin)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.url").value(org.hamcrest.Matchers.endsWith(".webp")))
                .andExpect(jsonPath("$.largura").value(1920));
    }

    // -------------------------------------------------------------- validação

    @Test
    void recusaArquivosQueNaoSaoImagensSemGravarNada() throws Exception {
        long arquivosAntes = arquivosNaPasta();

        enviar(arquivo("foto.jpg", "texto disfarçado de jpg".getBytes()), admin)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Formato não aceito. Envie uma imagem JPG, PNG ou WebP."));
        enviar(arquivo("logo.svg", ImagensDeTeste.svg()), admin).andExpect(status().isBadRequest());
        enviar(arquivo("vazio.png", new byte[0]), admin)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Envie um arquivo de imagem."));
        enviar(arquivo("bomba.png", ImagensDeTeste.pngComDimensoesGigantes()), admin)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A imagem pode ter no máximo 8000 × 8000 pixels."));

        assertThat(imagens.count()).isZero();
        assertThat(arquivosNaPasta()).isEqualTo(arquivosAntes);
    }

    @Test
    void recusaArquivoAcimaDoLimite() throws Exception {
        byte[] grande = new byte[5 * 1024 * 1024 + 1];
        System.arraycopy(ImagensDeTeste.png(10, 10), 0, grande, 0, 8);
        enviar(arquivo("grande.png", grande), admin)
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.mensagem").value("A imagem pode ter no máximo 5 MB."));
        assertThat(imagens.count()).isZero();
    }

    @Test
    void envioSemOCampoArquivoRetorna400() throws Exception {
        mvc.perform(multipart("/api/imagens")
                        .file(new MockMultipartFile("outroCampo", "a.png", "image/png", ImagensDeTeste.png(5, 5)))
                        .header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isBadRequest());
    }

    @Test
    void nomeOriginalEhHigienizadoENuncaViraCaminho() throws Exception {
        enviar(arquivo("../../etc/<script>passwd.png", ImagensDeTeste.png(5, 5)), admin)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nomeOriginal").value("scriptpasswd.png"))
                .andExpect(jsonPath("$.url").value(org.hamcrest.Matchers.matchesPattern("/uploads/[0-9a-f-]{36}\\.png")));
    }

    // ------------------------------------------------------------ autorização

    @Test
    void operacoesExigemPerfilAdmin() throws Exception {
        String cliente = AutenticacaoTestUtil.cabecalhoCliente(jwtEncoder);
        MockMultipartFile png = arquivo("a.png", ImagensDeTeste.png(5, 5));

        enviar(png, null).andExpect(status().isUnauthorized());
        enviar(png, cliente).andExpect(status().isForbidden());
        mvc.perform(get("/api/imagens")).andExpect(status().isUnauthorized());

        long id = idDe(enviar(png, admin));
        substituir(id, png, null).andExpect(status().isUnauthorized());
        substituir(id, png, cliente).andExpect(status().isForbidden());
        mvc.perform(delete("/api/imagens/" + id)).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/imagens/" + id).header(HttpHeaders.AUTHORIZATION, cliente))
                .andExpect(status().isForbidden());
        assertThat(imagens.count()).isEqualTo(1);
    }

    // ---------------------------------------------------- substituir / excluir

    @Test
    void substituirMantemOIdTrocaOArquivoEApagaOAntigoSoDepois() throws Exception {
        ResultActions envio = enviar(arquivo("v1.png", ImagensDeTeste.png(10, 10)), admin);
        long id = idDe(envio);
        Path antigo = arquivoDe(urlDe(envio));

        String novaUrl = urlDe(substituir(id, arquivo("v2.jpg", ImagensDeTeste.jpeg(30, 20)), admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.tipo").value("image/jpeg"))
                .andExpect(jsonPath("$.largura").value(30)));

        assertThat(Files.exists(arquivoDe(novaUrl))).isTrue();
        assertThat(Files.exists(antigo)).isFalse();
        assertThat(imagens.count()).isEqualTo(1);
    }

    @Test
    void substituicaoInvalidaPreservaImagemAnterior() throws Exception {
        ResultActions envio = enviar(arquivo("v1.png", ImagensDeTeste.png(10, 10)), admin);
        long id = idDe(envio);
        Path antigo = arquivoDe(urlDe(envio));
        long arquivosAntes = arquivosNaPasta();

        substituir(id, arquivo("v2.png", ImagensDeTeste.svg()), admin).andExpect(status().isBadRequest());

        assertThat(Files.exists(antigo)).isTrue();
        assertThat(arquivosNaPasta()).isEqualTo(arquivosAntes);
        assertThat(imagens.findById(id).orElseThrow().getTipoMime()).isEqualTo("image/png");
    }

    @Test
    void excluirRemoveRegistroEArquivo() throws Exception {
        ResultActions envio = enviar(arquivo("a.png", ImagensDeTeste.png(5, 5)), admin);
        long id = idDe(envio);
        String url = urlDe(envio);

        mvc.perform(delete("/api/imagens/" + id).header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isNoContent());

        assertThat(imagens.existsById(id)).isFalse();
        assertThat(Files.exists(arquivoDe(url))).isFalse();
        mvc.perform(get(url)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/imagens/" + id).header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------ apoio

    private static MockMultipartFile arquivo(String nome, byte[] conteudo) {
        return new MockMultipartFile("arquivo", nome, "application/octet-stream", conteudo);
    }

    private ResultActions enviar(MockMultipartFile arquivo, String autorizacao) throws Exception {
        var requisicao = multipart("/api/imagens").file(arquivo);
        if (autorizacao != null) requisicao.header(HttpHeaders.AUTHORIZATION, autorizacao);
        return mvc.perform(requisicao);
    }

    private ResultActions substituir(long id, MockMultipartFile arquivo, String autorizacao) throws Exception {
        var requisicao = multipart(HttpMethod.PUT, "/api/imagens/" + id).file(arquivo);
        if (autorizacao != null) requisicao.header(HttpHeaders.AUTHORIZATION, autorizacao);
        return mvc.perform(requisicao);
    }

    private static String corpo(ResultActions resultado) throws Exception {
        return resultado.andReturn().getResponse().getContentAsString();
    }

    private static long idDe(ResultActions resultado) throws Exception {
        return Long.parseLong(corpo(resultado).replaceAll("^\\{\"id\":(\\d+).*", "$1"));
    }

    private static String urlDe(ResultActions resultado) throws Exception {
        return corpo(resultado).replaceAll(".*\"url\":\"([^\"]+)\".*", "$1");
    }

    private Path arquivoDe(String url) {
        return armazenamento.pasta().resolve(url.replace("/uploads/", ""));
    }

    private long arquivosNaPasta() throws IOException {
        Files.createDirectories(armazenamento.pasta());
        try (Stream<Path> arquivos = Files.list(armazenamento.pasta())) {
            return arquivos.count();
        }
    }
}
