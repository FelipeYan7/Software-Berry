package berry_backend.dto;

import berry_backend.model.StatusPedido;
import jakarta.validation.constraints.NotNull;

/** Corpo do PATCH /api/pedidos/{id}/status. Valor fora do enum vira 400. */
public record AtualizarStatusRequest(
        @NotNull(message = "Informe o novo status.") StatusPedido status
) {
}
