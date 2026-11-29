package berry_backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/clientes")
public class ClienteController {

    @GetMapping
    public String listarClientes() {
        return "Lista de clientes";
    }

    @PostMapping
    public String cadastrarCliente() {
        return "Cliente cadastrado";
    }
}