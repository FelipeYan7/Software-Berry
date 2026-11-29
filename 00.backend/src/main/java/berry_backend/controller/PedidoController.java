package berry_backend.controller;

import berry_backend.dto.AtualizarStatusRequest;
import berry_backend.dto.PedidoRequest;
import berry_backend.dto.PedidoResponse;
import berry_backend.service.PedidoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * POST é público (compra sem login: o cliente informa nome e telefone).
 * GET (lista) e PATCH (status) são exclusivos do ADMIN (ver SecurityConfig).
 */
@RestController
@RequestMapping("/api/pedidos")
public class PedidoController {

    private final PedidoService service;

    public PedidoController(PedidoService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<PedidoResponse> criar(@Valid @RequestBody PedidoRequest dados) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criar(dados));
    }

    @GetMapping
    public List<PedidoResponse> listar() {
        return service.listar();
    }

    /** Exclusivo do ADMIN (regra padrão do SecurityConfig). */
    @PatchMapping("/{id}/status")
    public PedidoResponse atualizarStatus(@PathVariable Long id, @Valid @RequestBody AtualizarStatusRequest dados) {
        return service.atualizarStatus(id, dados.status());
    }
}
