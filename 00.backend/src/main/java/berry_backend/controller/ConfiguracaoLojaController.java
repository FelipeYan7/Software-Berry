package berry_backend.controller;

import berry_backend.dto.ConfiguracaoLojaDto;
import berry_backend.service.ConfiguracaoLojaService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** GET é público (a loja precisa do tema e dos textos); PUT e DELETE exigem ADMIN. */
@RestController
@RequestMapping("/api/configuracoes")
public class ConfiguracaoLojaController {

    private final ConfiguracaoLojaService service;

    public ConfiguracaoLojaController(ConfiguracaoLojaService service) {
        this.service = service;
    }

    @GetMapping
    public ConfiguracaoLojaDto obter() {
        return service.obter();
    }

    @PutMapping
    public ConfiguracaoLojaDto salvar(@Valid @RequestBody ConfiguracaoLojaDto dados) {
        return service.salvar(dados);
    }

    @DeleteMapping
    public ResponseEntity<Void> restaurarPadrao() {
        service.restaurarPadrao();
        return ResponseEntity.noContent().build();
    }
}
