package berry_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Grupo de variações de um produto (ex.: Sabor: Tradicional, Nozes). */
public record OpcaoProduto(
        @NotBlank(message = "Toda variação precisa de nome.")
        @Size(max = 40, message = "O nome da variação pode ter no máximo 40 caracteres.")
        String nome,

        @NotEmpty(message = "Toda variação precisa de pelo menos um valor.")
        @Size(max = 30, message = "Máximo de 30 valores por variação.")
        List<@NotBlank @Size(max = 40, message = "Cada valor pode ter no máximo 40 caracteres.") String> valores
) {
}
