package berry_backend.controller;

import berry_backend.AutenticacaoTestUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Método ou formato errado é erro de quem chamou (405/415), não erro interno (500). */
@SpringBootTest
@AutoConfigureMockMvc
class ErrosDeProtocoloIntegrationTest {

    @Autowired private MockMvc mvc;
    private String admin;

    @BeforeEach
    void entrar() throws Exception {
        admin = AutenticacaoTestUtil.cabecalhoAdmin(mvc);
    }

    @Test
    void metodoNaoSuportadoResponde405() throws Exception {
        mvc.perform(put("/api/pedidos").header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.mensagem").value("Operação não suportada neste endereço."));
        mvc.perform(delete("/api/produtos").header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isMethodNotAllowed());
    }

    @Test
    void formatoNaoSuportadoResponde415() throws Exception {
        mvc.perform(post("/api/pedidos").contentType(MediaType.TEXT_PLAIN).content("abc"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.mensagem").value("Formato de envio não suportado."));
        mvc.perform(post("/api/produtos").header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_XML).content("<a/>"))
                .andExpect(status().isUnsupportedMediaType());
    }
}
