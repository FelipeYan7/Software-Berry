/**
 * checkout.js — modal de finalização e disparo do pedido no WhatsApp.
 *
 * Fluxo: confere o carrinho com a API → cliente preenche os dados → o pedido
 * é gravado no backend (status PENDENTE, valores calculados no servidor) →
 * abre o WhatsApp com a mensagem pronta → pergunta se o envio foi concluído.
 * O carrinho só é esvaziado depois dessa confirmação: abrir o WhatsApp não
 * garante que a mensagem foi enviada.
 */

import { criar, $, escapar } from '../utils/dom.js';
import { formatarMoeda, formatarTelefone, telefoneValido, whatsappLojaValido } from '../utils/format.js';
import { store } from '../state/store.js';
import * as storage from '../services/storage.js';
import { criarPedido, listarProdutos } from '../api/mockApi.js';
import { abrirModal, confirmar } from '../ui/modal.js';
import { toast, toastAviso, toastErro, toastSucesso } from '../ui/toast.js';
import { calcularTotais, limparCarrinho, estaVazio, sincronizarComCatalogo } from './carrinho.js';
import { montarMensagem, montarUrlWhatsapp } from './mensagemWhatsapp.js';

const CHAVE_CLIENTE = 'cliente';
/**
 * Chave de idempotência do carrinho: { chave } (UUID, sem dados pessoais).
 * Reenviar com a mesma chave ATUALIZA o pedido pendente em vez de duplicar.
 * Fica no localStorage para sobreviver a recarregamentos; apagada quando o
 * cliente confirma que enviou.
 */
const CHAVE_CHECKOUT = 'checkout-em-andamento';
/**
 * Rascunho do formulário (nome, telefone, pagamento, entrega, observação) no
 * sessionStorage: sobrevive a "Voltar" e à abertura do WhatsApp, mas some ao
 * fechar a aba. Apagado ao confirmar o envio ou esvaziar o carrinho.
 */
const CHAVE_RASCUNHO = 'checkout-rascunho';
const SESSAO = false; // storage.js: false = sessionStorage

const checkoutEmAndamento = () => storage.ler(CHAVE_CHECKOUT, null) ?? {};
const guardarCheckout = ({ chave }) => storage.gravar(CHAVE_CHECKOUT, { chave });

const rascunho = () => storage.ler(CHAVE_RASCUNHO, null, SESSAO) ?? {};
const guardarRascunho = (dados) => storage.gravar(CHAVE_RASCUNHO, dados, SESSAO);

// Versões anteriores guardavam a observação junto da chave no localStorage: remove.
if (checkoutEmAndamento().observacao !== undefined) guardarCheckout(checkoutEmAndamento());

/**
 * Cancelamento explícito (esvaziar o carrinho): apaga os dados pessoais do
 * rascunho e devolve uma cópia, para o "Desfazer" poder restaurá-los.
 * A chave de idempotência é preservada.
 */
export function descartarRascunhoCheckout() {
  const anterior = rascunho();
  storage.remover(CHAVE_RASCUNHO, SESSAO);
  return anterior;
}

export const restaurarRascunhoCheckout = (anterior) => guardarRascunho(anterior);

/** UUID v4. randomUUID exige HTTPS ou localhost; o fallback cobre os demais casos. */
function novaChave() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function opcoesSelect(lista = [], selecionado = '') {
  return lista
    .map((v) => `<option value="${escapar(v)}"${v === selecionado ? ' selected' : ''}>${escapar(v)}</option>`)
    .join('');
}

/**
 * Confere o carrinho com os produtos do backend e avisa o cliente do que mudou.
 * @param {Array} [produtos] Lista já carregada; sem ela, busca na API.
 */
export async function sincronizarCarrinho(produtos) {
  const lista = produtos ?? (await listarProdutos());
  if (!produtos) store.set({ produtos: lista });

  const resultado = sincronizarComCatalogo(lista);
  if (resultado.removidos.length) {
    toastAviso(`Saiu do carrinho por não estar mais disponível: ${resultado.removidos.join(', ')}.`);
  }
  if (resultado.atualizados.length) {
    toastAviso(`Preço ou nome atualizado pela loja: ${resultado.atualizados.join(', ')}.`);
  }
  return resultado;
}

let abrindo = false;

export async function abrirCheckout() {
  if (abrindo) return;
  if (estaVazio()) {
    toastErro('Seu carrinho está vazio.');
    return;
  }

  // Preços e disponibilidade SEMPRE conferidos no backend antes de montar o pedido.
  abrindo = true;
  try {
    await sincronizarCarrinho();
  } catch {
    toastErro('Não foi possível confirmar os produtos com a loja agora. Tente novamente.');
    return;
  } finally {
    abrindo = false;
  }
  if (estaVazio()) {
    toastErro('Os itens do seu carrinho não estão mais disponíveis.');
    return;
  }

  const { config } = store.get();
  // O que o cliente já digitou nesta aba tem prioridade sobre o da compra anterior.
  const salvo = { ...storage.ler(CHAVE_CLIENTE, {}), ...rascunho() };

  const formulario = criar('form', { class: 'grade-form grade-form--2', id: 'formCheckout', novalidate: true });
  formulario.innerHTML = `
    <div class="campo">
      <label class="campo__rotulo" for="ckNome">Seu nome *</label>
      <input class="entrada" id="ckNome" name="nome" type="text" autocomplete="name"
             maxlength="60" placeholder="Ex.: Felipe" value="${escapar(salvo.nome ?? '')}" required />
      <span class="campo__erro" data-erro="nome" hidden></span>
    </div>

    <div class="campo">
      <label class="campo__rotulo" for="ckTelefone">Seu telefone *</label>
      <input class="entrada" id="ckTelefone" name="telefone" type="tel" inputmode="numeric"
             autocomplete="tel" maxlength="15" placeholder="(11) 99999-9999"
             value="${escapar(salvo.telefone ?? '')}" required />
      <span class="campo__erro" data-erro="telefone" hidden></span>
    </div>

    <div class="campo">
      <label class="campo__rotulo" for="ckPagamento">Forma de pagamento</label>
      <select class="selecao" id="ckPagamento" name="pagamento">
        ${opcoesSelect(config?.formasPagamento, salvo.pagamento)}
      </select>
    </div>

    <div class="campo">
      <label class="campo__rotulo" for="ckEntrega">Forma de entrega</label>
      <select class="selecao" id="ckEntrega" name="entrega">
        ${opcoesSelect(config?.formasEntrega, salvo.entrega)}
      </select>
    </div>

    <div class="campo col-cheia">
      <label class="campo__rotulo" for="ckObs">Observações (opcional)</label>
      <textarea class="area-texto" id="ckObs" name="observacao" maxlength="300"
                placeholder="Endereço, ponto de referência, troco...">${escapar(salvo.observacao ?? '')}</textarea>
    </div>

    <div class="campo col-cheia">
      <span class="campo__rotulo">Prévia da mensagem</span>
      <pre class="previa-mensagem" id="ckPrevia" aria-live="polite"></pre>
      <span class="campo__dica">É exatamente este texto que será aberto no WhatsApp.</span>
    </div>

    <div class="campo col-cheia" id="ckAlternativa" hidden>
      <span class="campo__dica" role="alert">
        O navegador bloqueou a nova aba. Seus itens continuam no carrinho — use o link abaixo.
      </span>
      <a class="botao botao--sucesso" id="ckLinkWhatsapp" target="_blank" rel="noopener noreferrer">
        Abrir WhatsApp
      </a>
    </div>
  `;

  const { fechar, caixa } = abrirModal({
    titulo: 'Finalizar pedido',
    corpo: formulario,
    acoes: [
      { texto: 'Voltar', classe: 'botao botao--contorno', aoClicar: (f) => f() },
      { texto: 'Enviar no WhatsApp', classe: 'botao botao--sucesso', aoClicar: () => enviar() },
    ],
  });

  let enviando = false; // evita pedido duplicado com cliques repetidos
  const campoTelefone = $('#ckTelefone', caixa);
  const previa = $('#ckPrevia', caixa);

  // Máscara progressiva do telefone.
  campoTelefone.addEventListener('input', () => {
    campoTelefone.value = formatarTelefone(campoTelefone.value);
    atualizarPrevia();
  });

  // Tudo o que é digitado vai para o rascunho da aba: "Voltar" não perde nada.
  const guardarDigitado = () => guardarRascunho(coletar());

  formulario.addEventListener('input', atualizarPrevia);
  formulario.addEventListener('change', atualizarPrevia);
  formulario.addEventListener('input', guardarDigitado);
  formulario.addEventListener('change', guardarDigitado);
  formulario.addEventListener('submit', (e) => { e.preventDefault(); enviar(); });

  atualizarPrevia();

  // ------------------------------------------------------------- helpers

  function coletar() {
    const dados = Object.fromEntries(new FormData(formulario).entries());
    return {
      nome: String(dados.nome ?? '').trim(),
      telefone: String(dados.telefone ?? '').trim(),
      pagamento: dados.pagamento || 'A definir',
      entrega: dados.entrega || 'A definir',
      observacao: String(dados.observacao ?? '').trim(),
    };
  }

  function atualizarPrevia() {
    const cliente = coletar();
    previa.textContent = montarMensagem({
      cliente: {
        ...cliente,
        nome: cliente.nome || '(seu nome)',
        telefone: cliente.telefone || '(seu telefone)',
      },
      itens: store.get().carrinho,
      totais: calcularTotais(),
      config: store.get().config ?? {},
    });
  }

  function mostrarErro(campo, mensagem) {
    const alvo = caixa.querySelector(`[data-erro="${campo}"]`);
    const entrada = caixa.querySelector(`[name="${campo}"]`);
    if (alvo) {
      alvo.textContent = mensagem ?? '';
      alvo.hidden = !mensagem;
    }
    entrada?.setAttribute('aria-invalid', mensagem ? 'true' : 'false');
  }

  async function enviar() {
    if (enviando) return;
    const cliente = coletar();
    let valido = true;

    if (cliente.nome.length < 2) {
      mostrarErro('nome', 'Informe seu nome.');
      valido = false;
    } else mostrarErro('nome', null);

    if (!telefoneValido(cliente.telefone)) {
      mostrarErro('telefone', 'Informe um telefone com DDD.');
      valido = false;
    } else mostrarErro('telefone', null);

    if (!valido) {
      caixa.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    const configAtual = store.get().config ?? {};
    if (!whatsappLojaValido(configAtual.whatsapp)) {
      toastErro('O WhatsApp da loja ainda não foi configurado. Fale com a loja pelo "Fale conosco".');
      return;
    }

    // Guarda nome/telefone para a próxima compra (nada sensível).
    storage.gravar(CHAVE_CLIENTE, {
      nome: cliente.nome,
      telefone: cliente.telefone,
      pagamento: cliente.pagamento,
      entrega: cliente.entrega,
    });

    // A aba é aberta JÁ no clique, antes de qualquer await: depois de esperar
    // a API o navegador trataria a abertura como pop-up e a bloquearia.
    // Sem 'noopener' na chamada: com ele o navegador devolve SEMPRE null.
    const janela = window.open('', '_blank');
    if (janela) {
      janela.opener = null; // mesma proteção do noopener (ainda é about:blank)
      janela.document.title = 'Preparando seu pedido...';
      janela.document.body.textContent = 'Registrando seu pedido, aguarde...';
    }

    enviando = true;
    let pedido;
    try {
      pedido = await registrarPedido(cliente);
    } catch (erro) {
      janela?.close();
      toastErro(erro.message);
      // 409/400: produto ou opção mudou na loja — o carrinho é conferido de novo.
      if (erro.status === 409 || erro.status === 400) {
        const mudou = await sincronizarCarrinho().catch(() => null);
        // 409 sem mudança no carrinho = o pedido desta chave já está com a loja
        // (confirmado/cancelado). O próximo envio passa a ser um pedido novo.
        if (erro.status === 409 && mudou && !mudou.removidos.length && !mudou.atualizados.length) {
          guardarCheckout({ chave: null });
        }
        if (estaVazio()) fechar();
        else atualizarPrevia();
      }
      return; // carrinho intacto
    } finally {
      enviando = false;
    }

    // A mensagem usa os valores CALCULADOS PELO BACKEND, não os do navegador.
    const mensagem = montarMensagem({
      cliente,
      itens: pedido.itens.map((item) => ({
        quantidade: item.quantidade,
        nome: item.nomeProduto,
        preco: Number(item.valorUnitario),
        opcoes: item.opcoes ?? '',
      })),
      totais: {
        subtotal: Number(pedido.subtotal),
        taxa: Number(pedido.taxaEntrega),
        total: Number(pedido.total),
      },
      config: configAtual,
      numeroPedido: pedido.id,
    });
    const url = montarUrlWhatsapp(configAtual.whatsapp, mensagem);

    if (Number(pedido.total) !== calcularTotais().total) {
      toastAviso(`Valores conferidos pela loja. Total do pedido: ${formatarMoeda(pedido.total)}.`);
    }

    if (!janela) {
      mostrarAlternativa(url, pedido.id);
      return; // carrinho intacto
    }
    janela.location.href = url;

    fechar();
    confirmarEnvio(pedido.id);
  }

  /**
   * Grava o pedido no backend com a chave deste carrinho. Se o cliente voltar
   * sem enviar ("Ainda não") e tentar de novo — mesmo mudando itens ou dados —,
   * o backend ATUALIZA o mesmo pedido pendente em vez de criar um duplicado.
   */
  async function registrarPedido(cliente) {
    const chave = checkoutEmAndamento().chave ?? novaChave();
    guardarCheckout({ chave });
    return criarPedido({ cliente, itens: store.get().carrinho, chaveCheckout: chave });
  }

  /** Pop-up bloqueado: oferece um link (clique direto nunca é bloqueado). */
  function mostrarAlternativa(url, numeroPedido) {
    const alternativa = $('#ckAlternativa', caixa);
    const link = $('#ckLinkWhatsapp', caixa);
    link.href = url;
    alternativa.hidden = false;
    link.focus();
    link.addEventListener('click', () => { fechar(); confirmarEnvio(numeroPedido); }, { once: true });
  }
}

/**
 * Abrir o WhatsApp não garante o envio: só o cliente sabe se tocou em
 * "Enviar". O pedido fica PENDENTE no backend e o carrinho só é esvaziado
 * com a confirmação do cliente.
 */
async function confirmarEnvio(numeroPedido) {
  toast(`Pedido nº ${numeroPedido} registrado. Conclua o envio no WhatsApp.`);

  const enviou = await confirmar({
    titulo: 'Você enviou o pedido?',
    mensagem:
      `Seu pedido nº ${numeroPedido} foi registrado, mas só chega à loja depois que você ` +
      'toca em "Enviar" no WhatsApp. Se ainda não enviou, seus itens continuam guardados no carrinho.',
    textoConfirmar: 'Sim, enviei',
    textoCancelar: 'Ainda não',
    perigo: false,
  });

  if (enviou) {
    storage.remover(CHAVE_CHECKOUT);           // próximo carrinho = pedido novo
    storage.remover(CHAVE_RASCUNHO, SESSAO);   // dados pessoais do rascunho apagados
    limparCarrinho();
    toastSucesso('Obrigado! Seu carrinho foi esvaziado.');
  } else {
    toast('Tudo certo: seus itens continuam no carrinho.');
  }
}

// Reexporta para quem só precisa do texto (ex.: prévia no painel admin).
export { montarMensagem, montarUrlWhatsapp };
