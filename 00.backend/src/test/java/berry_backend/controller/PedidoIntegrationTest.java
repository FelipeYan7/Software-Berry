package berry_backend.controller;

import berry_backend.AutenticacaoTestUtil;
import berry_backend.model.ItemPedido;
import berry_backend.model.Pedido;
import berry_backend.repository.ConfiguracaoLojaRepository;
import berry_backend.repository.ItemPedidoRepository;
import berry_backend.repository.PedidoRepository;
import berry_backend.repository.ProdutoRepository;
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
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Pedido sem login: validação, recálculo no servidor, opções e gravação (H2 de testes). */
@SpringBootTest
@AutoConfigureMockMvc
class PedidoIntegrationTest {

    @Autowired private MockMvc mvc;
    @Autowired private ProdutoRepository produtos;
    @Autowired private PedidoRepository pedidos;
    @Autowired private ItemPedidoRepository itens;
    @Autowired private ConfiguracaoLojaRepository configuracoes;
    @Autowired private JwtEncoder jwtEncoder;

    private String admin;
    private long brigadeiro;   // R$ 4,50 com Sabor (Tradicional, Nozes)
    private long bombom;       // R$ 6,00 sem variações

    @BeforeEach
    void preparar() throws Exception {
        itens.deleteAll();
        pedidos.deleteAll();
        produtos.deleteAll();
        configuracoes.deleteAll();
        admin = AutenticacaoTestUtil.cabecalhoAdmin(mvc);

        brigadeiro = criarProduto("""
                {"nome":"Brigadeiro","preco":4.50,"ativo":true,
                 "opcoes":[{"nome":"Sabor","valores":["Tradicional","Nozes"]}]}""");
        bombom = criarProduto("{\"nome\":\"Bombom\",\"preco\":6.00,\"ativo\":true}");
        mvc.perform(put("/api/configuracoes").header(HttpHeaders.AUTHORIZATION, admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"taxaEntrega\":10.00}"));
    }

    @Test
    void registraPedidoSemLoginComValoresCalculadosNoServidor() throws Exception {
        // O navegador tenta impor preço, total e status: tudo deve ser ignorado.
        enviar("""
                {"nomeCliente":"Ana","telefoneCliente":"(11) 98888-7777","formaPagamento":"Pix",
                 "formaEntrega":"Retirada","observacao":"Sem granulado","total":0.01,"status":"ENVIADO",
                 "itens":[{"idProduto":%d,"quantidade":6,"opcoes":{"Sabor":"Nozes"},"valorUnitario":0.01},
                          {"idProduto":%d,"quantidade":1}]}""".formatted(brigadeiro, bombom))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.status").value("PENDENTE"))
                .andExpect(jsonPath("$.itens[0].nomeProduto").value("Brigadeiro"))
                .andExpect(jsonPath("$.itens[0].opcoes").value("Sabor: Nozes"))
                .andExpect(jsonPath("$.itens[0].valorUnitario").value(4.50))
                .andExpect(jsonPath("$.subtotal").value(33.00))      // 6 x 4,50 + 6,00
                .andExpect(jsonPath("$.taxaEntrega").value(10.00))
                .andExpect(jsonPath("$.total").value(43.00));

        Pedido gravado = pedidos.findAll().get(0);
        assertThat(gravado.getIdCliente()).isNull();
        assertThat(gravado.getTelefoneCliente()).isEqualTo("11988887777");
        assertThat(gravado.getStatus()).isEqualTo("PENDENTE");
        assertThat(gravado.getTotal()).isEqualByComparingTo("43.00");
        assertThat(itens.findByIdPedido(gravado.getIdPedido()))
                .extracting(ItemPedido::getNomeProduto, ItemPedido::getOpcoes, ItemPedido::getQuantidade)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("Brigadeiro", "Sabor: Nozes", 6),
                        org.assertj.core.groups.Tuple.tuple("Bombom", null, 1));
    }

    @Test
    void historicoNaoMudaQuandoOProdutoEEditado() throws Exception {
        enviar(pedidoSimples(brigadeiro, "{\"Sabor\":\"Tradicional\"}")).andExpect(status().isCreated());

        mvc.perform(put("/api/produtos/" + brigadeiro).header(HttpHeaders.AUTHORIZATION, admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Brigadeiro Novo\",\"preco\":9.99,\"ativo\":true}"));

        ItemPedido item = itens.findAll().get(0);
        assertThat(item.getNomeProduto()).isEqualTo("Brigadeiro");
        assertThat(item.getValorUnitario()).isEqualByComparingTo("4.50");
        assertThat(item.getOpcoes()).isEqualTo("Sabor: Tradicional");
    }

    @Test
    void recusaOpcaoQueNaoPertenceAoProduto() throws Exception {
        enviar(pedidoSimples(brigadeiro, "{\"Sabor\":\"Morango\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value(org.hamcrest.Matchers.containsString("Morango")));
        enviar(pedidoSimples(brigadeiro, "{\"Tamanho\":\"G\"}")).andExpect(status().isBadRequest());
        enviar(pedidoSimples(brigadeiro, null)).andExpect(status().isBadRequest());           // faltou escolher
        enviar(pedidoSimples(bombom, "{\"Sabor\":\"Nozes\"}")).andExpect(status().isBadRequest()); // produto sem variações
        assertThat(pedidos.count()).isZero();
    }

    @Test
    void recusaProdutoInativoOuInexistenteSemGravarNada() throws Exception {
        mvc.perform(put("/api/produtos/" + bombom).header(HttpHeaders.AUTHORIZATION, admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"Bombom\",\"preco\":6,\"ativo\":false}"));

        enviar(pedidoSimples(bombom, null))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensagem").value(org.hamcrest.Matchers.containsString("Bombom")));
        enviar(pedidoSimples(999_999L, null)).andExpect(status().isConflict());
        assertThat(pedidos.count()).isZero();
        assertThat(itens.count()).isZero();
    }

    @Test
    void recusaDadosDoCompradorEQuantidadesInvalidos() throws Exception {
        enviar("{\"nomeCliente\":\"\",\"telefoneCliente\":\"123\",\"itens\":[]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.nomeCliente").exists())
                .andExpect(jsonPath("$.campos.telefoneCliente").value("Informe um telefone com DDD."))
                .andExpect(jsonPath("$.campos.itens").exists());
        enviar(pedidoComQuantidade(0)).andExpect(status().isBadRequest());
        enviar(pedidoComQuantidade(100)).andExpect(status().isBadRequest());
        assertThat(pedidos.count()).isZero();
    }

    @Test
    void listagemDePedidosEhExclusivaDoAdmin() throws Exception {
        enviar(pedidoSimples(bombom, null)).andExpect(status().isCreated());

        mvc.perform(get("/api/pedidos")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/pedidos").header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].itens", hasSize(1)));
    }

    @Test
    void opcoesDoProdutoSaoGravadasEDevolvidas() throws Exception {
        mvc.perform(get("/api/produtos/" + brigadeiro))
                .andExpect(jsonPath("$.opcoes[0].nome").value("Sabor"))
                .andExpect(jsonPath("$.opcoes[0].valores[1]").value("Nozes"));
        mvc.perform(get("/api/produtos/" + bombom)).andExpect(jsonPath("$.opcoes", hasSize(0)));

        // Variação repetida é ambígua e é recusada.
        mvc.perform(post("/api/produtos").header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nome":"X","preco":1,"ativo":true,
                                 "opcoes":[{"nome":"Sabor","valores":["A"]},{"nome":"sabor","valores":["B"]}]}"""))
                .andExpect(status().isBadRequest());
    }

    // --------------------------------------- chave do checkout (sem duplicados)

    private static final String CHAVE = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";

    @Test
    void mesmaChaveAtualizaOMesmoPedidoEmVezDeDuplicar() throws Exception {
        String primeiro = enviar("""
                {"chaveCheckout":"%s","nomeCliente":"Ana","telefoneCliente":"11988887777","observacao":"Sem granulado",
                 "itens":[{"idProduto":%d,"quantidade":2},{"idProduto":%d,"quantidade":1,"opcoes":{"Sabor":"Nozes"}}]}"""
                .formatted(CHAVE, bombom, brigadeiro))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.total").value(26.50))            // 2 x 6,00 + 4,50 + taxa 10,00
                .andReturn().getResponse().getContentAsString();
        String id = primeiro.replaceAll("^\\{\"id\":(\\d+).*", "$1");

        // Cliente volta, muda o carrinho e a observação, e envia de novo com a MESMA chave.
        enviar("""
                {"chaveCheckout":"%s","nomeCliente":"Ana Souza","telefoneCliente":"11988887777","observacao":"Entregar às 18h",
                 "itens":[{"idProduto":%d,"quantidade":1}]}""".formatted(CHAVE, bombom))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(Long.parseLong(id)))
                .andExpect(jsonPath("$.itens", hasSize(1)))
                .andExpect(jsonPath("$.total").value(16.00));

        assertThat(pedidos.count()).isEqualTo(1);
        Pedido gravado = pedidos.findAll().get(0);
        assertThat(gravado.getNomeCliente()).isEqualTo("Ana Souza");
        assertThat(gravado.getObservacao()).isEqualTo("Entregar às 18h");
        assertThat(gravado.getChaveCheckout()).isEqualTo(CHAVE);
        assertThat(itens.findByIdPedido(gravado.getIdPedido())).hasSize(1);
        assertThat(itens.count()).isEqualTo(1);                        // itens antigos removidos
    }

    @Test
    void chaveDePedidoJaConfirmadoNaoAlteraOPedido() throws Exception {
        String corpo = """
                {"chaveCheckout":"%s","nomeCliente":"Ana","telefoneCliente":"11988887777",
                 "itens":[{"idProduto":%d,"quantidade":1}]}""".formatted(CHAVE, bombom);
        long id = Long.parseLong(enviar(corpo).andReturn().getResponse().getContentAsString()
                .replaceAll("^\\{\"id\":(\\d+).*", "$1"));
        mudarStatus(id, "CONFIRMADO", admin).andExpect(status().isOk());

        enviar(corpo.replace("\"quantidade\":1", "\"quantidade\":5"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensagem").value(org.hamcrest.Matchers.containsString("já está com a loja")));
        assertThat(itens.findByIdPedido(id)).singleElement()
                .extracting(ItemPedido::getQuantidade).isEqualTo(1);
    }

    @Test
    void chaveEmFormatoInvalidoEhRecusadaESemChaveContinuaFuncionando() throws Exception {
        enviar("""
                {"chaveCheckout":"abc' OR 1=1","nomeCliente":"Ana","telefoneCliente":"11988887777",
                 "itens":[{"idProduto":%d,"quantidade":1}]}""".formatted(bombom))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.chaveCheckout").value("Chave do checkout inválida."));

        enviar(pedidoSimples(bombom, null)).andExpect(status().isCreated());
        enviar(pedidoSimples(bombom, null)).andExpect(status().isCreated());
        assertThat(pedidos.count()).isEqualTo(2);                      // sem chave: compatível com antes
    }

    // ------------------------------------------------- gestão de status (admin)

    @Test
    void adminConduzOPedidoPeloCicloDeVida() throws Exception {
        long id = criarPedidoBombom();

        mudarStatus(id, "CONFIRMADO", admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMADO"))
                .andExpect(jsonPath("$.itens", hasSize(1)));
        mudarStatus(id, "ENTREGUE", admin).andExpect(status().isOk());

        assertThat(pedidos.findById(id).orElseThrow().getStatus()).isEqualTo("ENTREGUE");
    }

    @Test
    void recusaTransicoesInvalidas() throws Exception {
        long entregue = criarPedidoBombom();
        mudarStatus(entregue, "CONFIRMADO", admin);
        mudarStatus(entregue, "ENTREGUE", admin);
        mudarStatus(entregue, "PENDENTE", admin)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Não é possível mudar o pedido de ENTREGUE para PENDENTE."));
        mudarStatus(entregue, "CANCELADO", admin).andExpect(status().isBadRequest());

        long pendente = criarPedidoBombom();
        mudarStatus(pendente, "ENTREGUE", admin).andExpect(status().isBadRequest());   // pula a confirmação
        mudarStatus(pendente, "CANCELADO", admin).andExpect(status().isOk());
        mudarStatus(pendente, "CONFIRMADO", admin).andExpect(status().isBadRequest()); // cancelado é final

        mudarStatus(pendente, "ENVIADO", admin).andExpect(status().isBadRequest());    // fora do enum
        mudarStatus(999_999L, "CONFIRMADO", admin).andExpect(status().isNotFound());
    }

    @Test
    void mudarStatusExigePerfilAdmin() throws Exception {
        long id = criarPedidoBombom();
        mudarStatus(id, "CONFIRMADO", null).andExpect(status().isUnauthorized());
        mudarStatus(id, "CONFIRMADO", AutenticacaoTestUtil.cabecalhoCliente(jwtEncoder))
                .andExpect(status().isForbidden());
        assertThat(pedidos.findById(id).orElseThrow().getStatus()).isEqualTo("PENDENTE");
    }

    // ------------------------------------------------------------------ apoio

    private long criarPedidoBombom() throws Exception {
        String corpo = enviar(pedidoSimples(bombom, null)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return Long.parseLong(corpo.replaceAll("^\\{\"id\":(\\d+).*", "$1"));
    }

    private ResultActions mudarStatus(long id, String status, String autorizacao) throws Exception {
        var requisicao = patch("/api/pedidos/" + id + "/status")
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"" + status + "\"}");
        if (autorizacao != null) requisicao.header(HttpHeaders.AUTHORIZATION, autorizacao);
        return mvc.perform(requisicao);
    }

    private long criarProduto(String json) throws Exception {
        String corpo = mvc.perform(post("/api/produtos").header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return Long.parseLong(corpo.replaceAll(".*\"id\":(\\d+).*", "$1"));
    }

    private ResultActions enviar(String json) throws Exception {
        return mvc.perform(post("/api/pedidos").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static String pedidoSimples(long idProduto, String opcoesJson) {
        String opcoes = opcoesJson == null ? "" : ",\"opcoes\":" + opcoesJson;
        return """
                {"nomeCliente":"Ana","telefoneCliente":"11988887777",
                 "itens":[{"idProduto":%d,"quantidade":1%s}]}""".formatted(idProduto, opcoes);
    }

    private String pedidoComQuantidade(int quantidade) {
        return """
                {"nomeCliente":"Ana","telefoneCliente":"11988887777",
                 "itens":[{"idProduto":%d,"quantidade":%d}]}""".formatted(bombom, quantidade);
    }
}
