/**
 * mockApi.js — ponto único de acesso a dados do frontend.
 *
 * =========================================================================
 * ESTADO DA MIGRAÇÃO PARA O BACKEND REAL (Java/Spring Boot)
 * =========================================================================
 *   ✅ Produtos           → backend real (ver js/api/http.js)
 *        listarProdutos()      GET    /api/produtos
 *        obterProduto(id)      GET    /api/produtos/{id}
 *        criarProduto(dto)     POST   /api/produtos
 *        atualizarProduto(dto) PUT    /api/produtos/{id}
 *        excluirProduto(id)    DELETE /api/produtos/{id}
 *        restaurarProduto(dto) POST   /api/produtos (volta com id novo)
 *   ✅ Login do admin     → POST /api/auth/login (JWT enviado pelo http.js)
 *   ✅ Configurações      → GET (público) / PUT e DELETE (admin) /api/configuracoes
 *   ✅ Pedidos            → POST /api/pedidos (público; valores calculados no servidor)
 *                           GET /api/pedidos e PATCH /api/pedidos/{id}/status (admin)
 *   ✅ Imagens            → POST / PUT {id} / DELETE {id} /api/imagens (admin, multipart);
 *                           arquivos públicos em /uploads/{nome}
 *
 * As assinaturas não mudaram: telas, carrinho e checkout continuam iguais.
 * =========================================================================
 */

import { CONFIG_SEMENTE } from '../data/mockData.js';
import { requisitar, ORIGEM_API } from './http.js';

/** Clona para nenhum módulo conseguir mutar a semente por referência. */
const clonar = (valor) => JSON.parse(JSON.stringify(valor));

/**
 * O backend guarda só o que o admin salvou; o que faltar vem dos padrões
 * de fábrica (CONFIG_SEMENTE). Assim campos novos aparecem sem migração.
 */
const comPadroes = (salva) => completarImagensConfig({ ...clonar(CONFIG_SEMENTE), ...(salva || {}) });

/**
 * Logo, favicon e banners chegam como { id, url relativa }: completa a url
 * com o endereço do backend. Também usada pela prévia do painel.
 */
export function completarImagensConfig(origem) {
  const config = { ...origem };
  const completar = (ref) => (ref?.url ? { ...ref, url: urlImagem(ref.url) } : ref);
  if (config.identidade) {
    config.identidade = {
      ...config.identidade,
      logoImagem: completar(config.identidade.logoImagem),
      favicon: completar(config.identidade.favicon),
    };
  }
  config.banners = (config.banners ?? []).map((b) => ({
    ...b, imagem: completar(b.imagem), imagemCelular: completar(b.imagemCelular),
  }));
  return config;
}

// --------------------------------------------------------------- PRODUTOS

/**
 * Normaliza o produto vindo do backend (categoria, unidade, alergênicos,
 * opções e fotos já vêm do banco); campos vazios recebem os mesmos padrões do
 * backend. URLs de fotos enviadas (/uploads/...) viram endereços completos.
 */
const adaptarProduto = (dto) => {
  const produto = normalizarProduto(dto);
  return {
    ...produto,
    id: Number(dto.id),
    imagem: urlImagem(produto.imagem),
    imagens: produto.imagens.map((foto) => ({ ...foto, url: urlImagem(foto.url) })),
  };
};

/** O backend recebe só os ids das fotos (a primeira é a capa) e URLs relativas. */
const paraEnvio = (dados) => {
  const produto = normalizarProduto(dados);
  return { ...produto, imagem: urlRelativa(produto.imagem), imagens: produto.imagens.map((foto) => foto.id) };
};

export async function listarProdutos() {
  const lista = await requisitar('/produtos');
  return lista.map(adaptarProduto);
}

export async function obterProduto(id) {
  return adaptarProduto(await requisitar(`/produtos/${Number(id)}`));
}

export async function criarProduto(dados) {
  const criado = await requisitar('/produtos', { metodo: 'POST', corpo: paraEnvio(dados) });
  return adaptarProduto(criado);
}

export async function atualizarProduto(id, dados) {
  const atualizado = await requisitar(`/produtos/${Number(id)}`, {
    metodo: 'PUT',
    corpo: paraEnvio(dados),
  });
  return adaptarProduto(atualizado);
}

export async function excluirProduto(id) {
  await requisitar(`/produtos/${Number(id)}`, { metodo: 'DELETE' });
  return { sucesso: true };
}

/**
 * "Desfazer" da exclusão: recadastra o produto. Com o banco real o id é
 * gerado de novo — a tela recarrega a lista, então o efeito é o mesmo.
 */
export async function restaurarProduto(produto) {
  return criarProduto(produto);
}

/** Saneia o que veio do formulário (ou do backend) e preenche padrões. */
function normalizarProduto(dados) {
  return {
    nome: String(dados.nome ?? '').trim(),
    descricao: String(dados.descricao ?? '').trim(),
    preco: Number(dados.preco) || 0,
    unidade: String(dados.unidade ?? '').trim() || 'unidade',
    categoria: String(dados.categoria ?? '').trim() || 'Geral',
    alergenicos: String(dados.alergenicos ?? '').trim(),
    imagem: String(dados.imagem ?? '').trim() || 'assets/img/placeholder.svg',
    imagens: Array.isArray(dados.imagens)
      ? dados.imagens
          .filter((foto) => foto && Number(foto.id) > 0)
          .map((foto) => ({ id: Number(foto.id), url: String(foto.url ?? '') }))
      : [],
    ativo: Boolean(dados.ativo),
    opcoes: Array.isArray(dados.opcoes)
      ? dados.opcoes
          .map((o) => ({
            nome: String(o.nome ?? '').trim(),
            valores: (Array.isArray(o.valores) ? o.valores : String(o.valores ?? '').split(','))
              .map((v) => String(v).trim())
              .filter(Boolean),
          }))
          .filter((o) => o.nome && o.valores.length)
      : [],
  };
}

// ---------------------------------------------------------------- PEDIDOS

/**
 * Registra o pedido (sem login). Só vão produto, quantidade e opções
 * escolhidas: preços e totais são calculados pelo backend e voltam na resposta.
 */
export async function criarPedido({ cliente, itens, chaveCheckout }) {
  return requisitar('/pedidos', {
    metodo: 'POST',
    corpo: {
      chaveCheckout, // mesmo carrinho = mesmo pedido (atualizado enquanto pendente)
      nomeCliente: cliente.nome,
      telefoneCliente: cliente.telefone,
      formaPagamento: cliente.pagamento,
      formaEntrega: cliente.entrega,
      observacao: cliente.observacao,
      itens: itens.map((item) => ({
        idProduto: Number(item.produtoId),
        quantidade: item.quantidade,
        opcoes: item.opcoes ?? {},
      })),
    },
  });
}

/** Pedidos registrados, mais recentes primeiro (somente admin). */
export async function listarPedidos() {
  return requisitar('/pedidos');
}

/** Muda o status seguindo o ciclo de vida validado no backend (somente admin). */
export async function atualizarStatusPedido(id, status) {
  return requisitar(`/pedidos/${Number(id)}/status`, { metodo: 'PATCH', corpo: { status } });
}

// ---------------------------------------------------------------- IMAGENS

/** URL completa de uma imagem enviada ("/uploads/x.jpg" vem relativa do backend). */
export const urlImagem = (url) => (url?.startsWith('/uploads/') ? `${ORIGEM_API}${url}` : url);

/** Inverso de urlImagem: o banco guarda só o caminho relativo, nunca o endereço do servidor. */
export const urlRelativa = (url) =>
  (url?.startsWith(`${ORIGEM_API}/uploads/`) ? url.slice(ORIGEM_API.length) : url);

const formularioComArquivo = (arquivo) => {
  const dados = new FormData();
  dados.append('arquivo', arquivo);
  return dados;
};

/** Envia uma imagem (somente admin). Devolve { id, url, tipo, largura, altura, ... }. */
export async function enviarImagem(arquivo) {
  return requisitar('/imagens', { metodo: 'POST', corpo: formularioComArquivo(arquivo) });
}

/** Troca o arquivo de uma imagem mantendo o id (o anterior só some após sucesso). */
export async function substituirImagem(id, arquivo) {
  return requisitar(`/imagens/${Number(id)}`, { metodo: 'PUT', corpo: formularioComArquivo(arquivo) });
}

export async function excluirImagem(id) {
  await requisitar(`/imagens/${Number(id)}`, { metodo: 'DELETE' });
  return { sucesso: true };
}

// ---------------------------------------------------------- CONFIGURAÇÕES

export async function obterConfiguracoes() {
  return comPadroes(await requisitar('/configuracoes'));
}

/**
 * Cada aba do painel envia só os campos dela; junta com a configuração
 * atual do servidor e grava o documento completo.
 */
export async function salvarConfiguracoes(parcial) {
  const nova = { ...(await obterConfiguracoes()), ...parcial };
  return comPadroes(await requisitar('/configuracoes', { metodo: 'PUT', corpo: nova }));
}

// ------------------------------------------------------------ AUTENTICAÇÃO

/**
 * Login do administrador no backend. A senha é conferida no servidor
 * (BCrypt) e a resposta traz um JWT para as operações administrativas.
 */
export async function autenticar(email, senha) {
  const { token, nome } = await requisitar('/auth/login', {
    metodo: 'POST',
    corpo: { email: String(email).trim(), senha },
  });
  return { token, usuario: nome || email };
}

/**
 * Restaura as configurações para os dados de fábrica (apaga o que foi salvo
 * no servidor). Os produtos NÃO são apagados.
 */
export async function restaurarPadrao() {
  await requisitar('/configuracoes', { metodo: 'DELETE' });
  return { sucesso: true };
}
