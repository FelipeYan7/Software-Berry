/**
 * modal.js — diálogo genérico reutilizado por variações de produto,
 * checkout, formulário de produto, ajuda e confirmações.
 *
 * Inclui armadilha de foco (focus trap): com o modal aberto, Tab circula
 * apenas dentro dele, e ao fechar o foco volta para quem abriu.
 */

import { $, $$, criar } from '../utils/dom.js';
import { empilhar, desempilhar } from './overlay.js';

const FOCAVEIS = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]:not([tabindex="-1"])',
].join(',');

let contador = 0;

/**
 * @param {Object}   opcoes
 * @param {string}   opcoes.titulo
 * @param {string}   [opcoes.subtitulo]
 * @param {Node|string} opcoes.corpo     Node pronto ou HTML seguro.
 * @param {Array}    [opcoes.acoes]      [{ texto, classe, aoClicar(fechar) }]
 * @param {Function} [opcoes.aoFechar]
 * @param {string}   [opcoes.tamanho]    'md' (padrão) | 'lg'
 * @returns {{ fechar: Function, caixa: HTMLElement }}
 */
export function abrirModal({ titulo, subtitulo, corpo, acoes = [], aoFechar, tamanho = 'md' }) {
  const id = `modal-${++contador}`;
  const raiz = $('#raizModal');

  const elCorpo = criar('div', { class: 'modal__corpo' });
  if (corpo instanceof Node) elCorpo.append(corpo);
  else elCorpo.innerHTML = corpo ?? '';

  const btnFechar = criar('button', {
    class: 'botao botao--fantasma botao--icone',
    type: 'button',
    'aria-label': 'Fechar',
    html: '&times;',
  });

  const caixa = criar('div', { class: `modal__caixa modal__caixa--${tamanho}`, role: 'document' }, [
    criar('header', { class: 'modal__cabecalho' }, [
      criar('div', { class: 'modal__titulos' }, [
        criar('h2', { class: 'modal__titulo', id: `${id}-titulo`, texto: titulo }),
        subtitulo ? criar('p', { class: 'modal__subtitulo', texto: subtitulo }) : null,
      ]),
      btnFechar,
    ]),
    elCorpo,
  ]);

  const modal = criar('div', {
    class: 'modal',
    id,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': `${id}-titulo`,
  }, [caixa]);

  const elementoAnterior = document.activeElement;

  function fechar() {
    modal.removeEventListener('keydown', prenderFoco);
    modal.remove();
    desempilhar();
    aoFechar?.();
    if (elementoAnterior instanceof HTMLElement && elementoAnterior.isConnected) {
      elementoAnterior.focus();
    }
  }

  function prenderFoco(evento) {
    if (evento.key !== 'Tab') return;
    const focaveis = $$(FOCAVEIS, caixa).filter((el) => el.offsetParent !== null || el === btnFechar);
    if (!focaveis.length) return;

    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];

    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }

  btnFechar.addEventListener('click', fechar);
  modal.addEventListener('keydown', prenderFoco);

  if (acoes.length) {
    const rodape = criar('footer', { class: 'modal__rodape' });
    acoes.forEach(({ texto, classe = 'botao botao--contorno', aoClicar }) => {
      rodape.append(
        criar('button', {
          class: classe,
          type: 'button',
          texto,
          onclick: () => aoClicar?.(fechar),
        })
      );
    });
    caixa.append(rodape);
  }

  raiz.append(modal);
  empilhar(fechar);

  // Foco no primeiro campo (ou no botão fechar) para acessibilidade.
  const primeiroCampo = caixa.querySelector('input, select, textarea');
  (primeiroCampo || btnFechar).focus();

  return { fechar, caixa };
}

/** Confirmação sem window.confirm — mantém o visual e o foco do sistema. */
export function confirmar({
  titulo = 'Confirmar',
  mensagem,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  perigo = true,
}) {
  return new Promise((resolve) => {
    let respondido = false;

    abrirModal({
      titulo,
      corpo: criar('p', { texto: mensagem }),
      aoFechar: () => { if (!respondido) resolve(false); },
      acoes: [
        {
          texto: textoCancelar,
          classe: 'botao botao--contorno',
          aoClicar: (fechar) => { respondido = true; resolve(false); fechar(); },
        },
        {
          texto: textoConfirmar,
          classe: `botao ${perigo ? 'botao--perigo' : 'botao--primario'}`,
          aoClicar: (fechar) => { respondido = true; resolve(true); fechar(); },
        },
      ],
    });
  });
}
