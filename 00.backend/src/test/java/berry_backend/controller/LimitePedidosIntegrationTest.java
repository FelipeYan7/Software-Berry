package berry_backend.controller;

import berry_backend.repository.ItemPedidoRepository;
import berry_backend.repository.PedidoRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Limite real do endpoint público de pedidos (aqui: 3 por IP na janela). */
@SpringBootTest(properties = "app.pedidos.limite-por-ip=3")
@AutoConfigureMockMvc
class LimitePedidosIntegrationTest {

    @Autowired private MockMvc mvc;
    @Autowired private PedidoRepository pedidos;
    @Autowired private ItemPedidoRepository itens;

    @Test
    void quartoPedidoDoMesmoIpRecebe429SemGravar() throws Exception {
        itens.deleteAll();
        pedidos.deleteAll();
        String pedido = "{\"nomeCliente\":\"Ana\",\"telefoneCliente\":\"11988887777\",\"itens\":[]}";

        // As 3 primeiras passam pelo limite (e são recusadas pela validação: itens vazio).
        for (int i = 0; i < 3; i++) {
            mvc.perform(post("/api/pedidos").with(ip("203.0.113.7"))
                            .contentType(MediaType.APPLICATION_JSON).content(pedido))
                    .andExpect(status().isBadRequest());
        }

        mvc.perform(post("/api/pedidos").with(ip("203.0.113.7"))
                        .contentType(MediaType.APPLICATION_JSON).content(pedido))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER))
                .andExpect(jsonPath("$.mensagem").value(
                        "Muitos pedidos em pouco tempo. Aguarde alguns minutos e tente novamente."));

        // Outro IP não é afetado; o catálogo (GET) também não.
        mvc.perform(post("/api/pedidos").with(ip("198.51.100.9"))
                        .contentType(MediaType.APPLICATION_JSON).content(pedido))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/produtos").with(ip("203.0.113.7"))).andExpect(status().isOk());

        assertThat(pedidos.count()).isZero();
    }

    private static org.springframework.test.web.servlet.request.RequestPostProcessor ip(String endereco) {
        return requisicao -> {
            requisicao.setRemoteAddr(endereco);
            return requisicao;
        };
    }
}
