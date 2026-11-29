/**
 * configuracoes.js — número de WhatsApp, saudação, taxa e formas de
 * pagamento/entrega. Tudo que muda o texto do pedido está aqui.
 */

import { $, escapar } from '../utils/dom.js';
import { paraNumero, somenteDigitos } from '../utils/format.js';
import { store } from '../state/store.js';
import * as api from '../api/mockApi.js';
import { montarPainel } from './painel.js';
import { confirmar } from '../ui/modal.js';
import { toastSucesso, toastErro } from '../ui/toast.js';
import { montarMensagem } from '../modules/mensagemWhatsapp.js';
import { iniciarDados } from '../modules/bootstrapDados.js';

/** Pedido fictício usado só para mostrar como a mensagem vai ficar. */
const PEDIDO_EXEMPLO = {
  cliente: {
    nome: 'Felipe',
    telefone: '(11) 99999-9999',
    pagamento: 'A definir',
    entrega: 'A definir',
  },
  itens: [
    { quantidade: 2, nome: 'Camiseta Básica Preta', preco: 59.9, opcoes: { Tam: 'G' } },
    { quantidade: 1, nome: 'Calça Jeans Slim', preco: 120.0, opcoes: { Tam: '42' } },
    { quantidade: 1, nome: 'Meia Cano Curto Branca', preco: 15.0, opcoes: {} },
  ],
};

export function renderizarConfiguracoes(container) {
  const area = montarPainel(container, 'configuracoes');
  const config = store.get().config ?? {};

  area.innerHTML = `
    <form id="formConfig">
      <section class="cartao">
        <header class="cartao__cabecalho">
          <div>
            <h2 class="cartao__titulo">Checkout no WhatsApp</h2>
            <p class="cartao__descricao">Destino do pedido e abertura da mensagem.</p>
          </div>
        </header>
        <div class="cartao__corpo">
          <div class="grade-form grade-form--2">
            <div class="campo">
              <label class="campo__rotulo" for="cfWhatsapp">Número de destino *</label>
              <input class="entrada" id="cfWhatsapp" name="whatsapp" inputmode="numeric"
                     maxlength="15" placeholder="5511999999999"
                     value="${escapar(config.whatsapp ?? '')}" required />
              <span class="campo__dica">DDI + DDD + número, só dígitos. Ex.: 55 11 99999-9999 → 5511999999999</span>
            </div>

            <div class="campo">
              <label class="campo__rotulo" for="cfTaxa">Taxa de entrega (R$)</label>
              <input class="entrada" id="cfTaxa" name="taxaEntrega" inputmode="decimal"
                     placeholder="10,00" value="${String(config.taxaEntrega ?? 0).replace('.', ',')}" />
              <span class="campo__dica">Use 0 para não cobrar taxa.</span>
            </div>

            <div class="campo col-cheia">
              <label class="campo__rotulo" for="cfSaudacao">Frase de saudação</label>
              <textarea class="area-texto" id="cfSaudacao" name="saudacao"
                        maxlength="160">${escapar(config.saudacao ?? '')}</textarea>
              <span class="campo__dica">Primeira linha da mensagem. Deixe vazio para começar direto no pedido.</span>
            </div>
          </div>
        </div>
      </section>

      <section class="cartao">
        <header class="cartao__cabecalho">
          <div>
            <h2 class="cartao__titulo">Opções do pedido</h2>
            <p class="cartao__descricao">Uma opção por linha — viram os seletores do checkout.</p>
          </div>
        </header>
        <div class="cartao__corpo">
          <div class="grade-form grade-form--2">
            <div class="campo">
              <label class="campo__rotulo" for="cfPagamento">Formas de pagamento</label>
              <textarea class="area-texto" id="cfPagamento" name="formasPagamento"
                        rows="5">${escapar((config.formasPagamento ?? []).join('\n'))}</textarea>
            </div>
            <div class="campo">
              <label class="campo__rotulo" for="cfEntrega">Formas de entrega</label>
              <textarea class="area-texto" id="cfEntrega" name="formasEntrega"
                        rows="5">${escapar((config.formasEntrega ?? []).join('\n'))}</textarea>
            </div>
          </div>
        </div>
      </section>

      <section class="cartao">
        <header class="cartao__cabecalho">
          <div>
            <h2 class="cartao__titulo">Prévia da mensagem</h2>
            <p class="cartao__descricao">Pedido de exemplo, atualizado conforme você digita.</p>
          </div>
        </header>
        <div class="cartao__corpo">
          <pre class="previa-mensagem" id="cfPrevia" aria-live="polite"></pre>
        </div>
      </section>

      <div style="display:flex; gap:.5rem; flex-wrap:wrap">
        <button class="botao botao--primario" type="submit">Salvar configurações</button>
        <button class="botao botao--contorno" type="button" id="btnRestaurar">
          Restaurar dados de fábrica
        </button>
      </div>
    </form>
  `;

  const formulario = $('#formConfig', area);
  const previa = $('#cfPrevia', area);

  $('#cfWhatsapp', area).addEventListener('input', (e) => {
    e.target.value = somenteDigitos(e.target.value);
  });

  formulario.addEventListener('input', atualizarPrevia);
  atualizarPrevia();

  formulario.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = coletar();

    if (somenteDigitos(payload.whatsapp).length < 10) {
      toastErro('Informe o WhatsApp com DDI e DDD.');
      return;
    }

    try {
      const nova = await api.salvarConfiguracoes(payload);
      store.set({ config: nova });
      toastSucesso('Configurações salvas.');
    } catch (erro) {
      toastErro(erro.message);
    }
  });

  $('#btnRestaurar', area).addEventListener('click', async () => {
    const ok = await confirmar({
      titulo: 'Restaurar dados de fábrica',
      mensagem: 'As configurações da loja voltam ao estado inicial. O cardápio não é alterado. Continuar?',
      textoConfirmar: 'Restaurar',
    });
    if (!ok) return;

    await api.restaurarPadrao();
    await iniciarDados();
    toastSucesso('Dados restaurados.');
    renderizarConfiguracoes(container);
  });

  // ------------------------------------------------------------- helpers

  function coletar() {
    const dados = Object.fromEntries(new FormData(formulario).entries());
    const linhas = (texto) =>
      String(texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

    return {
      whatsapp: somenteDigitos(dados.whatsapp),
      taxaEntrega: paraNumero(dados.taxaEntrega),
      saudacao: String(dados.saudacao ?? '').trim(),
      formasPagamento: linhas(dados.formasPagamento).length
        ? linhas(dados.formasPagamento) : ['A definir'],
      formasEntrega: linhas(dados.formasEntrega).length
        ? linhas(dados.formasEntrega) : ['A definir'],
    };
  }

  function atualizarPrevia() {
    const parcial = coletar();
    const subtotal = PEDIDO_EXEMPLO.itens.reduce((s, i) => s + i.preco * i.quantidade, 0);

    previa.textContent = montarMensagem({
      cliente: PEDIDO_EXEMPLO.cliente,
      itens: PEDIDO_EXEMPLO.itens,
      totais: {
        subtotal,
        taxa: parcial.taxaEntrega,
        total: subtotal + parcial.taxaEntrega,
      },
      config: { saudacao: parcial.saudacao },
    });
  }
}
