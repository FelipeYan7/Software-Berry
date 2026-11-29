package berry_backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/**
 * Dados recebidos do painel ao criar/editar um produto.
 * Categoria e unidade vazias recebem os padrões "Geral" e "unidade".
 */
public record ProdutoRequest(
        @NotBlank(message = "Informe o nome do produto.")
        @Size(max = 255, message = "O nome pode ter no máximo 255 caracteres.")
        String nome,

        @Size(max = 255, message = "A descrição pode ter no máximo 255 caracteres.")
        String descricao,

        @NotNull(message = "Informe o preço.")
        @DecimalMin(value = "0.00", message = "O preço não pode ser negativo.")
        @Digits(integer = 8, fraction = 2, message = "Preço inválido.")
        BigDecimal preco,

        @Size(max = 255, message = "O endereço da imagem pode ter no máximo 255 caracteres.")
        String imagem,

        @NotNull(message = "Informe se o produto está ativo.")
        Boolean ativo,

        @Size(max = 60, message = "A categoria pode ter no máximo 60 caracteres.")
        String categoria,

        @Size(max = 20, message = "A unidade pode ter no máximo 20 caracteres.")
        String unidade,

        @Size(max = 255, message = "Os alergênicos podem ter no máximo 255 caracteres.")
        String alergenicos,

        /** Ids das fotos enviadas (/api/imagens), em ordem; a primeira é a capa. Nulo = sem fotos. */
        @Size(max = 8, message = "Máximo de 8 fotos por produto.")
        List<@NotNull Long> imagens,

        /** Variações (ex.: sabores). Nulo ou vazio = produto sem variações. */
        @Size(max = 10, message = "Máximo de 10 variações por produto.")
        List<@NotNull @Valid OpcaoProduto> opcoes
) {
}
