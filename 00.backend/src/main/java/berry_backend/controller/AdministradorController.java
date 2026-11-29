package berry_backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/administradores")
public class AdministradorController {

    @GetMapping
    public String listarAdministradores() {
        return "Lista de administradores";
    }

    @PostMapping
    public String cadastrarAdministrador() {
        return "Administrador cadastrado";
    }
}