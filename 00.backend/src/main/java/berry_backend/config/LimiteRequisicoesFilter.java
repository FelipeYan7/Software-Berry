package berry_backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;

/**
 * Protege os endpoints PÚBLICOS de escrita contra abuso, com limite por IP numa
 * janela de tempo (excedeu -> HTTP 429):
 * - POST /api/pedidos: envio de pedidos em massa;
 * - POST /api/auth/login: tentativas de adivinhar a senha (força bruta).
 *
 * O IP vem de request.getRemoteAddr(). Atrás de um proxy/balanceador, configure
 * server.forward-headers-strategy=native para usar o IP real do cliente
 * (nunca confie em X-Forwarded-For sem proxy confiável: o cliente forja).
 */
@Component
public class LimiteRequisicoesFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(LimiteRequisicoesFilter.class);

    private record Regra(LimitadorDeTaxa limitador, String mensagemJson) {
    }

    /** Rota (POST) -> regra. */
    private final Map<String, Regra> regras;

    public LimiteRequisicoesFilter(@Value("${app.pedidos.limite-por-ip:10}") int limitePedidos,
                                   @Value("${app.pedidos.janela-limite:10m}") Duration janelaPedidos,
                                   @Value("${app.login.limite-por-ip:10}") int limiteLogin,
                                   @Value("${app.login.janela-limite:15m}") Duration janelaLogin) {
        this.regras = Map.of(
                "/api/pedidos", new Regra(new LimitadorDeTaxa(limitePedidos, janelaPedidos),
                        json("Muitos pedidos em pouco tempo. Aguarde alguns minutos e tente novamente.")),
                "/api/auth/login", new Regra(new LimitadorDeTaxa(limiteLogin, janelaLogin),
                        json("Muitas tentativas de entrar. Aguarde alguns minutos e tente novamente.")));
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !("POST".equals(request.getMethod()) && regras.containsKey(request.getRequestURI()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Regra regra = regras.get(request.getRequestURI());
        long esperarSegundos = regra.limitador().tentar(request.getRemoteAddr(), System.currentTimeMillis());
        if (esperarSegundos > 0) {
            log.warn("Limite excedido em {} para o IP {}", request.getRequestURI(), request.getRemoteAddr());
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(esperarSegundos));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.getWriter().write(regra.mensagemJson());
            return;
        }
        chain.doFilter(request, response);
    }

    private static String json(String mensagem) {
        return "{\"mensagem\":\"" + mensagem + "\",\"campos\":{}}";
    }
}
