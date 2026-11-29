package berry_backend.mysql;

import berry_backend.dto.ConfiguracaoLojaDto;
import berry_backend.dto.ConfiguracaoLojaDto.Banner;
import berry_backend.dto.ConfiguracaoLojaDto.Identidade;
import berry_backend.dto.ConfiguracaoLojaDto.ImagemRef;
import berry_backend.service.ConfiguracaoLojaService;
import berry_backend.dto.PedidoRequest;
import berry_backend.dto.PedidoResponse;
import berry_backend.model.Imagem;
import berry_backend.model.ItemPedido;
import berry_backend.repository.ImagemRepository;
import berry_backend.service.PedidoService;
import berry_backend.model.Pedido;
import berry_backend.model.Produto;
import berry_backend.model.StatusPedido;
import berry_backend.repository.ItemPedidoRepository;
import berry_backend.repository.PedidoRepository;
import berry_backend.repository.ProdutoRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Integração REAL com o MySQL local (sistema_vendas_dev).
 * Só executa se DB_URL apontar para um MySQL (carregue .env.local.ps1 antes).
 * Cada teste roda em transação desfeita no final: nada fica gravado no banco.
 *
 * Uso: . .\.env.local.ps1 ; .\mvnw.cmd test -Dtest=PersistenciaMySqlTest
 */
@SpringBootTest
@ActiveProfiles("mysql")
@Transactional
@EnabledIfEnvironmentVariable(named = "DB_URL", matches = "jdbc:mysql:.*")
class PersistenciaMySqlTest {

    @Autowired private ProdutoRepository produtos;
    @Autowired private PedidoRepository pedidos;
    @Autowired private ItemPedidoRepository itens;
    @Autowired private EntityManager em;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private PedidoService pedidoService;
    @Autowired private ImagemRepository imagens;
    @Autowired private ConfiguracaoLojaService configuracoes;

    @Test
    void conectadoAoMysqlLocal() {
        assertThat(jdbc.queryForObject("SELECT VERSION()", String.class)).startsWith("8.");
        assertThat(jdbc.queryForObject("SELECT DATABASE()", String.class)).isEqualTo("sistema_vendas_dev");
    }

    @Test
    void pedidoSemLoginComItensPersiste() {
        Produto produto = produtos.save(produto("Brigadeiro IT", "4.50"));
        Pedido pedido = pedidos.save(pedidoSemLogin("18.90"));
        itens.save(item(pedido.getIdPedido(), produto.getIdProduto(), "Brigadeiro IT", "Sabor: Nozes", 3, "4.50"));
        em.flush();
        em.clear();

        Pedido lido = pedidos.findById(pedido.getIdPedido()).orElseThrow();
        assertThat(lido.getIdCliente()).isNull();
        assertThat(lido.getNomeCliente()).isEqualTo("Cliente Teste");
        assertThat(lido.getTotal()).isEqualByComparingTo("18.90");
        assertThat(itens.findByIdPedido(pedido.getIdPedido()))
                .singleElement()
                .satisfies(i -> {
                    assertThat(i.getOpcoes()).isEqualTo("Sabor: Nozes");
                    assertThat(i.getValorUnitario()).isEqualByComparingTo("4.50");
                });
    }

    @Test
    void excluirProdutoMantemOHistoricoDoItem() {
        Produto produto = produtos.save(produto("Beijinho IT", "4.00"));
        Pedido pedido = pedidos.save(pedidoSemLogin("8.00"));
        ItemPedido item = itens.save(item(pedido.getIdPedido(), produto.getIdProduto(), "Beijinho IT", null, 2, "4.00"));
        em.flush();

        produtos.deleteById(produto.getIdProduto());
        em.flush();
        em.clear();

        ItemPedido lido = itens.findById(item.getIdItem()).orElseThrow();
        assertThat(lido.getIdProduto()).isNull();                 // FK ON DELETE SET NULL
        assertThat(lido.getNomeProduto()).isEqualTo("Beijinho IT"); // cópia preservada
    }

    @Test
    void excluirPedidoRemoveSeusItens() {
        Pedido pedido = pedidos.save(pedidoSemLogin("5.00"));
        itens.save(item(pedido.getIdPedido(), null, "Avulso IT", null, 1, "5.00"));
        em.flush();

        jdbc.update("DELETE FROM pedido WHERE id_pedido = ?", pedido.getIdPedido());

        Integer restantes = jdbc.queryForObject(
                "SELECT COUNT(*) FROM item_pedido WHERE id_pedido = ?", Integer.class, pedido.getIdPedido());
        assertThat(restantes).isZero();                            // FK ON DELETE CASCADE
    }

    @Test
    void checkoutGravaPedidoPendenteComOpcoesEPrecoDoBanco() {
        Produto produto = produto("Trufa IT", "7.00");
        produto.setOpcoes("[{\"nome\":\"Sabor\",\"valores\":[\"Maracujá\",\"Limão\"]}]");
        produto = produtos.save(produto);

        PedidoResponse resposta = pedidoService.criar(new PedidoRequest(
                "Cliente MySQL", "(11) 98888-7777", "Pix", "Retirada", null, null,
                List.of(new PedidoRequest.Item(produto.getIdProduto(), 2, Map.of("Sabor", "Maracujá")))));
        em.flush();

        Map<String, Object> linha = jdbc.queryForMap(
                "SELECT p.status, p.id_cliente, p.total - p.taxa_entrega AS subtotal, i.opcoes, i.valor_unitario "
                        + "FROM pedido p JOIN item_pedido i ON i.id_pedido = p.id_pedido WHERE p.id_pedido = ?",
                resposta.id());
        assertThat(linha.get("status")).isEqualTo("PENDENTE");
        assertThat(linha.get("id_cliente")).isNull();
        assertThat((BigDecimal) linha.get("subtotal")).isEqualByComparingTo("14.00");
        assertThat(linha.get("opcoes")).isEqualTo("Sabor: Maracujá");   // acento preservado (utf8mb4)
        assertThat((BigDecimal) linha.get("valor_unitario")).isEqualByComparingTo("7.00");
    }

    @Test
    void mudancaDeStatusEhGravadaNoMysql() {
        Pedido pedido = pedidos.save(pedidoSemLogin("6.00"));
        pedido.setStatus("PENDENTE");
        em.flush();

        pedidoService.atualizarStatus(pedido.getIdPedido(), StatusPedido.CONFIRMADO);
        em.flush();

        assertThat(jdbc.queryForObject("SELECT status FROM pedido WHERE id_pedido = ?",
                String.class, pedido.getIdPedido())).isEqualTo("CONFIRMADO");
    }

    @Test
    void chaveDoCheckoutEhUnicaNoMysql() {
        String chave = "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f";
        Pedido primeiro = pedidoSemLogin("5.00");
        primeiro.setChaveCheckout(chave);
        pedidos.saveAndFlush(primeiro);

        Pedido duplicado = pedidoSemLogin("5.00");
        duplicado.setChaveCheckout(chave);
        assertThatThrownBy(() -> pedidos.saveAndFlush(duplicado))
                .isInstanceOf(DataIntegrityViolationException.class);   // uk_pedido_chave_checkout
    }

    @Test
    void produtoGravaCategoriaUnidadeEAlergenicos() {
        Produto produto = produto("Bolo IT", "18.90");
        produto.setCategoria("Bolos");
        produto.setUnidade("fatia");
        produto.setAlergenicos("Contém glúten.");
        produto = produtos.saveAndFlush(produto);

        Map<String, Object> linha = jdbc.queryForMap(
                "SELECT categoria, unidade, alergenicos FROM produto WHERE id_produto = ?", produto.getIdProduto());
        assertThat(linha).containsEntry("categoria", "Bolos").containsEntry("unidade", "fatia")
                .containsEntry("alergenicos", "Contém glúten.");
    }

    @Test
    void imagemGravaApenasCaminhoEMetadadosNoMysql() {
        Imagem imagem = new Imagem();
        imagem.setCaminho("0f0e0d0c-0b0a-4908-8706-050403020100.png");
        imagem.setTipoMime("image/png");
        imagem.setTamanhoBytes(1234L);
        imagem.setLargura(800);
        imagem.setAltura(600);
        imagem.setNomeOriginal("vitrine.png");
        imagem.setCriadoEm(LocalDateTime.now());
        imagem = imagens.saveAndFlush(imagem);

        Map<String, Object> linha = jdbc.queryForMap(
                "SELECT caminho, tipo_mime, tamanho_bytes, largura FROM imagem WHERE id_imagem = ?", imagem.getIdImagem());
        assertThat(linha).containsEntry("caminho", "0f0e0d0c-0b0a-4908-8706-050403020100.png")
                .containsEntry("tipo_mime", "image/png");
        assertThat(((Number) linha.get("tamanho_bytes")).longValue()).isEqualTo(1234L);
    }

    @Test
    void fotosDoProdutoRespeitamAsChavesEstrangeirasDoMysql() {
        Produto produto = produtos.saveAndFlush(produto("Foto IT", "9.90"));
        Imagem imagem = new Imagem();
        imagem.setCaminho("1a2b3c4d-0000-4000-8000-000000000001.png");
        imagem.setTipoMime("image/png");
        imagem.setTamanhoBytes(10L);
        imagem.setCriadoEm(LocalDateTime.now());
        imagem = imagens.saveAndFlush(imagem);
        jdbc.update("INSERT INTO produto_imagem (id_produto, id_imagem, ordem) VALUES (?, ?, 0)",
                produto.getIdProduto(), imagem.getIdImagem());

        // Imagem em uso: o próprio banco recusa a exclusão (ON DELETE RESTRICT).
        Long idImagem = imagem.getIdImagem();
        assertThatThrownBy(() -> jdbc.update("DELETE FROM imagem WHERE id_imagem = ?", idImagem))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Produto excluído: a ligação some (ON DELETE CASCADE), a imagem continua.
        jdbc.update("DELETE FROM produto WHERE id_produto = ?", produto.getIdProduto());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM produto_imagem WHERE id_imagem = ?",
                Integer.class, idImagem)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM imagem WHERE id_imagem = ?",
                Integer.class, idImagem)).isEqualTo(1);
    }

    @Test
    void aparenciaDaLojaGravaSoIdsDeImagemEResolveAUrlNaLeitura() {
        Imagem imagem = new Imagem();
        imagem.setCaminho("2b3c4d5e-0000-4000-8000-000000000002.webp");
        imagem.setTipoMime("image/webp");
        imagem.setTamanhoBytes(10L);
        imagem.setCriadoEm(LocalDateTime.now());
        Long idImagem = imagens.saveAndFlush(imagem).getIdImagem();

        ConfiguracaoLojaDto dados = ConfiguracaoLojaDto.vazia().comIdentidadeEBanners(
                new Identidade(null, null, "#123456", null, "moderna", "suave", "borda"),
                List.of(new Banner(new ImagemRef(idImagem, "https://ignorado.example"), null,
                        "Banner IT", null, null, "#cardapio", true)));
        configuracoes.salvar(dados);

        String gravado = jdbc.queryForObject("SELECT dados FROM configuracao_loja WHERE id = 1", String.class);
        assertThat(gravado).contains("\"id\":" + idImagem).contains("Banner IT").doesNotContain("ignorado");

        ConfiguracaoLojaDto lido = configuracoes.obter();
        assertThat(lido.banners().get(0).imagem().url()).isEqualTo("/uploads/" + imagem.getCaminho());
        assertThat(lido.identidade().fonte()).isEqualTo("moderna");
        assertThat(configuracoes.usaImagem(idImagem)).isTrue();
    }

    private static Produto produto(String nome, String preco) {
        Produto p = new Produto();
        p.setNome(nome);
        p.setPreco(new BigDecimal(preco));
        p.setDisponibilidade(true);
        return p;
    }

    private static Pedido pedidoSemLogin(String total) {
        Pedido p = new Pedido();
        p.setDataPedido(LocalDateTime.now());
        p.setStatus("RECEBIDO");
        p.setNomeCliente("Cliente Teste");
        p.setTelefoneCliente("11999999999");
        p.setFormaPagamento("Pix");
        p.setFormaEntrega("Retirada");
        p.setTaxaEntrega(BigDecimal.ZERO);
        p.setTotal(new BigDecimal(total));
        return p;
    }

    private static ItemPedido item(Long idPedido, Long idProduto, String nome, String opcoes, int qtd, String valor) {
        ItemPedido i = new ItemPedido();
        i.setIdPedido(idPedido);
        i.setIdProduto(idProduto);
        i.setNomeProduto(nome);
        i.setOpcoes(opcoes);
        i.setQuantidade(qtd);
        i.setValorUnitario(new BigDecimal(valor));
        return i;
    }
}
