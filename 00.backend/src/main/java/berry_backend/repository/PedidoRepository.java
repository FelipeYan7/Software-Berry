package berry_backend.repository;

import berry_backend.model.Pedido;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    Optional<Pedido> findByChaveCheckout(String chaveCheckout);
}
