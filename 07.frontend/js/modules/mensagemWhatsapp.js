/**
 * mensagemWhatsapp.js — monta o texto do pedido e a URL do wa.me.
 *
 * Função pura: entra dado, sai string. Isso deixa o formato fácil de ajustar
 * e de testar (ver js/dev/testes.js) sem mexer em tela nenhuma.
 *
 * Formato gerado (o "*" do WhatsApp deixa o trecho em negrito):
 *
 *   Olá! Gostaria de fazer o pedido abaixo 👋
 *
 *   📋 *DETALHES DO PEDIDO*
 *
 *   • Nome: Felipe
 *   • Telefone: (11) 99999-9999
 *
 *   🛒 *ITENS DO CARRINHO*
 *
 *   • 2x Camiseta Básica Preta (Tam: G) - R$ 59,90 cada
 *   • 1x Calça Jeans Slim (Tam: 42) - R$ 120,00 cada
 *   • 1x Meia Cano Curto Branca - R$ 15,00 cada
 *
 *   💰 *VALORES*
 *
 *   • Subtotal: R$ 254,80
 *   • Taxa de entrega: R$ 10,00
 *   • Total: R$ 264,80
 *
 *   *Pagamento/Entrega:*
 *
 *   • Forma de Pagamento: A definir
 *   • Forma de Entrega: A definir
 */

import { formatarMoeda, somenteDigitos } from '../utils/format.js';

const MARCADOR = '•';

/**
 * "Tam: G, Cor: Preto" — o que vai entre parênteses no item.
 * Aceita o objeto do carrinho ({Tam: 'G'}) ou o texto já descrito pelo backend.
 */
export function descreverOpcoes(opcoes = {}) {
  if (typeof opcoes === 'string') return opcoes;
  return Object.entries(opcoes ?? {})
    .map(([nome, valor]) => `${nome}: ${valor}`)
    .join(', ');
}

/**
 * @param {Object} dados
 * @param {{nome:string,telefone:string,pagamento:string,entrega:string,observacao?:string}} dados.cliente
 * @param {Array}  dados.itens     Itens do carrinho.
 * @param {{subtotal:number,taxa:number,total:number}} dados.totais
 * @param {Object} dados.config    Configurações da loja (saudação etc.).
 * @param {number} [dados.numeroPedido] Número gravado no backend (identifica o pedido para a loja).
 * @returns {string} Mensagem pronta, com quebras de linha reais.
 */
export function montarMensagem({ cliente, itens, totais, config = {}, numeroPedido }) {
  const linhas = [];

  const saudacao = String(config.saudacao ?? '').trim();
  if (saudacao) {
    linhas.push(saudacao, '');
  }

  linhas.push('📋 *DETALHES DO PEDIDO*', '');
  if (numeroPedido) linhas.push(`${MARCADOR} Pedido nº ${numeroPedido}`);
  linhas.push(`${MARCADOR} Nome: ${cliente.nome}`);
  linhas.push(`${MARCADOR} Telefone: ${cliente.telefone}`);
  linhas.push('');

  linhas.push('🛒 *ITENS DO CARRINHO*', '');
  itens.forEach((item) => {
    const variacao = descreverOpcoes(item.opcoes);
    const sufixo = variacao ? ` (${variacao})` : '';
    linhas.push(
      `${MARCADOR} ${item.quantidade}x ${item.nome}${sufixo} - ${formatarMoeda(item.preco)} cada`
    );
  });
  linhas.push('');

  linhas.push('💰 *VALORES*', '');
  linhas.push(`${MARCADOR} Subtotal: ${formatarMoeda(totais.subtotal)}`);
  linhas.push(`${MARCADOR} Taxa de entrega: ${formatarMoeda(totais.taxa)}`);
  linhas.push(`${MARCADOR} Total: ${formatarMoeda(totais.total)}`);
  linhas.push('');

  linhas.push('*Pagamento/Entrega:*', '');
  linhas.push(`${MARCADOR} Forma de Pagamento: ${cliente.pagamento || 'A definir'}`);
  linhas.push(`${MARCADOR} Forma de Entrega: ${cliente.entrega || 'A definir'}`);

  const observacao = String(cliente.observacao ?? '').trim();
  if (observacao) {
    linhas.push('', '📝 *Observações:*', '', `${MARCADOR} ${observacao}`);
  }

  return linhas.join('\n');
}

/**
 * Monta a URL oficial do WhatsApp. O wa.me funciona igual no app e no Web.
 * @param {string} numero  DDI+DDD+número (a pontuação é removida aqui).
 * @param {string} mensagem
 */
export function montarUrlWhatsapp(numero, mensagem) {
  const destino = somenteDigitos(numero);
  return `https://wa.me/${destino}?text=${encodeURIComponent(mensagem)}`;
}
