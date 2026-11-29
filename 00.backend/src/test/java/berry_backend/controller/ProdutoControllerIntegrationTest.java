package berry_backend.controller;

import berry_backend.AutenticacaoTestUtil;
import berry_backend.repository.ProdutoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Fluxo completo HTTP → Service → JPA, usando o H2 em memória dos testes. */
@SpringBootTest
@AutoConfigureMockMvc
class ProdutoControllerIntegrationTest {

    private static final String URL = "/api/produtos";
    private static final String BRIGADEIRO = """
            {"nome":"Brigadeiro","descricao":"Chocolate belga","preco":4.5,
             "imagem":"assets/img/produto-01.svg","ativo":true,
             "categoria":"Chocolates","opcoes":[{"nome":"Sabor","valores":["Nozes"]}]}
            """;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ProdutoRepository repository;

    /** Cabeçalho "Bearer <token>" do admin de teste, obtido pelo login real. */
    private String admin;

    @BeforeEach
    void preparar() throws Exception {
        repository.deleteAll();
        admin = AutenticacaoTestUtil.cabecalhoAdmin(mvc);
    }

    @Test
    void crudCompleto() throws Exception {
        MvcResult criado = mvc.perform(post(URL).header(HttpHeaders.AUTHORIZATION, admin).contentType(MediaType.APPLICATION_JSON).content(BRIGADEIRO))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.nome").value("Brigadeiro"))
                .andExpect(jsonPath("$.preco").value(4.5))
                .andExpect(jsonPath("$.imagem").value("assets/img/produto-01.svg"))
                .andExpect(jsonPath("$.ativo").value(true))
                .andExpect(jsonPath("$.categoria").value("Chocolates"))
                .andReturn();
        String id = criado.getResponse().getContentAsString().replaceAll(".*\"id\":(\\d+).*", "$1");

        mvc.perform(get(URL)).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(get(URL + "/" + id)).andExpect(status().isOk()).andExpect(jsonPath("$.nome").value("Brigadeiro"));

        mvc.perform(put(URL + "/" + id).header(HttpHeaders.AUTHORIZATION, admin).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Brigadeiro Gourmet\",\"preco\":5.00,\"ativo\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nome").value("Brigadeiro Gourmet"))
                .andExpect(jsonPath("$.ativo").value(false));

        assertThat(repository.findById(Long.valueOf(id)).orElseThrow().getDisponibilidade()).isFalse();

        mvc.perform(delete(URL + "/" + id).header(HttpHeaders.AUTHORIZATION, admin)).andExpect(status().isNoContent());
        mvc.perform(get(URL + "/" + id))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").value("Produto não encontrado."));
        assertThat(repository.count()).isZero();
    }

    @Test
    void gravaCategoriaUnidadeEAlergenicosEAplicaPadroes() throws Exception {
        mvc.perform(post(URL).header(HttpHeaders.AUTHORIZATION, admin).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nome":"Bolo de Pote","preco":18.9,"ativo":true,
                                 "categoria":"  Bolos ","unidade":"fatia","alergenicos":"Contém leite e glúten."}"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.categoria").value("Bolos"))
                .andExpect(jsonPath("$.unidade").value("fatia"))
                .andExpect(jsonPath("$.alergenicos").value("Contém leite e glúten."));

        mvc.perform(post(URL).header(HttpHeaders.AUTHORIZATION, admin).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Sem detalhes\",\"preco\":1,\"ativo\":true,\"categoria\":\"\"}"))
                .andExpect(jsonPath("$.categoria").value("Geral"))
                .andExpect(jsonPath("$.unidade").value("unidade"))
                .andExpect(jsonPath("$.alergenicos").doesNotExist());

        mvc.perform(post(URL).header(HttpHeaders.AUTHORIZATION, admin).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"X\",\"preco\":1,\"ativo\":true,\"categoria\":\"" + "c".repeat(61) + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.categoria").value("A categoria pode ter no máximo 60 caracteres."));
    }

    @Test
    void rejeitaDadosInvalidosComMensagemEmPortugues() throws Exception {
        mvc.perform(post(URL).header(HttpHeaders.AUTHORIZATION, admin).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"\",\"preco\":-1,\"ativo\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.nome").value("Informe o nome do produto."))
                .andExpect(jsonPath("$.campos.preco").value("O preço não pode ser negativo."));
        assertThat(repository.count()).isZero();
    }

    @Test
    void rejeitaJsonMalformado() throws Exception {
        mvc.perform(post(URL).header(HttpHeaders.AUTHORIZATION, admin).contentType(MediaType.APPLICATION_JSON).content("{nome:"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Requisição inválida."));
    }

    @Test
    void excluirInexistenteRetorna404() throws Exception {
        mvc.perform(delete(URL + "/999").header(HttpHeaders.AUTHORIZATION, admin)).andExpect(status().isNotFound());
    }

    @Test
    void corsPermiteOrigemDoFrontendEBloqueiaOutras() throws Exception {
        mvc.perform(options(URL)
                        .header(HttpHeaders.ORIGIN, "http://localhost:5500")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "PUT"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5500"));

        mvc.perform(options(URL)
                        .header(HttpHeaders.ORIGIN, "http://site-malicioso.com")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "DELETE"))
                .andExpect(status().isForbidden());
    }
}
