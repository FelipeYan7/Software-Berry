/**
 * main.js — ponto de entrada. Liga tudo e registra as rotas.
 *
 * Ordem: carrinho → layout fixo → dados → rotas.
 */

import { iniciarDados } from './modules/bootstrapDados.js';
import { iniciarLayoutPublico } from './modules/layoutPublico.js';
import { iniciarCarrinho } from './modules/carrinho.js';
import { iniciarGavetaCarrinho } from './modules/gavetaCarrinho.js';
import { sincronizarCarrinho } from './modules/checkout.js';
import { registrarRota, iniciarRouter, navegar } from './modules/router.js';
import { renderizarCatalogo, encerrarCatalogo } from './modules/catalogo.js';
import { renderizarLogin } from './admin/login.js';
import { renderizarProdutos } from './admin/produtos.js';
import { renderizarAparencia, encerrarAparencia } from './admin/aparencia.js';
import { renderizarMinhaLoja, encerrarMinhaLoja } from './admin/minhaLoja.js';
import { renderizarPedido, encerrarPedido } from './admin/pedido.js';
import { renderizarAtendimento, encerrarAtendimento } from './admin/atendimento.js';
import { renderizarAjuda } from './admin/ajuda.js';
import { renderizarPedidosRecebidos } from './admin/pedidosRecebidos.js';
import { estaAutenticado } from './admin/auth.js';
import { emModoPrevia, iniciarModoPrevia } from './modules/modoPrevia.js';

// ------------------------------------------------------------------ rotas

registrarRota('/', {
  area: 'publica',
  render: renderizarCatalogo,
  aoSair: encerrarCatalogo,
});

registrarRota('/admin/login', {
  area: 'admin',
  render: renderizarLogin,
});

registrarRota('/admin', {
  area: 'admin',
  protegida: true,
  render: () => navegar('/admin/produtos', { substituir: true }),
});

registrarRota('/admin/produtos', {
  area: 'admin',
  protegida: true,
  render: renderizarProdutos,
});

registrarRota('/admin/aparencia', {
  area: 'admin',
  protegida: true,
  render: renderizarAparencia,
  aoSair: encerrarAparencia,
});

registrarRota('/admin/loja', {
  area: 'admin',
  protegida: true,
  render: renderizarMinhaLoja,
  aoSair: encerrarMinhaLoja,
});

registrarRota('/admin/pedido', {
  area: 'admin',
  protegida: true,
  render: renderizarPedido,
  aoSair: encerrarPedido,
});

registrarRota('/admin/atendimento', {
  area: 'admin',
  protegida: true,
  render: renderizarAtendimento,
  aoSair: encerrarAtendimento,
});

registrarRota('/admin/pedidos-recebidos', {
  area: 'admin',
  protegida: true,
  render: renderizarPedidosRecebidos,
});

registrarRota('/admin/ajuda', {
  area: 'admin',
  protegida: true,
  render: renderizarAjuda,
});

// Qualquer rota desconhecida cai no catálogo.
registrarRota('*', {
  area: 'publica',
  render: renderizarCatalogo,
  aoSair: encerrarCatalogo,
});

// ---------------------------------------------------------------- arranque

/** Loja dentro da prévia do painel: só lê dados, sem carrinho e sem rotas. */
async function iniciarPrevia() {
  iniciarGavetaCarrinho();   // desenha o topo com o carrinho vazio (nada é lido nem salvo)
  iniciarLayoutPublico();
  try {
    await iniciarDados();
  } finally {
    renderizarCatalogo(document.getElementById('app'));
    iniciarModoPrevia();
  }
}

async function iniciar() {
  if (emModoPrevia()) {
    iniciarPrevia();
    return;
  }
  iniciarCarrinho();
  iniciarGavetaCarrinho();
  iniciarLayoutPublico();

  try {
    const { produtos } = await iniciarDados();
    // O carrinho fica salvo no navegador: confere com o catálogo atual da API.
    await sincronizarCarrinho(produtos);
  } catch {
    // O store já guardou o erro; o catálogo mostra o estado de falha.
  }

  iniciarRouter({ estaAutenticado, rotaLogin: '/admin/login' });

  // Abra a página com ?testes na URL para rodar as checagens no console.
  if (new URLSearchParams(window.location.search).has('testes')) {
    import('./dev/testes.js');
  }
}

document.addEventListener('DOMContentLoaded', iniciar);
