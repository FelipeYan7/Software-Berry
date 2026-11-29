/**
 * pedido.js — como o pedido chega no WhatsApp.
 *
 * Número de destino, saudação, taxa de entrega e as opções que o cliente
 * escolhe no checkout. A prévia mostra o texto final enquanto você digita
 * (Heurística 1), e o número é validado na hora (Heurística 5).
 */

import { $ } from '../utils/dom.js';
import { paraNumero, somenteDigitos, formatarTelefone } from '../utils/format.js';
import { store } from '../state/store.js';
import * as api from '../api/mockApi.js';
import { montarPainel, cartao, barraDeAlteracoes, ligarAjudaContextual, carimboDeSalvamento } from './painel.js';
import { registrarGuarda, removerGuarda } from '../modules/guardaSaida.js';
import { confirmar } from '../ui/modal.js';
import { toastSucesso, toastErro } from '../ui/toast.js';
import { montarMensagem } from '../modules/mensagemWhatsapp.js';
import { iniciarDados } from '../modules/bootstrapDados.js';

/** Pedido fictício usado só para mostrar como a mensagem vai ficar. */
const PEDIDO_EXEMPLO = {
  cliente: {
    nome: 'Felipe',
    telefone: '(11) 99999-9999',
    pagamento: 'Pix',
    entrega: 'Entrega (delivery)',
  },
  itens: [
    { quantidade: 6, nome: 'Brigadeiro Gourmet', preco: 4.5, opcoes: { Sabor: 'Nozes' } },
    { quantidade: 1, nome: 'Bolo de Pote', preco: 18.9, opcoes: { Sabor: 'Prestígio' } },
    { quantidade: 2, nome: 'Bem-Casado', preco: 6.5, opcoes: {} },
  ],
};

export function renderizarPedido(container) {
  const area = montarPainel(container, 'pedido');
  const salvo = { ...(store.get().config ?? {}) };
  let rascunho = recortar(salvo);

  area.innerHTML = `
    ${cartao({
      titulo: 'Para onde vai o pedido',
      descricao: 'O botão “Finalizar Pedido” abre o WhatsApp deste número, com o texto pronto.',
      ajuda: 'Escreva o número com o código do país e o DDD, só números: 55 + 11 + 999999999. O sistema limpa parênteses e traços sozinho.',
      corpo: `
        <form class="grade-form grade-form--2" id="formPedido" novalidate>
          <div class="campo">
            <label class="campo__rotulo" for="cfWhatsapp">Número do WhatsApp *</label>
            <input class="entrada" id="cfWhatsapp" name="whatsapp" inputmode="numeric"
                   maxlength="15" placeholder="5511999999999" aria-describedby="erro-whatsapp" />
            <span class="campo__erro" id="erro-whatsapp" data-erro="whatsapp" hidden></span>
            <span class="campo__dica" id="dicaWhatsapp"></span>
          </div>

          <div class="campo">
            <label class="campo__rotulo" for="cfTaxa">Taxa de entrega</label>
            <div class="entrada-prefixo">
              <span class="entrada-prefixo__rotulo">R$</span>
              <input class="entrada" id="cfTaxa" name="taxaEntrega" inputmode="decimal" placeholder="10,00" />
            </div>
            <span class="campo__dica">Use 0 para não cobrar taxa.</span>
          </div>

          <div class="campo col-cheia">
            <label class="campo__rotulo" for="cfSaudacao">Frase de abertura</label>
            <textarea class="area-texto" id="cfSaudacao" name="saudacao" rows="2" maxlength="160"></textarea>
            <span class="campo__dica">Primeira linha da mensagem. Deixe vazio para começar direto no pedido.</span>
          </div>
        </form>
      `,
    })}

    ${cartao({
      titulo: 'Opções do checkout',
      descricao: 'Uma opção por linha. Viram os seletores que o cliente escolhe antes de enviar.',
      ajuda: 'A primeira linha costuma ser “A definir”, para o cliente que prefere combinar no WhatsApp. Se apagar tudo, o sistema volta a usar “A definir” sozinho.',
      corpo: `
        <form class="grade-form grade-form--2" id="formOpcoes">
          <div class="campo">
            <label class="campo__rotulo" for="cfPagamento">Formas de pagamento</label>
            <textarea class="area-texto" id="cfPagamento" name="formasPagamento" rows="5"></textarea>
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="cfEntrega">Formas de entrega</label>
            <textarea class="area-texto" id="cfEntrega" name="formasEntrega" rows="5"></textarea>
          </div>
        </form>
      `,
    })}

    ${cartao({
      titulo: 'Prévia da mensagem',
      descricao: 'Pedido de exemplo, com os seus textos. É exatamente o que chega no seu WhatsApp.',
      corpo: '<pre class="previa-mensagem" id="cfPrevia" aria-live="polite"></pre>',
    })}

    <div class="painel__rodape-acoes">
      <p class="painel__carimbo" id="carimboPedido"></p>
      <button class="botao botao--contorno" type="button" id="btnRestaurar">
        Restaurar dados de exemplo
      </button>
    </div>
  `;

  ligarAjudaContextual(area);

  const formPedido = $('#formPedido', area);
  const formOpcoes = $('#formOpcoes', area);
  const campoWhats = $('#cfWhatsapp', area);
  const barra = barraDeAlteracoes({ aoSalvar: salvar, aoDescartar: descartar });

  campoWhats.addEventListener('input', () => {
    const cursorNoFim = campoWhats.selectionStart === campoWhats.value.length;
    campoWhats.value = somenteDigitos(campoWhats.value);
    if (cursorNoFim) campoWhats.setSelectionRange(campoWhats.value.length, campoWhats.value.length);
  });

  [formPedido, formOpcoes].forEach((form) => {
    form.addEventListener('input', () => { coletar(); sincronizar(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); salvar(); });
  });

  $('#btnRestaurar', area).addEventListener('click', async () => {
    const ok = await confirmar({
      titulo: 'Restaurar dados de exemplo',
      mensagem: 'As configurações da loja voltam ao estado inicial. O cardápio não é alterado.',
      textoConfirmar: 'Restaurar tudo',
    });
    if (!ok) return;

    await api.restaurarPadrao();
    await iniciarDados();
    removerGuarda();
    toastSucesso('Dados de exemplo restaurados.');
    renderizarPedido(container);
  });

  registrarGuarda({
    temAlteracoes: () => sujo(),
    aoDescartar: () => {},
    titulo: 'Configurações não salvas',
    mensagem: 'As mudanças do pedido ainda não foram salvas. Sair agora descarta tudo.',
  });

  preencher();
  sincronizar();

  // -------------------------------------------------------------- lógica

  function recortar(origem) {
    return {
      whatsapp: origem.whatsapp ?? '',
      taxaEntrega: Number(origem.taxaEntrega) || 0,
      saudacao: origem.saudacao ?? '',
      formasPagamento: [...(origem.formasPagamento ?? [])],
      formasEntrega: [...(origem.formasEntrega ?? [])],
    };
  }

  function linhas(texto) {
    return String(texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  }

  function preencher() {
    campoWhats.value = rascunho.whatsapp;
    $('#cfTaxa', area).value = rascunho.taxaEntrega.toFixed(2).replace('.', ',');
    $('#cfSaudacao', area).value = rascunho.saudacao;
    $('#cfPagamento', area).value = rascunho.formasPagamento.join('\n');
    $('#cfEntrega', area).value = rascunho.formasEntrega.join('\n');
  }

  function coletar() {
    rascunho = {
      whatsapp: somenteDigitos(campoWhats.value),
      taxaEntrega: paraNumero($('#cfTaxa', area).value),
      saudacao: $('#cfSaudacao', area).value.trim(),
      formasPagamento: linhas($('#cfPagamento', area).value),
      formasEntrega: linhas($('#cfEntrega', area).value),
    };
  }

  function sujo() {
    return JSON.stringify(rascunho) !== JSON.stringify(recortar(salvo));
  }

  function validarNumero() {
    const digitos = rascunho.whatsapp;
    const alvo = $('[data-erro="whatsapp"]', area);
    const dica = $('#dicaWhatsapp', area);

    let mensagem = null;
    if (digitos.length === 0) mensagem = 'Informe o número que vai receber os pedidos.';
    else if (digitos.length < 12) mensagem = 'Faltam dígitos. Use país + DDD + número (ex.: 5511999999999).';
    else if (digitos.length > 13) mensagem = 'Número longo demais. Confira o código do país.';

    alvo.textContent = mensagem ?? '';
    alvo.hidden = !mensagem;
    campoWhats.setAttribute('aria-invalid', mensagem ? 'true' : 'false');
    campoWhats.classList.toggle('entrada--erro', Boolean(mensagem));

    dica.textContent = mensagem
      ? 'Formato esperado: 55 + DDD + número.'
      : `Vai enviar para: +${digitos.slice(0, 2)} ${formatarTelefone(digitos.slice(2))}`;

    return !mensagem;
  }

  function sincronizar() {
    validarNumero();

    const subtotal = PEDIDO_EXEMPLO.itens.reduce((s, i) => s + i.preco * i.quantidade, 0);
    $('#cfPrevia', area).textContent = montarMensagem({
      cliente: PEDIDO_EXEMPLO.cliente,
      itens: PEDIDO_EXEMPLO.itens,
      totais: {
        subtotal,
        taxa: rascunho.taxaEntrega,
        total: subtotal + rascunho.taxaEntrega,
      },
      config: { saudacao: rascunho.saudacao },
    });

    barra.alternar(sujo());
  }

  async function salvar() {
    coletar();
    if (!validarNumero()) {
      toastErro('Confira o número do WhatsApp antes de salvar.');
      campoWhats.focus();
      return;
    }

    const payload = {
      ...rascunho,
      formasPagamento: rascunho.formasPagamento.length ? rascunho.formasPagamento : ['A definir'],
      formasEntrega: rascunho.formasEntrega.length ? rascunho.formasEntrega : ['A definir'],
    };

    try {
      const nova = await api.salvarConfiguracoes(payload);
      Object.assign(salvo, nova);
      store.set({ config: nova });
      rascunho = recortar(nova);
      preencher();
      sincronizar();

      $('#carimboPedido', area).textContent = carimboDeSalvamento();
      barra.esconder();
      toastSucesso('Configurações do pedido salvas.');
    } catch (erro) {
      toastErro(erro.message ?? 'Não foi possível salvar.');
    }
  }

  function descartar() {
    rascunho = recortar(salvo);
    preencher();
    sincronizar();
    toastSucesso('Alterações descartadas.');
  }
}

export function encerrarPedido() {
  removerGuarda();
}
