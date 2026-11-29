package berry_backend.service;

import berry_backend.dto.ImagemProduto;
import berry_backend.dto.ImagemResponse;
import berry_backend.dto.OpcaoProduto;
import berry_backend.dto.ProdutoRequest;
import berry_backend.dto.ProdutoResponse;
import berry_backend.exception.DadosInvalidosException;
import berry_backend.exception.RecursoNaoEncontradoException;
import berry_backend.model.Imagem;
import berry_backend.model.Produto;
import berry_backend.model.ProdutoImagem;
import berry_backend.repository.ImagemRepository;
import berry_backend.repository.ProdutoImagemRepository;
import berry_backend.repository.ProdutoRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ProdutoService {

    /** Mesmos padrões da migração V3 e do frontend (mockApi.normalizarProduto). */
    static final String CATEGORIA_PADRAO = "Geral";
    static final String UNIDADE_PADRAO = "unidade";

    private final ProdutoRepository repository;
    private final ProdutoImagemRepository fotos;
    private final ImagemRepository imagens;
    private final JsonMapper jsonMapper;

    public ProdutoService(ProdutoRepository repository, ProdutoImagemRepository fotos,
                          ImagemRepository imagens, JsonMapper jsonMapper) {
        this.repository = repository;
        this.fotos = fotos;
        this.imagens = imagens;
        this.jsonMapper = jsonMapper;
    }

    @Transactional(readOnly = true)
    public List<ProdutoResponse> listar() {
        List<Produto> produtos = repository.findAll(Sort.by("idProduto"));
        Map<Long, List<ImagemProduto>> fotosPorProduto =
                fotosDe(produtos.stream().map(Produto::getIdProduto).toList());
        return produtos.stream()
                .map(p -> paraResposta(p, fotosPorProduto.getOrDefault(p.getIdProduto(), List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public ProdutoResponse buscar(Long id) {
        return paraResposta(buscarEntidade(id));
    }

    @Transactional
    public ProdutoResponse criar(ProdutoRequest dados) {
        Produto produto = new Produto();
        aplicar(dados, produto);
        return salvarComFotos(produto, dados.imagens());
    }

    @Transactional
    public ProdutoResponse atualizar(Long id, ProdutoRequest dados) {
        Produto produto = buscarEntidade(id);
        aplicar(dados, produto);
        return salvarComFotos(produto, dados.imagens());
    }

    /** Remove o produto e as ligações com fotos; as imagens continuam (o "Desfazer" pode reutilizá-las). */
    @Transactional
    public void excluir(Long id) {
        Produto produto = buscarEntidade(id);
        fotos.removerDoProduto(produto.getIdProduto());
        repository.delete(produto);
    }

    // ------------------------------------------------------------------- fotos

    /**
     * Grava o produto e substitui a lista de fotos pela enviada (na ordem).
     * Sem fotos, mantém a ilustração/URL informada em "imagem"; com fotos,
     * produto.foto_url passa a guardar a URL da capa (compatibilidade).
     */
    private ProdutoResponse salvarComFotos(Produto produto, List<Long> idsFotos) {
        List<Imagem> escolhidas = validarFotos(idsFotos);
        if (!escolhidas.isEmpty()) {
            produto.setFotoUrl(ImagemResponse.PREFIXO_URL + escolhidas.get(0).getCaminho());
        }
        Produto salvo = repository.save(produto);

        fotos.removerDoProduto(salvo.getIdProduto());
        for (int ordem = 0; ordem < escolhidas.size(); ordem++) {
            fotos.save(new ProdutoImagem(salvo.getIdProduto(), escolhidas.get(ordem).getIdImagem(), ordem));
        }
        return paraResposta(salvo, escolhidas.stream().map(ProdutoService::paraFoto).toList());
    }

    /** Todas as fotos precisam existir e não podem se repetir. Devolve na ordem pedida. */
    private List<Imagem> validarFotos(List<Long> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        if (new HashSet<>(ids).size() != ids.size()) {
            throw new DadosInvalidosException("A mesma foto foi escolhida mais de uma vez.");
        }
        Map<Long, Imagem> porId = imagens.findAllById(ids).stream()
                .collect(Collectors.toMap(Imagem::getIdImagem, Function.identity()));
        if (porId.size() != ids.size()) {
            throw new DadosInvalidosException("Uma das fotos não existe mais. Envie a foto novamente.");
        }
        return ids.stream().map(porId::get).toList();
    }

    /** Fotos de vários produtos de uma vez (sem uma consulta por produto). */
    private Map<Long, List<ImagemProduto>> fotosDe(List<Long> idsProdutos) {
        if (idsProdutos.isEmpty()) return Map.of();
        List<ProdutoImagem> ligacoes = fotos.findByIdProdutoInOrderByOrdemAsc(idsProdutos);
        Map<Long, Imagem> porId = imagens.findAllById(ligacoes.stream().map(ProdutoImagem::getIdImagem).toList())
                .stream().collect(Collectors.toMap(Imagem::getIdImagem, Function.identity()));
        return ligacoes.stream().collect(Collectors.groupingBy(
                ProdutoImagem::getIdProduto,
                Collectors.mapping(l -> paraFoto(porId.get(l.getIdImagem())), Collectors.toList())));
    }

    private static ImagemProduto paraFoto(Imagem imagem) {
        return new ImagemProduto(imagem.getIdImagem(), ImagemResponse.PREFIXO_URL + imagem.getCaminho());
    }

    /** Variações gravadas no produto (lista vazia se não houver). */
    public List<OpcaoProduto> opcoesDe(Produto produto) {
        String json = produto.getOpcoes();
        if (json == null || json.isBlank()) return List.of();
        return List.of(jsonMapper.readValue(json, OpcaoProduto[].class));
    }

    private ProdutoResponse paraResposta(Produto produto) {
        return paraResposta(produto, fotosDe(List.of(produto.getIdProduto())).getOrDefault(produto.getIdProduto(), List.of()));
    }

    private ProdutoResponse paraResposta(Produto produto, List<ImagemProduto> fotosDoProduto) {
        return ProdutoResponse.from(produto, fotosDoProduto, opcoesDe(produto));
    }

    private Produto buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado."));
    }

    private void aplicar(ProdutoRequest dados, Produto produto) {
        produto.setNome(dados.nome().trim());
        produto.setDescricao(textoOuNulo(dados.descricao()));
        produto.setPreco(dados.preco());
        // Imagens enviadas só entram como capa pela lista de fotos (ver salvarComFotos);
        // aqui fica a ilustração do sistema ou uma URL externa.
        String imagem = textoOuNulo(dados.imagem());
        produto.setFotoUrl(imagem != null && imagem.startsWith(ImagemResponse.PREFIXO_URL) ? null : imagem);
        produto.setDisponibilidade(dados.ativo());
        produto.setCategoria(Objects.requireNonNullElse(textoOuNulo(dados.categoria()), CATEGORIA_PADRAO));
        produto.setUnidade(Objects.requireNonNullElse(textoOuNulo(dados.unidade()), UNIDADE_PADRAO));
        produto.setAlergenicos(textoOuNulo(dados.alergenicos()));
        produto.setOpcoes(opcoesEmJson(dados.opcoes()));
    }

    /** Normaliza (trim) e recusa nomes ou valores repetidos, que tornariam a escolha ambígua. */
    private String opcoesEmJson(List<OpcaoProduto> opcoes) {
        if (opcoes == null || opcoes.isEmpty()) return null;

        Set<String> nomes = new HashSet<>();
        List<OpcaoProduto> normalizadas = opcoes.stream().map(opcao -> {
            String nome = opcao.nome().trim();
            if (!nomes.add(nome.toLowerCase())) {
                throw new DadosInvalidosException("A variação \"" + nome + "\" está repetida.");
            }
            List<String> valores = opcao.valores().stream().map(String::trim).toList();
            if (valores.stream().map(String::toLowerCase).distinct().count() != valores.size()) {
                throw new DadosInvalidosException("A variação \"" + nome + "\" tem valores repetidos.");
            }
            return new OpcaoProduto(nome, valores);
        }).toList();

        return jsonMapper.writeValueAsString(normalizadas);
    }

    private static String textoOuNulo(String valor) {
        return (valor == null || valor.isBlank()) ? null : valor.trim();
    }
}
