package berry_backend.model;

import java.util.Set;

/**
 * Ciclo de vida do pedido. Gravado como texto na coluna pedido.status (sem migração).
 *
 *   PENDENTE ──► CONFIRMADO ──► ENTREGUE
 *      │              │
 *      └──► CANCELADO ◄┘
 *
 * ENTREGUE e CANCELADO são finais.
 */
public enum StatusPedido {
    PENDENTE, CONFIRMADO, ENTREGUE, CANCELADO;

    public boolean podeIrPara(StatusPedido novo) {
        return switch (this) {
            case PENDENTE -> Set.of(CONFIRMADO, CANCELADO).contains(novo);
            case CONFIRMADO -> Set.of(ENTREGUE, CANCELADO).contains(novo);
            case ENTREGUE, CANCELADO -> false;
        };
    }
}
