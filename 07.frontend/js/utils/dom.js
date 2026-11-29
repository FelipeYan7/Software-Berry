/**
 * dom.js — atalhos de manipulação do DOM.
 * Mantém o resto do código livre de document.querySelector espalhado.
 */

export const $ = (seletor, escopo = document) => escopo.querySelector(seletor);
export const $$ = (seletor, escopo = document) => Array.from(escopo.querySelectorAll(seletor));

/**
 * Escapa texto vindo de dados (API/admin) antes de injetar com innerHTML.
 * Barreira simples contra XSS refletido em conteúdo cadastrado.
 */
export function escapar(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Cria um elemento com atributos e filhos em uma linha. */
export function criar(tag, atributos = {}, filhos = []) {
  const el = document.createElement(tag);

  Object.entries(atributos).forEach(([chave, valor]) => {
    if (valor === null || valor === undefined || valor === false) return;
    if (chave === 'class') el.className = valor;
    else if (chave === 'html') el.innerHTML = valor;
    else if (chave === 'texto') el.textContent = valor;
    else if (chave.startsWith('on') && typeof valor === 'function') {
      el.addEventListener(chave.slice(2).toLowerCase(), valor);
    } else if (chave === 'dataset') {
      Object.assign(el.dataset, valor);
    } else {
      el.setAttribute(chave, valor === true ? '' : valor);
    }
  });

  (Array.isArray(filhos) ? filhos : [filhos]).forEach((filho) => {
    if (filho === null || filho === undefined) return;
    el.append(filho instanceof Node ? filho : document.createTextNode(filho));
  });

  return el;
}

/** Delegação de eventos: um listener no container atende N filhos. */
export function delegar(container, evento, seletor, manipulador) {
  container.addEventListener(evento, (e) => {
    const alvo = e.target.closest(seletor);
    if (alvo && container.contains(alvo)) manipulador(e, alvo);
  });
}

/** Trava/destrava o scroll do body quando abre gaveta ou modal. */
export function travarScroll(travar) {
  document.body.classList.toggle('sem-scroll', travar);
}
