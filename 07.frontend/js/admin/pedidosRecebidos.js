/**
 * pedidosRecebidos.js — pedidos registrados no checkout e seu andamento.
 *
 * O pedido nasce PENDENTE: o cliente abriu o WhatsApp, mas a loja ainda não
 * confirmou que a mensagem chegou. A administradora avança o status:
 *   PENDENTE → CONFIRMADO → ENTREGUE   (ou CANCELADO antes da entrega)
 * As transições são validadas no backend; esta tela só mostra as possíveis.
 */

import { $, escapar } from '../utils/dom.js';
import { formatarMoeda, formatarTelefone } from '../utils/format.js';
import * as api from '../api/mockApi.js';
import { montarPainel, cartao } from './painel.js';
import { removerGuarda } from '../modules/guardaSaida.js';
import { confirmar } from '../ui/modal.js';
import { toastErro, toastSucesso } from '../ui/toast.js';

const STATUS = {
  PENDENTE: { rotulo: 'Pendente', classe: 'pilula--pendente' },
  CONFIRMADO: { rotulo: 'Confirmado', classe: 'pilula--confirmado' },
  ENTREGUE: { rotulo: 'Entregue', classe: 'pilula--ativo' },
  CANCELADO: { rotulo: 'Cancelado', classe: 'pilula--inativo' },
};

/** Mesmo ciclo de vida do backend (StatusPedido.java). */
const ACOES = {
  PENDENTE: [
    { status: 'CONFIRMADO', texto: 'Confirmar', classe: 'botao--primario' },
    { status: 'CANCELADO', texto: 'Cancelar', classe: 'botao--perigo-suave' },
  ],
  CONFIRMADO: [
    { status: 'ENTREGUE', texto: 'Marcar entregue', classe: 'botao--sucesso' },
    { status: 'CANCELADO', texto: 'Cancelar', classe: 'botao--perigo-suave' },
  ],
};

const FILTROS = {
  abertos: (p) => p.status === 'PENDENTE' || p.status === 'CONFIRMADO',
  PENDENTE: (p) => p.status === 'PENDENTE',
  CONFIRMADO: (p) => p.status === 'CONFIRMADO',
  ENTREGUE: (p) => p.status === 'ENTREGUE',
  CANCELADO: (p) => p.status === 'CANCELADO',
  todos: () => true,
};

let pedidos = [];

export async function renderizarPedidosRecebidos(container) {
  removerGuarda();
  const area = montarPainel(container, 'pedidos-recebidos');

  area.innerHTML = cartao({
    titulo: 'Pedidos recebidos',
    descricao: 'Registrados no checkout. "Pendente" = o cliente abriu o WhatsApp, mas a loja ainda não confirmou o recebimento.',
    ajuda: 'Confira a conversa no WhatsApp pelo número do pedido. Chegou? Clique em Confirmar. '
      + 'Depois da entrega, Marcar entregue. Se o cliente desistiu, Cancelar.',
    acoes: `
      <div class="tabela-ferramentas__filtros">
        <label class="sr-only" for="filtroPedidos">Filtrar pedidos por status</label>
        <select class="selecao selecao--compacta" id="filtroPedidos">
          <option value="abertos">Pendentes e confirmados</option>
          <option value="PENDENTE">Somente pendentes</option>
          <option value="CONFIRMADO">Somente confirmados</option>
          <option value="ENTREGUE">Entregues</option>
          <option value="CANCELADO">Cancelados</option>
          <option value="todos">Todos</option>
        </select>
        <button class="botao botao--contorno botao--pequeno" type="button" id="btnAtualizarPedidos">
          Atualizar
        </button>
      </div>
    `,
    corpo: `
      <p class="tabela-contagem" id="contagemPedidos" aria-live="polite">Carregando pedidos...</p>
      <div class="tabela-rolagem">
        <table class="tabela">
          <thead>
            <tr>
              <th scope="col">Nº / data</th>
              <th scope="col">Cliente</th>
              <th scope="col">Itens</th>
              <th scope="col">Total</th>
              <th scope="col">Status</th>
              <th scope="col">Ações</th>
            </tr>
          </thead>
          <tbody id="corpoPedidos"></tbody>
        </table>
      </div>
    `,
  });

  $('#filtroPedidos', area).addEventListener('change', () => pintar(area));
  $('#btnAtualizarPedidos', area).addEventListener('click', () => carregar(area));
  $('#corpoPedidos', area).addEventListener('click', (e) => {
    const botao = e.target.closest('[data-status]');
    if (botao) mudarStatus(area, Number(botao.dataset.id), botao.dataset.status);
  });

  await carregar(area);
}

async function carregar(area) {
  try {
    pedidos = await api.listarPedidos();
    pintar(area);
  } catch (erro) {
    $('#contagemPedidos', area).textContent = '';
    $('#corpoPedidos', area).innerHTML = `
      <tr><td colspan="6"><p class="alerta alerta--erro">${escapar(erro.message)}</p></td></tr>`;
  }
}

function pintar(area) {
  const filtro = FILTROS[$('#filtroPedidos', area).value] ?? FILTROS.todos;
  const visiveis = pedidos.filter(filtro);
  const pendentes = pedidos.filter((p) => p.status === 'PENDENTE').length;

  $('#contagemPedidos', area).textContent =
    `${visiveis.length} de ${pedidos.length} pedido(s) · ${pendentes} pendente(s)`;

  $('#corpoPedidos', area).innerHTML = visiveis.length
    ? visiveis.map(linha).join('')
    : `<tr><td colspan="6">
         <div class="estado-vazio estado-vazio--compacto">
           <span class="estado-vazio__icone" aria-hidden="true">🧾</span>
           <p class="estado-vazio__titulo">Nenhum pedido neste filtro</p>
         </div>
       </td></tr>`;
}

function linha(pedido) {
  const status = STATUS[pedido.status] ?? { rotulo: pedido.status, classe: 'pilula--inativo' };
  const data = new Date(pedido.dataPedido).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  const itens = pedido.itens
    .map((i) => `${i.quantidade}x ${i.nomeProduto}${i.opcoes ? ` (${i.opcoes})` : ''}`)
    .map(escapar)
    .join('<br>');
  const acoes = (ACOES[pedido.status] ?? [])
    .map((a) => `<button class="botao ${a.classe} botao--pequeno" type="button"
                         data-id="${pedido.id}" data-status="${a.status}">${a.texto}</button>`)
    .join('');

  return `
    <tr${pedido.status === 'CANCELADO' ? ' class="tabela__linha--inativa"' : ''}>
      <td class="tabela__principal">
        <span class="tabela__pilha">
          <span class="tabela__nome">nº ${pedido.id}</span>
          <span class="tabela__unidade">${escapar(data)}</span>
        </span>
      </td>
      <td data-rotulo="Cliente">
        <span class="tabela__pilha">
          <span class="tabela__nome">${escapar(pedido.nomeCliente)}</span>
          <span class="tabela__unidade">${escapar(formatarTelefone(pedido.telefoneCliente))}</span>
          <span class="tabela__unidade">
            ${escapar(pedido.formaPagamento ?? 'A definir')} · ${escapar(pedido.formaEntrega ?? 'A definir')}
          </span>
        </span>
      </td>
      <td data-rotulo="Itens">
        <span class="tabela__pilha">
          <span>${itens}</span>
          ${pedido.observacao ? `<span class="tabela__alergenicos">Obs.: ${escapar(pedido.observacao)}</span>` : ''}
        </span>
      </td>
      <td data-rotulo="Total">${formatarMoeda(pedido.total)}</td>
      <td data-rotulo="Status"><span class="pilula ${status.classe}">${escapar(status.rotulo)}</span></td>
      <td class="tabela__acoes"><span class="acoes-linha">${acoes || '—'}</span></td>
    </tr>
  `;
}

async function mudarStatus(area, id, novoStatus) {
  if (novoStatus === 'CANCELADO') {
    const ok = await confirmar({
      titulo: `Cancelar o pedido nº ${id}?`,
      mensagem: 'O pedido continua no histórico como cancelado. Esta ação não pode ser desfeita.',
      textoConfirmar: 'Cancelar pedido',
      textoCancelar: 'Voltar',
    });
    if (!ok) return;
  }

  try {
    const atualizado = await api.atualizarStatusPedido(id, novoStatus);
    pedidos = pedidos.map((p) => (p.id === id ? atualizado : p));
    pintar(area);
    toastSucesso(`Pedido nº ${id}: ${STATUS[atualizado.status]?.rotulo ?? atualizado.status}.`);
  } catch (erro) {
    toastErro(erro.message);
    await carregar(area); // mostra o estado real do servidor
  }
}
