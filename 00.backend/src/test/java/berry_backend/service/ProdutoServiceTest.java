package berry_backend.service;

import berry_backend.dto.ProdutoRequest;
import berry_backend.dto.ProdutoResponse;
import berry_backend.exception.RecursoNaoEncontradoException;
import berry_backend.model.Produto;
import berry_backend.repository.ImagemRepository;
import berry_backend.repository.ProdutoImagemRepository;
import berry_backend.repository.ProdutoRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import tools.jackson.databind.json.JsonMapper;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProdutoServiceTest {

    @Mock
    private ProdutoRepository repository;

    @Mock
    private ProdutoImagemRepository fotos;

    @Mock
    private ImagemRepository imagens;

    @Spy
    private JsonMapper jsonMapper = JsonMapper.builder().build();

    @InjectMocks
    private ProdutoService service;

    @Test
    void criarAplicaDadosNormalizadosNaEntidade() {
        when(repository.save(any(Produto.class))).thenAnswer(inv -> {
            Produto p = inv.getArgument(0);
            p.setIdProduto(10L);
            return p;
        });

        ProdutoResponse resposta = service.criar(
                new ProdutoRequest("  Brigadeiro  ", "   ", new BigDecimal("4.50"), "", true, null, null, null, null, null));

        assertThat(resposta.id()).isEqualTo(10L);
        assertThat(resposta.nome()).isEqualTo("Brigadeiro");
        assertThat(resposta.descricao()).isNull();
        assertThat(resposta.imagem()).isNull();
        assertThat(resposta.preco()).isEqualByComparingTo("4.50");
        assertThat(resposta.ativo()).isTrue();
    }

    @Test
    void atualizarProdutoInexistenteLancaNaoEncontrado() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.atualizar(99L,
                new ProdutoRequest("X", null, BigDecimal.ONE, null, true, null, null, null, null, null)))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        verify(repository, never()).save(any());
    }

    @Test
    void excluirProdutoInexistenteLancaNaoEncontrado() {
        when(repository.findById(5L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.excluir(5L))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        verify(repository, never()).delete(any());
    }

    @Test
    void disponibilidadeNulaNoBancoViraInativo() {
        Produto antigo = new Produto();
        antigo.setIdProduto(1L);
        antigo.setNome("Legado");
        when(repository.findById(1L)).thenReturn(Optional.of(antigo));

        assertThat(service.buscar(1L).ativo()).isFalse();
    }
}
