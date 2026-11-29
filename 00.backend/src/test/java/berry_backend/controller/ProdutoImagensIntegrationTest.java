package berry_backend.controller;

import berry_backend.AutenticacaoTestUtil;
import berry_backend.ImagensDeTeste;
import berry_backend.repository.ImagemRepository;
import berry_backend.repository.ProdutoImagemRepository;
import berry_backend.repository.ProdutoRepository;
import berry_backend.service.ArmazenamentoImagens;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.file.Files;
import java.util.List;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Fotos dos produtos: ordem, capa, validação e proteção das imagens em uso (H2 de testes). */
@SpringBootTest
@AutoConfigureMockMvc
class ProdutoImagensIntegrationTest {

    @Autowired private MockMvc mvc;
    @Autowired private ProdutoRepository produtos;
    @Autowired private ProdutoImagemRepository fotos;
    @Autowired private ImagemRepository imagens;
    @Autowired private ArmazenamentoImagens armazenamento;

    private String admin;
    private long foto1, foto2, foto3;
    private String url1, url2;

    @BeforeEach
    void preparar() throws Exception {
        fotos.deleteAll();
        produtos.deleteAll();
        imagens.deleteAll();
        admin = AutenticacaoTestUtil.cabecalhoAdmin(mvc);
        String r1 = corpo(enviarImagem("a.png")), r2 = corpo(enviarImagem("b.png")), r3 = corpo(enviarImagem("c.png"));
        foto1 = id(r1); foto2 = id(r2); foto3 = id(r3);
        url1 = url(r1); url2 = url(r2);
    }

    @Test
    void criaProdutoComFotosEmOrdemEACapaEhAPrimeira() throws Exception {
        criarProduto(List.of(foto2, foto1))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imagens", hasSize(2)))
                .andExpect(jsonPath("$.imagens[0].id").value(foto2))
                .andExpect(jsonPath("$.imagens[1].id").value(foto1))
                .andExpect(jsonPath("$.imagem").value(url2));                  // capa = primeira

        mvc.perform(get("/api/produtos"))                                       // catálogo público
                .andExpect(jsonPath("$[0].imagem").value(url2))
                .andExpect(jsonPath("$[0].imagens[1].url").value(url1));
        assertThat(produtos.findAll().get(0).getFotoUrl()).isEqualTo(url2);     // compatibilidade
    }

    @Test
    void atualizarReordenaRemoveEAdicionaFotos() throws Exception {
        long id = id(corpo(criarProduto(List.of(foto1, foto2))));

        atualizarProduto(id, List.of(foto3, foto1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.imagens[0].id").value(foto3))
                .andExpect(jsonPath("$.imagens[1].id").value(foto1));

        assertThat(fotos.findAll()).hasSize(2);
        assertThat(fotos.findAll().stream().map(f -> f.getIdImagem()).collect(Collectors.toSet()))
                .containsExactlyInAnyOrder(foto3, foto1);
    }

    @Test
    void semFotosUsaIlustracaoEIgnoraUploadSolto() throws Exception {
        long id = id(corpo(criarProduto(List.of(foto1))));

        // Remove todas as fotos: a capa volta para a ilustração informada.
        mvc.perform(put("/api/produtos/" + id).header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Bolo\",\"preco\":10,\"ativo\":true,\"imagem\":\"assets/img/produto-02.svg\",\"imagens\":[]}"))
                .andExpect(jsonPath("$.imagens", hasSize(0)))
                .andExpect(jsonPath("$.imagem").value("assets/img/produto-02.svg"));

        // Uma URL de /uploads só vira capa pela lista de fotos (senão poderia ser excluída em uso).
        mvc.perform(put("/api/produtos/" + id).header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Bolo\",\"preco\":10,\"ativo\":true,\"imagem\":\"" + url1 + "\"}"))
                .andExpect(jsonPath("$.imagem").doesNotExist());
    }

    @Test
    void recusaFotoInexistenteRepetidaOuAlemDoLimite() throws Exception {
        criarProduto(List.of(999_999L)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Uma das fotos não existe mais. Envie a foto novamente."));
        criarProduto(List.of(foto1, foto1)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A mesma foto foi escolhida mais de uma vez."));
        criarProduto(List.of(1L, 2L, 3L, 4L, 5L, 6L, 7L, 8L, 9L)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.imagens").value("Máximo de 8 fotos por produto."));
        assertThat(produtos.count()).isZero();
    }

    @Test
    void excluirProdutoMantemAsImagensParaODesfazer() throws Exception {
        long id = id(corpo(criarProduto(List.of(foto1, foto2))));

        mvc.perform(delete("/api/produtos/" + id).header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isNoContent());

        assertThat(fotos.count()).isZero();
        assertThat(imagens.existsById(foto1)).isTrue();
        assertThat(Files.exists(armazenamento.pasta().resolve(url1.replace("/uploads/", "")))).isTrue();
        criarProduto(List.of(foto1, foto2)).andExpect(status().isCreated());       // "Desfazer"
    }

    @Test
    void imagemEmUsoNaoPodeSerExcluidaMasDepoisDeLiberadaPode() throws Exception {
        long id = id(corpo(criarProduto(List.of(foto1))));

        mvc.perform(delete("/api/imagens/" + foto1).header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensagem").value(
                        "Esta imagem está sendo usada por um produto. Remova-a do produto antes de excluir."));

        atualizarProduto(id, List.of()).andExpect(status().isOk());
        mvc.perform(delete("/api/imagens/" + foto1).header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isNoContent());
    }

    @Test
    void substituirImagemDaCapaAtualizaOProduto() throws Exception {
        long id = id(corpo(criarProduto(List.of(foto1))));

        String nova = url(corpo(mvc.perform(multipart(HttpMethod.PUT, "/api/imagens/" + foto1)
                        .file(new MockMultipartFile("arquivo", "nova.jpg", "image/jpeg", ImagensDeTeste.jpeg(20, 20)))
                        .header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isOk())));

        mvc.perform(get("/api/produtos/" + id))
                .andExpect(jsonPath("$.imagem").value(nova))
                .andExpect(jsonPath("$.imagens[0].url").value(nova));
        assertThat(produtos.findById(id).orElseThrow().getFotoUrl()).isEqualTo(nova);
    }

    // ------------------------------------------------------------------ apoio

    private ResultActions enviarImagem(String nome) throws Exception {
        return mvc.perform(multipart("/api/imagens")
                .file(new MockMultipartFile("arquivo", nome, "image/png", ImagensDeTeste.png(16, 16)))
                .header(HttpHeaders.AUTHORIZATION, admin));
    }

    private ResultActions criarProduto(List<Long> idsFotos) throws Exception {
        return mvc.perform(post("/api/produtos").header(HttpHeaders.AUTHORIZATION, admin)
                .contentType(MediaType.APPLICATION_JSON).content(json(idsFotos)));
    }

    private ResultActions atualizarProduto(long id, List<Long> idsFotos) throws Exception {
        return mvc.perform(put("/api/produtos/" + id).header(HttpHeaders.AUTHORIZATION, admin)
                .contentType(MediaType.APPLICATION_JSON).content(json(idsFotos)));
    }

    private static String json(List<Long> idsFotos) {
        return "{\"nome\":\"Bolo\",\"preco\":10,\"ativo\":true,\"imagem\":\"assets/img/produto-01.svg\",\"imagens\":"
                + idsFotos + "}";
    }

    private static String corpo(ResultActions r) throws Exception {
        return r.andReturn().getResponse().getContentAsString();
    }

    private static long id(String corpo) {
        return Long.parseLong(corpo.replaceAll("^\\{\"id\":(\\d+).*", "$1"));
    }

    private static String url(String corpo) {
        return corpo.replaceAll(".*\"url\":\"([^\"]+)\".*", "$1");
    }
}
