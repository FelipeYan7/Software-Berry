package berry_backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

/**
 * Pedido enviado pelo checkout (compra sem login).
 * NÃO contém preços nem totais: tudo isso é calculado no servidor a partir
 * do banco. Campos extras enviados pelo navegador são ignorados.
 */
public record PedidoRequest(
        @NotBlank(message = "Informe seu nome.")
        @Size(min = 2, max = 100, message = "O nome deve ter entre 2 e 100 caracteres.")
        String nomeCliente,

        @NotBlank(message = "Informe seu telefone.")
        @Pattern(regexp = "^\\(?\\d{2}\\)?\\s?\\d{4,5}-?\\d{4}$", message = "Informe um telefone com DDD.")
        String telefoneCliente,

        @Size(max = 60) String formaPagamento,
        @Size(max = 60) String formaEntrega,
        @Size(max = 300, message = "A observação pode ter no máximo 300 caracteres.") String observacao,

        /** UUID do carrinho (opcional). Mesmo valor = mesmo pedido, atualizado enquanto PENDENTE. */
        @Pattern(regexp = "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
                message = "Chave do checkout inválida.")
        String chaveCheckout,

        @NotEmpty(message = "O pedido precisa de pelo menos um item.")
        @Size(max = 50, message = "Máximo de 50 itens por pedido.")
        List<@NotNull @Valid Item> itens
) {

    public record Item(
            @NotNull(message = "Produto não informado.") Long idProduto,
            @NotNull @Min(value = 1, message = "Quantidade mínima: 1.") @Max(value = 99, message = "Quantidade máxima: 99.")
            Integer quantidade,
            /** Valor escolhido em cada variação, como no carrinho (ex.: {"Sabor": "Nozes"}). */
            @Size(max = 10) Map<@NotBlank @Size(max = 40) String, @NotBlank @Size(max = 40) String> opcoes
    ) {
    }
}
