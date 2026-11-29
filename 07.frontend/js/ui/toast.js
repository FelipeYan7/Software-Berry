/**
 * toast.js — notificações curtas (Heurística 1: visibilidade do estado).
 *
 * Aceita uma ação opcional — é o que permite o "Desfazer" depois de remover
 * um item ou excluir um produto (Heurística 3: saída de emergência).
 */

import { $, criar } from '../utils/dom.js';

const DURACAO_PADRAO = 3000;
const DURACAO_COM_ACAO = 6000;

/**
 * @param {string} mensagem
 * @param {Object} [opcoes]
 * @param {'neutro'|'sucesso'|'erro'|'aviso'} [opcoes.tipo]
 * @param {{texto:string, aoClicar:Function}} [opcoes.acao]
 * @param {number} [opcoes.duracao]
 * @returns {Function} fecha o toast manualmente
 */
export function toast(mensagem, opcoes = {}) {
  const { tipo = 'neutro', acao = null, duracao } = opcoes;
  const raiz = $('#raizToast');
  if (!raiz) return () => {};

  const el = criar('div', { class: `toast toast--${tipo}` }, [
    criar('span', { class: 'toast__texto', texto: mensagem }),
  ]);

  let temporizador;

  const fechar = () => {
    clearTimeout(temporizador);
    if (!el.isConnected) return;
    el.classList.add('toast--saindo');
    el.addEventListener('animationend', () => el.remove(), { once: true });
  };

  if (acao) {
    el.append(
      criar('button', {
        class: 'toast__acao',
        type: 'button',
        texto: acao.texto,
        onclick: () => { acao.aoClicar(); fechar(); },
      })
    );
  }

  raiz.append(el);
  temporizador = setTimeout(fechar, duracao ?? (acao ? DURACAO_COM_ACAO : DURACAO_PADRAO));

  return fechar;
}

export const toastSucesso = (m, opcoes = {}) => toast(m, { ...opcoes, tipo: 'sucesso' });
export const toastErro = (m, opcoes = {}) => toast(m, { ...opcoes, tipo: 'erro' });
export const toastAviso = (m, opcoes = {}) => toast(m, { ...opcoes, tipo: 'aviso' });
