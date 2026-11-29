package berry_backend.service;

import berry_backend.dto.OpcaoProduto;
import berry_backend.dto.PedidoRequest;
import berry_backend.dto.PedidoResponse;
import berry_backend.exception.ConflitoException;
import berry_backend.exception.DadosInvalidosException;
import berry_backend.exception.ProdutoIndisponivelException;
import berry_backend.exception.RecursoNaoEncontradoException;
import berry_backend.model.StatusPedido;
import berry_backend.model.ItemPedido;
import berry_backend.model.Pedido;
import berry_backend.model.Produto;
import berry_backend.repository.ItemPedidoRepository;
import berry_backend.repository.PedidoRepository;
import berry_backend.repository.ProdutoRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Registra pedidos do checkout. Nada que define valor vem do navegador:
 * preço, nome e opções válidas saem do banco; a taxa, das configurações da loja;
 * o total é calculado aqui. Pedido e itens são gravados na mesma transação.
 */
@Service
public class PedidoService {

    /** O pedido é registrado ANTES do WhatsApp; abrir o link não prova o envio. */
    public static final String STATUS_INICIAL = StatusPedido.PENDENTE.name();

    private final PedidoRepository pedidos;
    private final ItemPedidoRepository itens;
    private final ProdutoRepository produtos;
    private final ProdutoService produtoService;
    private final ConfiguracaoLojaService configuracaoService;

    public PedidoService(PedidoRepository pedidos, ItemPedidoRepository itens, ProdutoRepository produtos,
                         ProdutoService produtoService, ConfiguracaoLojaService configuracaoService) {
        this.pedidos = pedidos;
        this.itens = itens;
        this.produtos = produtos;
        this.produtoService = produtoService;
        this.configuracaoService = configuracaoService;
    }

    @Transactional
    public PedidoResponse criar(PedidoRequest dados) {
        Map<Long, Produto> porId = carregarProdutosDisponiveis(dados.itens());

        List<ItemPedido> novosItens = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        for (PedidoRequest.Item pedido : dados.itens()) {
            Produto produto = porId.get(pedido.idProduto());
            String opcoes = validarOpcoes(produto, pedido.opcoes());

            ItemPedido item = new ItemPedido();
            item.setIdProduto(produto.getIdProduto());
            item.setNomeProduto(produto.getNome());          // cópia para o histórico
            item.setOpcoes(opcoes);                           // cópia da escolha
            item.setQuantidade(pedido.quantidade());
            item.setValorUnitario(produto.getPreco());        // preço do BANCO
            novosItens.add(item);

            subtotal = subtotal.add(produto.getPreco().multiply(BigDecimal.valueOf(pedido.quantidade())));
        }

        BigDecimal taxa = Objects.requireNonNullElse(configuracaoService.obter().taxaEntrega(), BigDecimal.ZERO);

        // Mesma chave do checkout = mesmo carrinho: atualiza o pedido pendente em vez de duplicar.
        Pedido pedido = pedidoDaChave(dados.chaveCheckout());
        if (pedido.getIdPedido() == null) {
            pedido.setIdCliente(null);                        // compra sem login (conta do cliente: futuro)
            pedido.setDataPedido(LocalDateTime.now());
            pedido.setStatus(STATUS_INICIAL);
            pedido.setChaveCheckout(dados.chaveCheckout());
        } else {
            itens.deleteByIdPedido(pedido.getIdPedido());     // itens antigos dão lugar aos atuais
        }
        pedido.setNomeCliente(dados.nomeCliente().trim());
        pedido.setTelefoneCliente(dados.telefoneCliente().replaceAll("\\D", ""));
        pedido.setFormaPagamento(textoOuNulo(dados.formaPagamento()));
        pedido.setFormaEntrega(textoOuNulo(dados.formaEntrega()));
        pedido.setObservacao(textoOuNulo(dados.observacao()));
        pedido.setTaxaEntrega(dinheiro(taxa));
        pedido.setTotal(dinheiro(subtotal.add(taxa)));
        pedidos.save(pedido);

        novosItens.forEach(item -> item.setIdPedido(pedido.getIdPedido()));
        itens.saveAll(novosItens);

        return PedidoResponse.from(pedido, novosItens);
    }

    /**
     * Pedido novo, ou o pedido já registrado com esta chave. Só um pedido ainda
     * PENDENTE pode ser alterado pelo checkout; depois que a loja confirma,
     * entrega ou cancela, mudanças passam pela loja (HTTP 409).
     */
    private Pedido pedidoDaChave(String chaveCheckout) {
        if (chaveCheckout == null) return new Pedido();
        return pedidos.findByChaveCheckout(chaveCheckout)
                .map(existente -> {
                    if (!STATUS_INICIAL.equals(existente.getStatus())) {
                        throw new ConflitoException("O pedido nº " + existente.getIdPedido()
                                + " já está com a loja. Para alterar, fale com a loja pelo WhatsApp.");
                    }
                    return existente;
                })
                .orElseGet(Pedido::new);
    }

    /** Pedidos mais recentes primeiro (uso do painel administrativo). */
    @Transactional(readOnly = true)
    public List<PedidoResponse> listar() {
        List<Pedido> lista = pedidos.findAll(Sort.by(Sort.Direction.DESC, "idPedido"));
        Map<Long, List<ItemPedido>> itensPorPedido = itens
                .findByIdPedidoIn(lista.stream().map(Pedido::getIdPedido).toList()).stream()
                .collect(Collectors.groupingBy(ItemPedido::getIdPedido));
        return lista.stream()
                .map(p -> PedidoResponse.from(p, itensPorPedido.getOrDefault(p.getIdPedido(), List.of())))
                .toList();
    }

    /**
     * Muda o status seguindo o ciclo de vida (ver {@link StatusPedido}).
     * Transição inválida (ex.: ENTREGUE -> PENDENTE) vira HTTP 400.
     */
    @Transactional
    public PedidoResponse atualizarStatus(Long id, StatusPedido novo) {
        Pedido pedido = pedidos.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado."));
        StatusPedido atual = StatusPedido.valueOf(pedido.getStatus());

        if (atual != novo) {
            if (!atual.podeIrPara(novo)) {
                throw new DadosInvalidosException("Não é possível mudar o pedido de " + atual + " para " + novo + ".");
            }
            pedido.setStatus(novo.name());
            pedidos.save(pedido);
        }
        return PedidoResponse.from(pedido, itens.findByIdPedido(id));
    }

    /** Todos os produtos do pedido precisam existir e estar ativos. */
    private Map<Long, Produto> carregarProdutosDisponiveis(List<PedidoRequest.Item> itensPedido) {
        List<Long> ids = itensPedido.stream().map(PedidoRequest.Item::idProduto).distinct().toList();
        Map<Long, Produto> porId = produtos.findAllById(ids).stream()
                .collect(Collectors.toMap(Produto::getIdProduto, Function.identity()));

        List<String> indisponiveis = ids.stream()
                .filter(id -> !porId.containsKey(id) || !Boolean.TRUE.equals(porId.get(id).getDisponibilidade()))
                .map(id -> porId.containsKey(id) ? porId.get(id).getNome() : "produto #" + id)
                .toList();
        if (!indisponiveis.isEmpty()) throw new ProdutoIndisponivelException(indisponiveis);
        return porId;
    }

    /**
     * Exige exatamente um valor válido para cada variação do produto (como no
     * catálogo) e devolve a descrição na ordem do produto: "Sabor: Nozes, Tam: G".
     */
    private String validarOpcoes(Produto produto, Map<String, String> escolhidas) {
        Map<String, String> escolhas = escolhidas == null ? Map.of() : escolhidas;
        List<OpcaoProduto> disponiveis = produtoService.opcoesDe(produto);

        boolean grupoDesconhecido = escolhas.keySet().stream()
                .anyMatch(nome -> disponiveis.stream().noneMatch(o -> o.nome().equals(nome)));
        if (grupoDesconhecido || escolhas.size() != disponiveis.size()) {
            throw new DadosInvalidosException("As opções de \"" + produto.getNome()
                    + "\" mudaram. Escolha novamente no cardápio.");
        }

        List<String> partes = new ArrayList<>();
        for (OpcaoProduto opcao : disponiveis) {
            String valor = escolhas.get(opcao.nome());
            if (!opcao.valores().contains(valor)) {
                throw new DadosInvalidosException("\"" + valor + "\" não é uma opção de " + opcao.nome()
                        + " para \"" + produto.getNome() + "\". Escolha novamente no cardápio.");
            }
            partes.add(opcao.nome() + ": " + valor);
        }
        return partes.isEmpty() ? null : String.join(", ", partes);
    }

    private static BigDecimal dinheiro(BigDecimal valor) {
        return valor.setScale(2, RoundingMode.HALF_UP);
    }

    private static String textoOuNulo(String valor) {
        return (valor == null || valor.isBlank()) ? null : valor.trim();
    }
}
