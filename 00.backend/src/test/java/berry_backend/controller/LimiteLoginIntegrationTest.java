package berry_backend.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Força bruta no login: no máximo N tentativas por IP na janela (aqui: 3). */
@SpringBootTest(properties = "app.login.limite-por-ip=3")
@AutoConfigureMockMvc
class LimiteLoginIntegrationTest {

    private static final String SENHA_ERRADA = "{\"email\":\"admin@teste.local\",\"senha\":\"senha-errada\"}";
    private static final String SENHA_CERTA = "{\"email\":\"admin@teste.local\",\"senha\":\"senha-de-teste-123\"}";

    @Autowired private MockMvc mvc;

    @Test
    void quartaTentativaDoMesmoIpRecebe429MesmoComASenhaCerta() throws Exception {
        for (int i = 0; i < 3; i++) {
            login(SENHA_ERRADA, "203.0.113.20").andExpect(status().isUnauthorized());
        }

        // Bloqueado: nem a senha certa passa até a janela acabar (o atacante não sabe se acertou).
        login(SENHA_CERTA, "203.0.113.20")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER))
                .andExpect(jsonPath("$.mensagem").value(
                        "Muitas tentativas de entrar. Aguarde alguns minutos e tente novamente."));

        // Outro IP continua entrando normalmente.
        login(SENHA_CERTA, "198.51.100.20").andExpect(status().isOk());
    }

    private org.springframework.test.web.servlet.ResultActions login(String corpo, String ip) throws Exception {
        return mvc.perform(post("/api/auth/login").with(ip(ip))
                .contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private static RequestPostProcessor ip(String endereco) {
        return requisicao -> {
            requisicao.setRemoteAddr(endereco);
            return requisicao;
        };
    }
}
