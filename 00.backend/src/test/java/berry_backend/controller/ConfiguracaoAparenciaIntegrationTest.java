package berry_backend.controller;

import berry_backend.AutenticacaoTestUtil;
import berry_backend.ImagensDeTeste;
import berry_backend.model.ConfiguracaoLoja;
import berry_backend.repository.ConfiguracaoLojaRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Etapa 4: identidade visual, banners, seções e informações da loja (H2 de testes). */
@SpringBootTest
@AutoConfigureMockMvc
class ConfiguracaoAparenciaIntegrationTest {

    private static final String URL = "/api/configuracoes";

    @Autowired private MockMvc mvc;
    @Autowired private ConfiguracaoLojaRepository repository;

    private String admin;

    @BeforeEach
    void preparar() throws Exception {
        repository.deleteAll();
        admin = AutenticacaoTestUtil.cabecalhoAdmin(mvc);
    }

    @AfterEach
    void limpar() {
        repository.deleteAll();   // não deixa imagens "em uso" para os outros testes
    }

    @Test
    void salvaIdentidadeBannersSecoesEInformacoesEOServidorResolveAsUrls() throws Exception {
        long logo = enviarImagem();
        long banner1 = enviarImagem();
        long banner2 = enviarImagem();
        long banner2Celular = enviarImagem();

        salvar("""
                {"identidade":{"logoImagem":{"id":%d,"url":"https://malicioso.example/x.png"},
                               "corSecundaria":"#123456","corFundo":"#fafafa","fonte":"classica",
                               "estiloBotao":"reto","estiloCard":"borda"},
                 "banners":[{"imagem":{"id":%d},"titulo":"Primeiro","ativo":true,"linkBotao":"#cardapio","textoBotao":"Ver"},
                            {"imagem":{"id":%d},"imagemCelular":{"id":%d},"titulo":"Segundo","ativo":false,
                             "linkBotao":"https://exemplo.com.br/promo"}],
                 "secoes":[{"tipo":"banners","ativa":true},{"tipo":"produtos","ativa":true,"layout":"lista",
                            "titulo":"Cardápio"},{"tipo":"sobre","ativa":false},{"tipo":"abertura","ativa":true},
                           {"tipo":"contato","ativa":true}],
                 "descricaoLoja":"Doces caseiros","endereco":"Rua Teste, 1","documento":"00.000.000/0001-00",
                 "facebook":"docesteste","tiktok":"@docesteste","site":"https://exemplo.com.br"}
                """.formatted(logo, banner1, banner2, banner2Celular))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.identidade.logoImagem.url").value(org.hamcrest.Matchers.startsWith("/uploads/")));

        // Leitura pública, sem login.
        mvc.perform(get(URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.identidade.logoImagem.id").value(logo))
                .andExpect(jsonPath("$.identidade.logoImagem.url").value(org.hamcrest.Matchers.startsWith("/uploads/")))
                .andExpect(jsonPath("$.identidade.fonte").value("classica"))
                .andExpect(jsonPath("$.banners[0].titulo").value("Primeiro"))
                .andExpect(jsonPath("$.banners[1].ativo").value(false))
                .andExpect(jsonPath("$.banners[1].imagemCelular.id").value(banner2Celular))
                .andExpect(jsonPath("$.secoes[0].tipo").value("banners"))
                .andExpect(jsonPath("$.secoes[1].layout").value("lista"))
                .andExpect(jsonPath("$.secoes[2].ativa").value(false))
                .andExpect(jsonPath("$.site").value("https://exemplo.com.br"));

        // No banco fica só o id: a url enviada pelo navegador foi descartada.
        String gravado = repository.findById(ConfiguracaoLoja.ID_UNICO).orElseThrow().getDados();
        assertThat(gravado).doesNotContain("malicioso").doesNotContain("/uploads/");
    }

    @Test
    void reordenarBannersESecoesMantemANovaOrdem() throws Exception {
        long a = enviarImagem();
        long b = enviarImagem();
        salvar(doisBanners(a, b)).andExpect(status().isOk());
        salvar(doisBanners(b, a)).andExpect(status().isOk());

        mvc.perform(get(URL))
                .andExpect(jsonPath("$.banners[0].imagem.id").value(b))
                .andExpect(jsonPath("$.banners[1].imagem.id").value(a));
    }

    @Test
    void substituirImagemAtualizaAUrlNaLojaSemSalvarDeNovo() throws Exception {
        long id = enviarImagem();
        salvar("{\"identidade\":{\"favicon\":{\"id\":" + id + "}}}").andExpect(status().isOk());
        String antes = urlFavicon();

        mvc.perform(multipart(HttpMethod.PUT, "/api/imagens/" + id).file(arquivo())
                        .header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isOk());

        assertThat(urlFavicon()).isNotEqualTo(antes).startsWith("/uploads/");
    }

    @Test
    void imagemUsadaNaLojaNaoPodeSerExcluidaAteSairDaConfiguracao() throws Exception {
        long id = enviarImagem();
        salvar("{\"banners\":[{\"imagem\":{\"id\":" + id + "}}]}").andExpect(status().isOk());

        mvc.perform(delete("/api/imagens/" + id).header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensagem").value(org.hamcrest.Matchers.containsString("aparência da loja")));

        salvar("{\"banners\":[]}").andExpect(status().isOk());
        mvc.perform(delete("/api/imagens/" + id).header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isNoContent());
    }

    // ---------------------------------------------------------------- validação

    @Test
    void rejeitaImagemInexistente() throws Exception {
        salvar("{\"banners\":[{\"imagem\":{\"id\":999999}}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value(org.hamcrest.Matchers.containsString("não existe")));
        assertThat(repository.count()).isZero();
    }

    @Test
    void rejeitaBannerSemImagemEMaisDeOitoBanners() throws Exception {
        salvar("{\"banners\":[{\"titulo\":\"sem imagem\"}]}").andExpect(status().isBadRequest());

        long id = enviarImagem();
        String banner = "{\"imagem\":{\"id\":" + id + "}}";
        salvar("{\"banners\":[" + String.join(",", java.util.Collections.nCopies(9, banner)) + "]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.banners").value("Máximo de 8 banners."));
    }

    @Test
    void secaoDeProdutosNaoPodeSerDesativadaNemSecaoRepetida() throws Exception {
        salvar("{\"secoes\":[{\"tipo\":\"produtos\",\"ativa\":false}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A seção de produtos não pode ser desativada."));
        salvar("{\"secoes\":[{\"tipo\":\"sobre\"},{\"tipo\":\"sobre\"}]}").andExpect(status().isBadRequest());
        salvar("{\"secoes\":[{\"tipo\":\"rodape-hacker\"}]}").andExpect(status().isBadRequest());
    }

    @Test
    void rejeitaLinksEValoresDeEstiloForaDaLista() throws Exception {
        long id = enviarImagem();
        for (String link : new String[]{"javascript:alert(1)", "http://inseguro.com", "#admin", "https://a b"}) {
            salvar("{\"banners\":[{\"imagem\":{\"id\":" + id + "},\"linkBotao\":\"" + link + "\"}]}")
                    .andExpect(status().isBadRequest());
        }
        salvar("{\"site\":\"javascript:alert(1)\"}").andExpect(status().isBadRequest());
        salvar("{\"identidade\":{\"fonte\":\"Comic Sans\"}}").andExpect(status().isBadRequest());
        salvar("{\"identidade\":{\"corFundo\":\"white\"}}").andExpect(status().isBadRequest());
        salvar("{\"identidade\":{\"estiloCard\":\"neon\"}}").andExpect(status().isBadRequest());
    }

    @Test
    void fonteArredondadaRemovidaEhGravadaComoPadraoSemQuebrarOSalvamento() throws Exception {
        salvar("{\"nomeLoja\":\"Loja\",\"identidade\":{\"fonte\":\"arredondada\",\"estiloBotao\":\"reto\"}}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.identidade.fonte").doesNotExist())
                .andExpect(jsonPath("$.identidade.estiloBotao").value("reto"));

        String gravado = repository.findById(ConfiguracaoLoja.ID_UNICO).orElseThrow().getDados();
        assertThat(gravado).doesNotContain("arredondada").contains("reto");
    }

    @Test
    void configuracaoAntigaComFonteArredondadaEhLidaComoPadrao() throws Exception {
        ConfiguracaoLoja antiga = new ConfiguracaoLoja();
        antiga.setDados("{\"nomeLoja\":\"Antiga\",\"identidade\":{\"fonte\":\"arredondada\",\"estiloCard\":\"borda\"}}");
        antiga.setAtualizadoEm(java.time.LocalDateTime.now());
        repository.saveAndFlush(antiga);

        mvc.perform(get(URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nomeLoja").value("Antiga"))
                .andExpect(jsonPath("$.identidade.fonte").doesNotExist())
                .andExpect(jsonPath("$.identidade.estiloCard").value("borda"));
    }

    @Test
    void escritaDaAparenciaExigeAdmin() throws Exception {
        mvc.perform(put(URL).contentType(MediaType.APPLICATION_JSON).content("{\"identidade\":{\"fonte\":\"moderna\"}}"))
                .andExpect(status().isUnauthorized());
        assertThat(repository.count()).isZero();
    }

    // ---------------------------------------------------------------- apoio

    private static String doisBanners(long primeiro, long segundo) {
        return "{\"banners\":[{\"imagem\":{\"id\":" + primeiro + "}},{\"imagem\":{\"id\":" + segundo + "}}]}";
    }

    private String urlFavicon() throws Exception {
        String json = mvc.perform(get(URL)).andReturn().getResponse().getContentAsString();
        return JsonPath.read(json, "$.identidade.favicon.url");
    }

    private long enviarImagem() throws Exception {
        String json = mvc.perform(multipart("/api/imagens").file(arquivo())
                        .header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    private static MockMultipartFile arquivo() {
        return new MockMultipartFile("arquivo", "teste.png", "image/png", ImagensDeTeste.png(30, 20));
    }

    private ResultActions salvar(String json) throws Exception {
        return mvc.perform(put(URL).header(HttpHeaders.AUTHORIZATION, admin)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
