package berry_backend.config;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limite de requisições por chave (ex.: IP) numa janela deslizante, em memória.
 * Sem dependências: suficiente para UMA instância do backend. Com várias
 * instâncias ou um balanceador, o limite precisaria de um armazenamento
 * compartilhado (ex.: Redis).
 */
public class LimitadorDeTaxa {

    /** Acima disto, chaves sem uso recente são descartadas (memória limitada). */
    private static final int MAX_CHAVES = 10_000;

    private final int limite;
    private final long janelaMs;
    private final Map<String, Deque<Long>> registros = new ConcurrentHashMap<>();

    public LimitadorDeTaxa(int limite, Duration janela) {
        this.limite = limite;
        this.janelaMs = janela.toMillis();
    }

    /**
     * Registra uma tentativa e informa se ela está dentro do limite.
     * @return 0 se permitido; senão, quantos segundos esperar.
     */
    public long tentar(String chave, long agoraMs) {
        if (registros.size() > MAX_CHAVES) descartarAntigos(agoraMs);

        Deque<Long> tentativas = registros.computeIfAbsent(chave, k -> new ArrayDeque<>());
        synchronized (tentativas) {
            while (!tentativas.isEmpty() && agoraMs - tentativas.peekFirst() >= janelaMs) {
                tentativas.pollFirst();
            }
            if (tentativas.size() >= limite) {
                long liberaEm = tentativas.peekFirst() + janelaMs - agoraMs;
                return Math.max(1, (liberaEm + 999) / 1000);
            }
            tentativas.addLast(agoraMs);
            return 0;
        }
    }

    private void descartarAntigos(long agoraMs) {
        registros.entrySet().removeIf(entrada -> {
            synchronized (entrada.getValue()) {
                Long ultima = entrada.getValue().peekLast();
                return ultima == null || agoraMs - ultima >= janelaMs;
            }
        });
    }
}
