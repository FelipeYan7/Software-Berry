package berry_backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/**
 * Configurações editáveis pelo painel. Campos nulos são omitidos no JSON:
 * o frontend completa o que faltar com os valores padrão da loja.
 * Os limites seguem os campos do formulário, com folga.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ConfiguracaoLojaDto(
        // --- Identidade ---
        @Size(max = 60) String nomeLoja,
        @Size(max = 8) String logo,
        @Size(max = 60) String assinatura,
        @Size(max = 120) String bannerTitulo,
        @Size(max = 200) String bannerSubtitulo,
        @Size(max = 160) String textoRodape,

        // --- Aparência (vai para CSS: valores restritos) ---
        @Pattern(regexp = "nan|claro|escuro|chocolate|menta", message = "Tema inválido.")
        String tema,
        @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "Cor inválida. Use o formato #RRGGBB.")
        String corPrimaria,

        // --- Checkout WhatsApp ---
        // Destino do wa.me: país + DDD + número, só dígitos (vazio = não configurado).
        @Pattern(regexp = "^$|^[0-9]{12,13}$",
                message = "WhatsApp inválido. Use país + DDD + número, só dígitos (ex.: 5511999999999).")
        String whatsapp,
        @Size(max = 200) String saudacao,
        @DecimalMin(value = "0.00", message = "A taxa de entrega não pode ser negativa.")
        @DecimalMax(value = "9999.99", message = "Taxa de entrega muito alta.")
        @Digits(integer = 4, fraction = 2, message = "Taxa de entrega inválida.")
        BigDecimal taxaEntrega,
        @Size(max = 15) List<@NotBlank @Size(max = 60) String> formasPagamento,
        @Size(max = 15) List<@NotBlank @Size(max = 60) String> formasEntrega,

        // --- Atendimento e ajuda ---
        @Size(max = 30) String contatoTelefone,
        @Size(max = 60) String contatoInstagram,
        @Size(max = 100) String horarioAtendimento,
        @Size(max = 160) String avisoEncomenda,
        @Size(max = 30, message = "Máximo de 30 perguntas no FAQ.") List<@NotNull @Valid ItemFaq> faq,

        // --- Textos de estado ---
        @Size(max = 80) String buscaSemResultadoTitulo,
        @Size(max = 160) String buscaSemResultadoTexto,

        // --- Etapa 4: identidade visual, banners, seções e informações da loja ---
        @Valid Identidade identidade,
        @Size(max = 8, message = "Máximo de 8 banners.") List<@NotNull @Valid Banner> banners,
        @Size(max = 5) List<@NotNull @Valid Secao> secoes,
        @Size(max = 600) String descricaoLoja,
        @Size(max = 160) String endereco,
        @Size(max = 30) String documento,
        @Size(max = 80) String facebook,
        @Size(max = 60) String tiktok,
        @Pattern(regexp = "^$|^https://[^\\s<>\"]{1,200}$", message = "Site inválido. Use um endereço que comece com https://.")
        String site
) {

    /** Cor no formato #RRGGBB (ou vazia = usar a derivada do tema). */
    private static final String COR = "^$|^#[0-9a-fA-F]{6}$";

    /**
     * Referência a uma imagem enviada em /api/imagens. Só o id é aceito do
     * navegador; a url é preenchida pelo servidor na leitura.
     */
    public record ImagemRef(@NotNull(message = "Imagem sem id.") Long id, String url) {
        public ImagemRef semUrl() {
            return new ImagemRef(id, null);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Identidade(
            @Valid ImagemRef logoImagem,
            @Valid ImagemRef favicon,
            @Pattern(regexp = COR, message = "Cor secundária inválida. Use o formato #RRGGBB.") String corSecundaria,
            @Pattern(regexp = COR, message = "Cor de fundo inválida. Use o formato #RRGGBB.") String corFundo,
            // "arredondada" foi removida do painel; continua aceita só para não quebrar
            // configurações antigas e é gravada/lida como Padrão (ver semFonteRemovida).
            @Pattern(regexp = "padrao|classica|moderna|arredondada", message = "Fonte inválida.") String fonte,
            @Pattern(regexp = "arredondado|suave|reto", message = "Estilo de botão inválido.") String estiloBotao,
            @Pattern(regexp = "sombra|borda|plano", message = "Estilo de card inválido.") String estiloCard
    ) {
        public static final String FONTE_REMOVIDA = "arredondada";

        public Identidade comImagens(ImagemRef novoLogo, ImagemRef novoFavicon) {
            return new Identidade(novoLogo, novoFavicon, corSecundaria, corFundo, fonte, estiloBotao, estiloCard);
        }

        /** Fonte que não existe mais vira Padrão (null). */
        public Identidade semFonteRemovida() {
            return FONTE_REMOVIDA.equals(fonte)
                    ? new Identidade(logoImagem, favicon, corSecundaria, corFundo, null, estiloBotao, estiloCard)
                    : this;
        }
    }

    /** Link do botão: âncora interna, WhatsApp da loja ou endereço https. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Banner(
            @NotNull(message = "Todo banner precisa de imagem.") @Valid ImagemRef imagem,
            @Valid ImagemRef imagemCelular,
            @Size(max = 80) String titulo,
            @Size(max = 160) String texto,
            @Size(max = 30) String textoBotao,
            @Pattern(regexp = "^$|^#(cardapio|contato|sobre)$|^whatsapp$|^https://[^\\s<>\"]{1,200}$",
                    message = "Link do banner inválido.") String linkBotao,
            Boolean ativo
    ) {
        public Banner comImagens(ImagemRef novaImagem, ImagemRef novaImagemCelular) {
            return new Banner(novaImagem, novaImagemCelular, titulo, texto, textoBotao, linkBotao, ativo);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Secao(
            @NotNull @Pattern(regexp = "abertura|banners|produtos|sobre|contato", message = "Seção inválida.") String tipo,
            Boolean ativa,
            @Size(max = 80) String titulo,
            @Size(max = 200) String descricao,
            @Pattern(regexp = "grade|lista", message = "Layout inválido.") String layout
    ) {
    }

    public record ItemFaq(
            @NotBlank(message = "Toda pergunta do FAQ precisa de texto.") @Size(max = 150) String pergunta,
            @NotBlank(message = "Toda pergunta do FAQ precisa de resposta.") @Size(max = 400) String resposta
    ) {
    }

    /** Cópia com outra identidade e outros banners (usada para trocar as referências de imagem). */
    public ConfiguracaoLojaDto comIdentidadeEBanners(Identidade novaIdentidade, List<Banner> novosBanners) {
        return new ConfiguracaoLojaDto(nomeLoja, logo, assinatura, bannerTitulo, bannerSubtitulo, textoRodape,
                tema, corPrimaria, whatsapp, saudacao, taxaEntrega, formasPagamento, formasEntrega,
                contatoTelefone, contatoInstagram, horarioAtendimento, avisoEncomenda, faq,
                buscaSemResultadoTitulo, buscaSemResultadoTexto,
                novaIdentidade, novosBanners, secoes, descricaoLoja, endereco, documento, facebook, tiktok, site);
    }

    /** Configuração ainda não salva: tudo nulo (o JSON sai como {}). */
    public static ConfiguracaoLojaDto vazia() {
        return new ConfiguracaoLojaDto(null, null, null, null, null, null, null, null, null, null,
                null, null, null, null, null, null, null, null, null, null,
                null, null, null, null, null, null, null, null, null);
    }
}
