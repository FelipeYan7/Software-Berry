/**
 * modoPrevia.js — a loja pública rodando dentro da prévia do painel
 * (index.html?previa, num iframe do mesmo endereço).
 *
 * Recebe o RASCUNHO da configuração por postMessage e redesenha a página com
 * ele. Nada aqui grava: o rascunho vive só na memória do iframe, o carrinho
 * não é carregado nem salvo, e as ações de compra, links externos e o acesso
 * ao painel ficam desligados (mostram um aviso).
 */

import { $ } from '../utils/dom.js';
import { store } from '../state/store.js';
import { aplicarTema, aplicarIdentidade } from './tema.js';
import { completarImagensConfig } from '../api/mockApi.js';
import { renderizarCatalogo } from './catalogo.js';
import { toast } from '../ui/toast.js';

export const TIPO_MENSAGEM = 'berry-previa';

export const emModoPrevia = () => new URLSearchParams(window.location.search).has('previa');

/** Cliques que gravariam algo ou sairiam da prévia. */
const BLOQUEADOS = [
  '[data-adicionar]', '#btnAbrirCarrinho', '#btnBarraCarrinho', '#btnAlternarTema',
  '#btnAjuda', '#linkAjudaRodape', '#mapaSecreto', 'a[href]',
].join(',');

export function iniciarModoPrevia() {
  document.documentElement.classList.add('em-previa');

  document.addEventListener('click', (e) => {
    if (!e.target.closest(BLOQUEADOS)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    toast('Prévia: compras e links ficam desligados aqui.');
  }, true);

  window.addEventListener('message', (e) => {
    // Só o próprio painel (mesma origem) pode mandar o rascunho.
    if (e.origin !== window.location.origin || e.source !== window.parent) return;
    if (e.data?.tipo !== TIPO_MENSAGEM || !e.data.config) return;
    aplicarRascunho(e.data.config);
  });

  window.parent?.postMessage({ tipo: `${TIPO_MENSAGEM}-pronta` }, window.location.origin);
}

/** Redesenha a loja com o rascunho, mantendo a posição da rolagem. */
function aplicarRascunho(rascunho) {
  const config = completarImagensConfig(rascunho);
  const rolagem = window.scrollY;

  store.set({ config });
  aplicarTema(config.tema, config.corPrimaria);   // a preferência do visitante não vale aqui
  aplicarIdentidade(config.identidade);
  renderizarCatalogo($('#app'));

  window.scrollTo(0, rolagem);
}
