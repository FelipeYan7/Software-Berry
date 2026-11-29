package berry_backend.dto;

import berry_backend.model.ItemPedido;
import berry_backend.model.Pedido;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Pedido gravado, com os valores calculados pelo servidor. */
public record PedidoResponse(
        Long id,
        LocalDateTime dataPedido,
        String status,
        String nomeCliente,
        String telefoneCliente,
        String formaPagamento,
        String formaEntrega,
        String observacao,
        List<Item> itens,
        BigDecimal subtotal,
        BigDecimal taxaEntrega,
        BigDecimal total
) {

    public record Item(Long idProduto, String nomeProduto, String opcoes, Integer quantidade, BigDecimal valorUnitario) {

        static Item from(ItemPedido item) {
            return new Item(item.getIdProduto(), item.getNomeProduto(), item.getOpcoes(),
                    item.getQuantidade(), item.getValorUnitario());
        }
    }

    public static PedidoResponse from(Pedido pedido, List<ItemPedido> itens) {
        return new PedidoResponse(
                pedido.getIdPedido(),
                pedido.getDataPedido(),
                pedido.getStatus(),
                pedido.getNomeCliente(),
                pedido.getTelefoneCliente(),
                pedido.getFormaPagamento(),
                pedido.getFormaEntrega(),
                pedido.getObservacao(),
                itens.stream().map(Item::from).toList(),
                pedido.getTotal().subtract(pedido.getTaxaEntrega()),
                pedido.getTaxaEntrega(),
                pedido.getTotal()
        );
    }
}
