package berry_backend.service;

import berry_backend.dto.ConfiguracaoLojaDto;
import berry_backend.dto.ConfiguracaoLojaDto.Banner;
import berry_backend.dto.ConfiguracaoLojaDto.Identidade;
import berry_backend.dto.ConfiguracaoLojaDto.ImagemRef;
import berry_backend.dto.ConfiguracaoLojaDto.Secao;
import berry_backend.dto.ImagemResponse;
import berry_backend.exception.DadosInvalidosException;
import berry_backend.model.ConfiguracaoLoja;
import berry_backend.model.Imagem;
import berry_backend.repository.ConfiguracaoLojaRepository;
import berry_backend.repository.ImagemRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.UnaryOperator;
import java.util.stream.Collectors;

/**
 * Configuração da loja guardada como um documento JSON (tabela configuracao_loja).
 * Imagens (logo, favicon, banners) são guardadas só pelo id; a url é resolvida
 * a cada leitura, então substituir uma imagem atualiza a loja sozinha.
 */
@Service
public class ConfiguracaoLojaService {

    private final ConfiguracaoLojaRepository repository;
    private final ImagemRepository imagens;
    private final JsonMapper jsonMapper;

    public ConfiguracaoLojaService(ConfiguracaoLojaRepository repository, ImagemRepository imagens,
                                   JsonMapper jsonMapper) {
        this.repository = repository;
        this.imagens = imagens;
        this.jsonMapper = jsonMapper;
    }

    @Transactional(readOnly = true)
    public ConfiguracaoLojaDto obter() {
        ConfiguracaoLojaDto salva = lerSalva();
        Map<Long, String> urls = imagens.findAllById(idsDeImagens(salva)).stream()
                .collect(Collectors.toMap(Imagem::getIdImagem, i -> ImagemResponse.PREFIXO_URL + i.getCaminho()));
        // Imagem que não existe mais (não deveria acontecer: a exclusão é bloqueada) some da resposta.
        return trocarImagens(salva, ref -> urls.containsKey(ref.id()) ? new ImagemRef(ref.id(), urls.get(ref.id())) : null);
    }

    /** Substitui as configurações inteiras (o painel envia o documento completo). */
    @Transactional
    public ConfiguracaoLojaDto salvar(ConfiguracaoLojaDto dados) {
        validarSecoes(dados.secoes());
        validarImagens(dados);

        ConfiguracaoLoja config = repository.findById(ConfiguracaoLoja.ID_UNICO)
                .orElseGet(ConfiguracaoLoja::new);
        // A url enviada pelo navegador é descartada: só o id é confiável.
        config.setDados(jsonMapper.writeValueAsString(trocarImagens(dados, ImagemRef::semUrl)));
        config.setAtualizadoEm(LocalDateTime.now());
        repository.saveAndFlush(config);
        return obter();
    }

    /** Volta aos padrões de fábrica: sem registro, o frontend usa os valores padrão. */
    @Transactional
    public void restaurarPadrao() {
        repository.deleteById(ConfiguracaoLoja.ID_UNICO);
    }

    /** Usado pela exclusão de imagens: imagem da identidade ou de um banner não pode sumir. */
    @Transactional(readOnly = true)
    public boolean usaImagem(Long idImagem) {
        return idsDeImagens(lerSalva()).contains(idImagem);
    }

    // ------------------------------------------------------------- validação

    private static void validarSecoes(List<Secao> secoes) {
        if (secoes == null) return;
        Set<String> tipos = new HashSet<>();
        for (Secao secao : secoes) {
            if (!tipos.add(secao.tipo())) {
                throw new DadosInvalidosException("A seção \"" + secao.tipo() + "\" aparece mais de uma vez.");
            }
            if ("produtos".equals(secao.tipo()) && Boolean.FALSE.equals(secao.ativa())) {
                throw new DadosInvalidosException("A seção de produtos não pode ser desativada.");
            }
        }
    }

    private void validarImagens(ConfiguracaoLojaDto dados) {
        Set<Long> ids = idsDeImagens(dados);
        if (ids.isEmpty()) return;
        if (imagens.findAllById(ids).size() != ids.size()) {
            throw new DadosInvalidosException("Uma das imagens escolhidas não existe mais. Envie a imagem novamente.");
        }
    }

    // --------------------------------------------------- referências de imagem

    private ConfiguracaoLojaDto lerSalva() {
        return repository.findById(ConfiguracaoLoja.ID_UNICO)
                .map(c -> jsonMapper.readValue(c.getDados(), ConfiguracaoLojaDto.class))
                .orElseGet(ConfiguracaoLojaDto::vazia);
    }

    private static Set<Long> idsDeImagens(ConfiguracaoLojaDto dados) {
        Set<Long> ids = new LinkedHashSet<>();
        trocarImagens(dados, ref -> {
            ids.add(ref.id());
            return ref;
        });
        return ids;
    }

    /** Aplica a função a todas as referências de imagem (as nulas continuam nulas). */
    private static ConfiguracaoLojaDto trocarImagens(ConfiguracaoLojaDto dados, UnaryOperator<ImagemRef> funcao) {
        UnaryOperator<ImagemRef> seguro = ref -> ref == null || ref.id() == null ? null : funcao.apply(ref);

        Identidade identidade = dados.identidade() == null ? null
                : dados.identidade().comImagens(seguro.apply(dados.identidade().logoImagem()),
                                                seguro.apply(dados.identidade().favicon()))
                        .semFonteRemovida();   // leitura e gravação: fonte removida vira Padrão
        List<Banner> banners = dados.banners() == null ? null
                : dados.banners().stream()
                        .map(b -> b.comImagens(seguro.apply(b.imagem()), seguro.apply(b.imagemCelular())))
                        .filter(b -> b.imagem() != null)   // banner cuja imagem sumiu não é exibido
                        .toList();
        return dados.comIdentidadeEBanners(identidade, banners);
    }
}
