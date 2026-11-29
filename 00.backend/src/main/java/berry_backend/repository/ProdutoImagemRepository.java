package berry_backend.repository;

import berry_backend.model.ProdutoImagem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;

public interface ProdutoImagemRepository extends JpaRepository<ProdutoImagem, Long> {

    List<ProdutoImagem> findByIdProdutoInOrderByOrdemAsc(Collection<Long> idsProdutos);

    boolean existsByIdImagem(Long idImagem);

    /** Remoção direta (sem carregar entidades) antes de gravar a nova lista de fotos. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from ProdutoImagem p where p.idProduto = :idProduto")
    void removerDoProduto(Long idProduto);
}
