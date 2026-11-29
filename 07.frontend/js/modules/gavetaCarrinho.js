/**
 * gavetaCarrinho.js — camada visual do carrinho (sidebar deslizante).
 * Ouve o store e se redesenha sozinha a cada mudança.
 *
 * Heurística 3 (controle e liberdade): remover um item mostra "Desfazer",
 * o botão de diminuir trava em 1 (para não sumir sem querer) e existe
 * "Continuar escolhendo" além do X.
 */

import { $, criar, delegar, escapar } from '../utils/dom.js';
import { formatarMoeda } from '../utils/format.js';
import { store } from '../state/store.js';
import { empilhar, desempilhar } from '../ui/overlay.js';
import { confirmar } from '../ui/modal.js';
import {
  alterarQuantidade, removerItem, restaurarItem, limparCarrinho,
  calcularTotais, totalItens,
} from './carrinho.js';
import { abrirCheckout, descartarRascunhoCheckout, restaurarRascunhoCheckout } from './checkout.js';
import { descreverOpcoes } from './mensagemWhatsapp.js';
import { toastSucesso } from '../ui/toast.js';

let aberta = false;
let quantidadeAnterior = null;

export function iniciarGavetaCarrinho() {
  const lista = $('#listaCarrinho');

  $('#btnAbrirCarrinho')?.addEventListener('click', abrirGaveta);
  $('#btnBarraCarrinho')?.addEventListener('click', abrirGaveta);
  $('#btnFecharCarrinho')?.addEventListener('click', fecharGaveta);
  $('#btnContinuarComprando')?.addEventListener('click', fecharGaveta);
  $('#btnFinalizarPedido')?.addEventListener('click', abrirCheckout);

  $('#btnLimparCarrinho')?.addEventListener('click', async () => {
    const anterior = [...store.get().carrinho];
    const ok = await confirmar({
      titulo: 'Esvaziar carrinho',
      mensagem: 'Todos os itens saem do carrinho. Você ainda poderá desfazer logo depois.',
      textoConfirmar: 'Esvaziar',
    });
    if (!ok) return;

    // Cancelamento explícito: os dados pessoais do checkout também saem.
    const rascunhoAnterior = descartarRascunhoCheckout();
    limparCarrinho();
    toastSucesso('Carrinho esvaziado.', {
      acao: {
        texto: 'Desfazer',
        aoClicar: () => {
          store.set({ carrinho: anterior });
          restaurarRascunhoCheckout(rascunhoAnterior);
        },
      },
    });
  });

  // Um único listener cobre todos os botões dos itens (delegação).
  delegar(lista, 'click', '[data-acao]', (_e, botao) => {
    const { acao, id } = botao.dataset;

    if (acao === 'mais') alterarQuantidade(id, 1);
    if (acao === 'menos') alterarQuantidade(id, -1);

    if (acao === 'remover') {
      const removido = removerItem(id);
      if (!removido) return;
      toastSucesso(`“${removido.item.nome}” saiu do carrinho.`, {
        acao: {
          texto: 'Desfazer',
          aoClicar: () => restaurarItem(removido.item, removido.indice),
        },
      });
    }
  });

  delegar(lista, 'click', '[data-ir-catalogo]', () => fecharGaveta());

  store.subscribe(renderizar);
  renderizar();
}

export function abrirGaveta() {
  if (aberta) return;
  aberta = true;
  $('#gavetaCarrinho')?.setAttribute('aria-hidden', 'false');
  $('#btnAbrirCarrinho')?.setAttribute('aria-expanded', 'true');
  empilhar(fecharGaveta);
  $('#btnFecharCarrinho')?.focus();
}

export function fecharGaveta() {
  if (!aberta) return;
  aberta = false;
  $('#gavetaCarrinho')?.setAttribute('aria-hidden', 'true');
  $('#btnAbrirCarrinho')?.setAttribute('aria-expanded', 'false');
  desempilhar();
  $('#btnAbrirCarrinho')?.focus();
}

function renderizar() {
  const lista = $('#listaCarrinho');
  const rodape = $('#rodapeCarrinho');
  const selo = $('#contadorCarrinho');
  const resumoGatilho = $('#resumoGatilho');
  if (!lista) return;

  const { carrinho } = store.get();
  const quantidade = totalItens();

  if (selo) {
    // Pulsa só quando a quantidade AUMENTA depois da abertura (resposta ao "Adicionar").
    if (quantidadeAnterior !== null && quantidade > quantidadeAnterior) {
      selo.classList.remove('selo-contador--pulso');
      void selo.offsetWidth; // reinicia a animação
      selo.classList.add('selo-contador--pulso');
    }
    selo.textContent = quantidade;
    selo.hidden = quantidade === 0;
  }

  quantidadeAnterior = quantidade;
  atualizarBarra(quantidade);

  // Rótulo acessível do botão do carrinho conta o que há dentro (H1).
  if (resumoGatilho) {
    resumoGatilho.textContent = quantidade
      ? `Carrinho com ${quantidade} ${quantidade === 1 ? 'item' : 'itens'}`
      : 'Carrinho vazio';
  }

  if (!carrinho.length) {
    lista.replaceChildren(
      criar('div', { class: 'estado-vazio' }, [
        criar('span', { class: 'estado-vazio__icone', texto: '🧁' }),
        criar('p', { class: 'estado-vazio__titulo', texto: 'Seu carrinho está vazio' }),
        criar('p', { texto: 'Escolha os docinhos no cardápio para montar seu pedido.' }),
        criar('button', {
          class: 'botao botao--primario',
          type: 'button',
          texto: 'Ver o cardápio',
          'data-ir-catalogo': true,
        }),
      ])
    );
    if (rodape) rodape.hidden = true;
    return;
  }

  lista.innerHTML = carrinho.map(linhaItem).join('');
  if (rodape) rodape.hidden = false;

  const totais = calcularTotais();
  $('#resumoSubtotal').textContent = formatarMoeda(totais.subtotal);
  $('#resumoTaxa').textContent = formatarMoeda(totais.taxa);
  $('#resumoTotal').textContent = formatarMoeda(totais.total);
}

/** Barra fixa do celular: quantidade + total e atalho para o carrinho. */
function atualizarBarra(quantidade) {
  const barra = $('#barraCarrinho');
  if (!barra) return;
  barra.hidden = quantidade === 0;
  document.body.classList.toggle('com-barra-carrinho', quantidade > 0);
  if (!quantidade) return;
  $('#barraQuantidade').textContent = `${quantidade} ${quantidade === 1 ? 'item' : 'itens'}`;
  $('#barraTotal').textContent = formatarMoeda(calcularTotais().total);
}

function linhaItem(item) {
  const variacao = descreverOpcoes(item.opcoes);
  const subtotal = item.preco * item.quantidade;
  const noMinimo = item.quantidade <= 1;

  return `
    <article class="item-carrinho">
      <img class="item-carrinho__imagem" src="${escapar(item.imagem)}" alt=""
           onerror="this.src='assets/img/placeholder.svg'" />
      <div class="item-carrinho__conteudo">
        <div class="item-carrinho__topo">
          <div>
            <h3 class="item-carrinho__nome">${escapar(item.nome)}</h3>
            ${variacao ? `<p class="item-carrinho__variacao">${escapar(variacao)}</p>` : ''}
            <p class="item-carrinho__variacao">${formatarMoeda(item.preco)} cada</p>
          </div>
          <button class="item-carrinho__remover" type="button" data-acao="remover"
                  data-id="${escapar(item.id)}"
                  aria-label="Remover ${escapar(item.nome)} do carrinho"
                  title="Remover">&times;</button>
        </div>
        <div class="item-carrinho__linha">
          <div class="contador">
            <button class="contador__botao" type="button" data-acao="menos"
                    data-id="${escapar(item.id)}" ${noMinimo ? 'disabled' : ''}
                    aria-label="Diminuir quantidade de ${escapar(item.nome)}"
                    title="${noMinimo ? 'Use o X para remover' : 'Diminuir'}">−</button>
            <span class="contador__valor" aria-live="polite">${item.quantidade}</span>
            <button class="contador__botao" type="button" data-acao="mais"
                    data-id="${escapar(item.id)}"
                    aria-label="Aumentar quantidade de ${escapar(item.nome)}">+</button>
          </div>
          <span class="item-carrinho__subtotal">${formatarMoeda(subtotal)}</span>
        </div>
      </div>
    </article>
  `;
}
