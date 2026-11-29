package berry_backend.repository;

import berry_backend.model.Produto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    boolean existsByFotoUrl(String fotoUrl);

    /** Mantém a capa (foto_url) apontando para o arquivo novo quando uma imagem é substituída. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Produto p set p.fotoUrl = :nova where p.fotoUrl = :antiga")
    int trocarFotoUrl(String antiga, String nova);
}
