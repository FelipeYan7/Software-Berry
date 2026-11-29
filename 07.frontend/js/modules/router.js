/**
 * router.js — roteador SPA por hash (#/), sem dependências e sem servidor
 * especial. Cada rota declara: qual função renderiza, se exige login e qual
 * área do layout usar (pública ou admin).
 *
 * Também integra a guarda de alterações não salvas (guardaSaida.js): se a
 * tela atual tem pendências, a navegação é segurada e o usuário decide.
 */

import { $ } from '../utils/dom.js';
import { temPendencias, descartarPendencias, removerGuarda, textoDoGuarda } from './guardaSaida.js';
import { abrirModal } from '../ui/modal.js';

const rotas = new Map();
let rotaAtual = null;
let caminhoAnterior = '/';
let restaurando = false;
let iniciado = false;

/**
 * @param {string} caminho   Ex.: '/', '/admin/produtos'
 * @param {Object} definicao { render(container), protegida?, area?, aoSair? }
 */
export function registrarRota(caminho, definicao) {
  rotas.set(caminho, { protegida: false, area: 'publica', ...definicao });
}

export function navegar(caminho, { substituir = false } = {}) {
  const destino = `#${caminho}`;
  if (window.location.hash === destino) return;
  if (substituir) window.location.replace(destino);
  else window.location.hash = destino;
}

export const caminhoAtual = () => (window.location.hash || '#/').slice(1) || '/';

/**
 * @param {Object} opcoes
 * @param {Function} opcoes.estaAutenticado  Guarda de rota.
 * @param {string}   opcoes.rotaLogin        Destino quando não autenticado.
 */
export function iniciarRouter({ estaAutenticado = () => true, rotaLogin = '/admin/login' } = {}) {
  if (iniciado) return;
  iniciado = true;

  window.addEventListener('hashchange', resolver);

  // Links internos com data-link não recarregam a página.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-link]');
    if (!link) return;
    e.preventDefault();
    navegar(link.getAttribute('href').replace(/^#/, ''));
  });

  // Rede de segurança do navegador (fechar aba / recarregar).
  window.addEventListener('beforeunload', (e) => {
    if (!temPendencias()) return;
    e.preventDefault();
    e.returnValue = '';
  });

  resolver();

  function resolver() {
    const caminho = caminhoAtual();

    // Voltamos a URL para segurar a navegação: não re-renderiza nada.
    if (restaurando) {
      restaurando = false;
      return;
    }

    if (temPendencias() && caminho !== caminhoAnterior) {
      const destino = caminho;
      restaurando = true;
      window.location.replace(`#${caminhoAnterior}`);
      perguntarAntesDeSair(destino);
      return;
    }

    const rota = rotas.get(caminho) ?? rotas.get('*');

    if (!rota) {
      navegar('/', { substituir: true });
      return;
    }

    if (rota.protegida && !estaAutenticado()) {
      navegar(rotaLogin, { substituir: true });
      return;
    }

    rotaAtual?.aoSair?.();
    removerGuarda();
    rotaAtual = rota;
    caminhoAnterior = caminho;

    document.body.dataset.area = rota.area;

    const container = $('#app');
    container.innerHTML = '';
    rota.render(container);

    window.scrollTo(0, 0);
    container.focus({ preventScroll: true });
  }
}

function perguntarAntesDeSair(destino) {
  const { titulo, mensagem } = textoDoGuarda();

  abrirModal({
    titulo,
    corpo: `<p>${mensagem}</p>`,
    acoes: [
      { texto: 'Continuar editando', classe: 'botao botao--contorno', aoClicar: (fechar) => fechar() },
      {
        texto: 'Sair sem salvar',
        classe: 'botao botao--perigo',
        aoClicar: (fechar) => {
          descartarPendencias();
          fechar();
          navegar(destino);
        },
      },
    ],
  });
}
