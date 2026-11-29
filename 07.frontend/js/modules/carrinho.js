/**
 * carrinho.js — REGRAS DE NEGÓCIO do carrinho (sem DOM).
 * Toda a renderização fica em gavetaCarrinho.js; aqui só dados.
 */

import { store } from '../state/store.js';
import * as storage from '../services/storage.js';

const CHAVE = 'carrinho';
const QTD_MAX = 99;

/**
 * @typedef {Object} ItemCarrinho
 * @property {string} id         Chave única (produto + variação escolhida).
 * @property {number} produtoId
 * @property {string} nome
 * @property {number} preco      Preço unitário no momento da inclusão.
 * @property {string} imagem
 * @property {Object<string,string>} opcoes  { "Tam": "G", "Cor": "Preto" }
 * @property {number} quantidade
 */

/** Mesma variação = mesma linha no carrinho. A chave garante isso. */
function gerarChave(produtoId, opcoes = {}) {
  const partes = Object.keys(opcoes)
    .sort()
    .map((chave) => `${chave}:${opcoes[chave]}`)
    .join('|');
  return partes ? `${produtoId}::${partes}` : `${produtoId}`;
}

/** Carrega o que estava salvo e passa a persistir toda mudança. */
export function iniciarCarrinho() {
  const salvo = storage.ler(CHAVE, []);
  store.set({ carrinho: Array.isArray(salvo) ? salvo : [] });
  store.subscribe((estado) => storage.gravar(CHAVE, estado.carrinho));
}

export function adicionarItem(produto, opcoes = {}, quantidade = 1) {
  const id = gerarChave(produto.id, opcoes);
  const carrinho = [...store.get().carrinho];
  const existente = carrinho.find((item) => item.id === id);

  if (existente) {
    existente.quantidade = Math.min(QTD_MAX, existente.quantidade + quantidade);
  } else {
    carrinho.push({
      id,
      produtoId: produto.id,
      nome: produto.nome,
      preco: Number(produto.preco) || 0,
      imagem: produto.imagem,
      opcoes,
      quantidade: Math.min(QTD_MAX, Math.max(1, quantidade)),
    });
  }

  store.set({ carrinho });
}

export function definirQuantidade(id, quantidade) {
  const valor = Math.floor(Number(quantidade));
  if (!Number.isFinite(valor) || valor <= 0) return removerItem(id);

  const carrinho = store.get().carrinho.map((item) =>
    item.id === id ? { ...item, quantidade: Math.min(QTD_MAX, valor) } : item
  );
  store.set({ carrinho });
}

export function alterarQuantidade(id, delta) {
  const item = store.get().carrinho.find((i) => i.id === id);
  if (item) definirQuantidade(id, item.quantidade + delta);
}

/**
 * Remove e devolve o item junto com a posição que ele ocupava, para que a
 * tela possa oferecer "Desfazer" sem bagunçar a ordem (Heurística 3).
 * @returns {{item: ItemCarrinho, indice: number}|null}
 */
export function removerItem(id) {
  const carrinho = store.get().carrinho;
  const indice = carrinho.findIndex((item) => item.id === id);
  if (indice === -1) return null;

  const item = carrinho[indice];
  store.set({ carrinho: carrinho.filter((i) => i.id !== id) });
  return { item, indice };
}

/** Desfaz a remoção, recolocando o item exatamente onde estava. */
export function restaurarItem(item, indice = -1) {
  const carrinho = [...store.get().carrinho];
  if (carrinho.some((i) => i.id === item.id)) return;

  if (indice >= 0 && indice <= carrinho.length) carrinho.splice(indice, 0, item);
  else carrinho.push(item);

  store.set({ carrinho });
}

/**
 * Confere o carrinho com a lista ATUAL de produtos da API:
 * - remove itens cujo produto foi excluído ou desativado, ou cuja opção
 *   escolhida (ex.: sabor) não existe mais no produto;
 * - atualiza nome, preço e imagem a partir do backend (o preço salvo no
 *   navegador nunca é usado sozinho);
 * - descarta quantidades inválidas e limita ao máximo permitido.
 * @param {Array} produtos  Lista vinda de GET /api/produtos.
 * @returns {{removidos: string[], atualizados: string[]}} Nomes afetados, para avisar o cliente.
 */
export function sincronizarComCatalogo(produtos = []) {
  const porId = new Map(produtos.map((p) => [Number(p.id), p]));
  const removidos = [];
  const atualizados = [];
  const carrinho = [];

  store.get().carrinho.forEach((item) => {
    const produto = porId.get(Number(item.produtoId));
    const quantidade = Math.floor(Number(item.quantidade));

    if (!produto || !produto.ativo || !Number.isFinite(quantidade) || quantidade <= 0
        || !opcoesValidas(item.opcoes, produto.opcoes)) {
      removidos.push(item.nome);
      return;
    }

    const preco = Number(produto.preco) || 0;
    if (preco !== item.preco || produto.nome !== item.nome) atualizados.push(produto.nome);

    carrinho.push({
      ...item,
      nome: produto.nome,
      preco,
      imagem: produto.imagem,
      quantidade: Math.min(QTD_MAX, quantidade),
    });
  });

  if (JSON.stringify(carrinho) !== JSON.stringify(store.get().carrinho)) store.set({ carrinho });
  return { removidos, atualizados };
}

/**
 * Mesma regra do backend: exatamente um valor existente para cada variação
 * do produto, e nenhuma variação a mais.
 */
export function opcoesValidas(escolhas = {}, grupos = []) {
  const nomes = Object.keys(escolhas ?? {});
  const lista = grupos ?? [];
  return nomes.length === lista.length
    && lista.every((grupo) => grupo.valores.includes(escolhas[grupo.nome]));
}

export function limparCarrinho() {
  store.set({ carrinho: [] });
}

export const estaVazio = () => store.get().carrinho.length === 0;

export const totalItens = () =>
  store.get().carrinho.reduce((soma, item) => soma + item.quantidade, 0);

/**
 * Calcula subtotal, taxa de entrega e total.
 * A taxa vem das configurações e não é cobrada com o carrinho vazio.
 */
export function calcularTotais() {
  const { carrinho, config } = store.get();
  const subtotal = carrinho.reduce((soma, item) => soma + item.preco * item.quantidade, 0);
  const taxa = carrinho.length ? Number(config?.taxaEntrega) || 0 : 0;

  return {
    subtotal: arredondar(subtotal),
    taxa: arredondar(taxa),
    total: arredondar(subtotal + taxa),
  };
}

/** Evita o clássico 0.1 + 0.2 = 0.30000000000000004. */
const arredondar = (valor) => Math.round((valor + Number.EPSILON) * 100) / 100;
