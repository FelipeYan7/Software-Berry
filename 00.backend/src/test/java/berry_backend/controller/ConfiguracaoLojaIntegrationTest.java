package berry_backend.controller;

import berry_backend.AutenticacaoTestUtil;
import berry_backend.model.ConfiguracaoLoja;
import berry_backend.repository.ConfiguracaoLojaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Configurações da loja: leitura pública, escrita só ADMIN, validação e persistência (H2 de testes). */
@SpringBootTest
@AutoConfigureMockMvc
class ConfiguracaoLojaIntegrationTest {

    private static final String URL = "/api/configuracoes";
    private static final String CONFIG_COMPLETA = """
            {"nomeLoja":"Doces da Ana","logo":"🍬","assinatura":"Feito com amor",
             "bannerTitulo":"Bem-vindo","bannerSubtitulo":"Peça pelo WhatsApp","textoRodape":"Rodapé",
             "tema":"chocolate","corPrimaria":"#96603a",
             "whatsapp":"5511999999999","saudacao":"Olá!","taxaEntrega":7.5,
             "formasPagamento":["Pix","Dinheiro"],"formasEntrega":["Retirada"],
             "contatoTelefone":"(11) 99999-9999","contatoInstagram":"@docesdaana",
             "horarioAtendimento":"9h às 18h","avisoEncomenda":"Peça com antecedência",
             "faq":[{"pergunta":"Entregam?","resposta":"Sim, no centro."}],
             "buscaSemResultadoTitulo":"Nada aqui","buscaSemResultadoTexto":"Tente outro nome"}
            """;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ConfiguracaoLojaRepository repository;

    @Autowired
    private JwtEncoder jwtEncoder;

    private String admin;

    @BeforeEach
    void preparar() throws Exception {
        repository.deleteAll();
        admin = AutenticacaoTestUtil.cabecalhoAdmin(mvc);
    }

    // ---------------------------------------------------------- leitura pública

    @Test
    void semConfiguracaoSalvaDevolveObjetoVazioParaOFrontUsarOsPadroes() throws Exception {
        mvc.perform(get(URL))
                .andExpect(status().isOk())
                .andExpect(content().json("{}", true));
    }

    @Test
    void adminSalvaEVisitanteSemLoginConsegueLer() throws Exception {
        salvarComoAdmin(CONFIG_COMPLETA)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nomeLoja").value("Doces da Ana"));

        mvc.perform(get(URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tema").value("chocolate"))
                .andExpect(jsonPath("$.corPrimaria").value("#96603a"))
                .andExpect(jsonPath("$.taxaEntrega").value(7.5))
                .andExpect(jsonPath("$.formasPagamento[1]").value("Dinheiro"))
                .andExpect(jsonPath("$.faq[0].resposta").value("Sim, no centro."))
                .andExpect(jsonPath("$.logo").value("🍬"));
    }

    @Test
    void configuracaoFicaGravadaNoBancoEmLinhaUnica() throws Exception {
        salvarComoAdmin(CONFIG_COMPLETA).andExpect(status().isOk());
        salvarComoAdmin(CONFIG_COMPLETA.replace("Doces da Ana", "Doces da Bia")).andExpect(status().isOk());

        assertThat(repository.count()).isEqualTo(1);
        ConfiguracaoLoja gravada = repository.findById(ConfiguracaoLoja.ID_UNICO).orElseThrow();
        assertThat(gravada.getDados()).contains("Doces da Bia").doesNotContain("Doces da Ana");
        assertThat(gravada.getAtualizadoEm()).isNotNull();
    }

    @Test
    void restaurarPadraoApagaConfiguracao() throws Exception {
        salvarComoAdmin(CONFIG_COMPLETA).andExpect(status().isOk());

        mvc.perform(delete(URL).header(HttpHeaders.AUTHORIZATION, admin)).andExpect(status().isNoContent());
        mvc.perform(get(URL)).andExpect(content().json("{}", true));
        // Restaurar de novo, sem nada salvo, não é erro.
        mvc.perform(delete(URL).header(HttpHeaders.AUTHORIZATION, admin)).andExpect(status().isNoContent());
    }

    // ------------------------------------------------------------- autorização

    @Test
    void escritaSemLoginRetorna401EComPerfilNaoAdminRetorna403() throws Exception {
        mvc.perform(put(URL).contentType(MediaType.APPLICATION_JSON).content(CONFIG_COMPLETA))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete(URL)).andExpect(status().isUnauthorized());

        String cliente = AutenticacaoTestUtil.cabecalhoCliente(jwtEncoder);
        mvc.perform(put(URL).header(HttpHeaders.AUTHORIZATION, cliente)
                        .contentType(MediaType.APPLICATION_JSON).content(CONFIG_COMPLETA))
                .andExpect(status().isForbidden());
        mvc.perform(delete(URL).header(HttpHeaders.AUTHORIZATION, cliente)).andExpect(status().isForbidden());

        assertThat(repository.count()).isZero();
    }

    // ---------------------------------------------------------------- validação

    @Test
    void rejeitaCorQueNaoSejaHexadecimal() throws Exception {
        salvarComoAdmin("{\"corPrimaria\":\"red;background:url(x)\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.corPrimaria").value("Cor inválida. Use o formato #RRGGBB."));
    }

    @Test
    void rejeitaTemaDesconhecido() throws Exception {
        salvarComoAdmin("{\"tema\":\"hacker\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.tema").value("Tema inválido."));
    }

    @Test
    void rejeitaTaxaNegativaEFaqIncompleto() throws Exception {
        salvarComoAdmin("{\"taxaEntrega\":-1,\"faq\":[{\"pergunta\":\"\",\"resposta\":\"x\"}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.taxaEntrega").value("A taxa de entrega não pode ser negativa."))
                .andExpect(jsonPath("$.campos['faq[0].pergunta']").exists());
        assertThat(repository.count()).isZero();
    }

    @Test
    void aceitaCorVaziaParaUsarACorDoTema() throws Exception {
        salvarComoAdmin("{\"corPrimaria\":\"\"}").andExpect(status().isOk());
    }

    @Test
    void whatsappExigePaisDddENumeroSoComDigitos() throws Exception {
        salvarComoAdmin("{\"whatsapp\":\"5511999999999\"}").andExpect(status().isOk());   // celular (13)
        salvarComoAdmin("{\"whatsapp\":\"551133334444\"}").andExpect(status().isOk());    // fixo (12)
        salvarComoAdmin("{\"whatsapp\":\"\"}").andExpect(status().isOk());                // não configurado

        for (String invalido : new String[]{"(11) 91234-5678", "11912345678", "55119999999999", "+5511999999999"}) {
            salvarComoAdmin("{\"whatsapp\":\"" + invalido + "\"}")
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.campos.whatsapp").exists());
        }
    }

    private ResultActions salvarComoAdmin(String json) throws Exception {
        return mvc.perform(put(URL).header(HttpHeaders.AUTHORIZATION, admin)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
