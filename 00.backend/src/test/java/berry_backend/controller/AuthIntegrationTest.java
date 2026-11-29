package berry_backend.controller;

import berry_backend.AutenticacaoTestUtil;
import berry_backend.repository.AdministradorRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static berry_backend.AutenticacaoTestUtil.EMAIL_ADMIN;
import static berry_backend.AutenticacaoTestUtil.SENHA_ADMIN;
import static berry_backend.AutenticacaoTestUtil.loginJson;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Login, autenticação (401) e autorização por perfil ADMIN (403), usando o H2 de testes. */
@SpringBootTest
@AutoConfigureMockMvc
class AuthIntegrationTest {

    private static final String LOGIN = "/api/auth/login";
    private static final String PRODUTOS = "/api/produtos";
    private static final String PRODUTO_VALIDO = "{\"nome\":\"Teste\",\"preco\":1.0,\"ativo\":true}";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private AdministradorRepository administradores;

    @Autowired
    private JwtEncoder jwtEncoder;

    // ------------------------------------------------------------------ login

    @Test
    void loginComCredenciaisValidasDevolveToken() throws Exception {
        mvc.perform(post(LOGIN).contentType(MediaType.APPLICATION_JSON).content(loginJson(EMAIL_ADMIN, SENHA_ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.nome").value("Administrador"))
                .andExpect(jsonPath("$.expiraEm").isNotEmpty());
    }

    @Test
    void loginIgnoraMaiusculasNoEmail() throws Exception {
        mvc.perform(post(LOGIN).contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("ADMIN@Teste.Local", SENHA_ADMIN)))
                .andExpect(status().isOk());
    }

    @Test
    void loginComSenhaErradaRetorna401() throws Exception {
        mvc.perform(post(LOGIN).contentType(MediaType.APPLICATION_JSON).content(loginJson(EMAIL_ADMIN, "errada")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensagem").value("E-mail ou senha inválidos."))
                .andExpect(jsonPath("$.token").doesNotExist());
    }

    @Test
    void loginComEmailInexistenteRetornaMesmaMensagem() throws Exception {
        mvc.perform(post(LOGIN).contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("ninguem@teste.local", SENHA_ADMIN)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensagem").value("E-mail ou senha inválidos."));
    }

    @Test
    void loginComCamposVaziosRetorna400() throws Exception {
        mvc.perform(post(LOGIN).contentType(MediaType.APPLICATION_JSON).content(loginJson("", "")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.email").exists())
                .andExpect(jsonPath("$.campos.senha").exists());
    }

    @Test
    void senhaDoAdminFicaGravadaComHashBcrypt() {
        String senhaGravada = administradores.findByEmailIgnoreCase(EMAIL_ADMIN).orElseThrow().getSenha();
        assertThat(senhaGravada).isNotEqualTo(SENHA_ADMIN).startsWith("$2");
    }

    // ------------------------------------------------- sem autenticação (401)

    @Test
    void catalogoContinuaPublico() throws Exception {
        mvc.perform(get(PRODUTOS)).andExpect(status().isOk());
    }

    @Test
    void operacoesAdministrativasSemTokenRetornam401() throws Exception {
        mvc.perform(post(PRODUTOS).contentType(MediaType.APPLICATION_JSON).content(PRODUTO_VALIDO))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensagem").value("Faça login para continuar."));
        mvc.perform(put(PRODUTOS + "/1").contentType(MediaType.APPLICATION_JSON).content(PRODUTO_VALIDO))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete(PRODUTOS + "/1")).andExpect(status().isUnauthorized());
        mvc.perform(get("/administradores")).andExpect(status().isUnauthorized());
        mvc.perform(post("/administradores")).andExpect(status().isUnauthorized());
        mvc.perform(get("/clientes")).andExpect(status().isUnauthorized());
        mvc.perform(get("/pedidos")).andExpect(status().isUnauthorized());
    }

    @Test
    void tokenAdulteradoRetorna401() throws Exception {
        String valido = AutenticacaoTestUtil.cabecalhoAdmin(mvc);
        mvc.perform(delete(PRODUTOS + "/1").header(HttpHeaders.AUTHORIZATION, valido + "x"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensagem").value("Sessão inválida ou expirada. Entre novamente."));
    }

    @Test
    void tokenExpiradoRetorna401() throws Exception {
        String expirado = AutenticacaoTestUtil.cabecalhoComEscopo(jwtEncoder, "ADMIN", Instant.now().minusSeconds(7200), Instant.now().minusSeconds(3600));
        mvc.perform(delete(PRODUTOS + "/1").header(HttpHeaders.AUTHORIZATION, expirado))
                .andExpect(status().isUnauthorized());
    }

    // --------------------------------------------- autenticado sem ADMIN (403)

    @Test
    void usuarioSemPerfilAdminRecebe403() throws Exception {
        String cliente = AutenticacaoTestUtil.cabecalhoCliente(jwtEncoder);

        mvc.perform(post(PRODUTOS).header(HttpHeaders.AUTHORIZATION, cliente)
                        .contentType(MediaType.APPLICATION_JSON).content(PRODUTO_VALIDO))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.mensagem").value("Você não tem permissão para esta ação."));
        mvc.perform(delete(PRODUTOS + "/1").header(HttpHeaders.AUTHORIZATION, cliente))
                .andExpect(status().isForbidden());
        mvc.perform(get("/administradores").header(HttpHeaders.AUTHORIZATION, cliente))
                .andExpect(status().isForbidden());
    }

    // ------------------------------------------- autenticado como ADMIN (2xx)

    @Test
    void adminComTokenValidoAcessaRotasAdministrativas() throws Exception {
        String admin = AutenticacaoTestUtil.cabecalhoAdmin(mvc);
        mvc.perform(post(PRODUTOS).header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON).content(PRODUTO_VALIDO))
                .andExpect(status().isCreated());
        mvc.perform(get("/administradores").header(HttpHeaders.AUTHORIZATION, admin))
                .andExpect(status().isOk());
    }

    @Test
    void naoExisteCadastroPublicoDeAdministrador() throws Exception {
        long antes = administradores.count();
        mvc.perform(post("/administradores").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"invasor@x.com\",\"senha\":\"123456\"}"))
                .andExpect(status().isUnauthorized());
        assertThat(administradores.count()).isEqualTo(antes);
    }
}
