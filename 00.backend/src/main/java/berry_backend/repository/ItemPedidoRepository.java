package berry_backend.repository;

import berry_backend.model.ItemPedido;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ItemPedidoRepository extends JpaRepository<ItemPedido, Long> {

    List<ItemPedido> findByIdPedido(Long idPedido);

    List<ItemPedido> findByIdPedidoIn(List<Long> idsPedidos);

    void deleteByIdPedido(Long idPedido);
}
