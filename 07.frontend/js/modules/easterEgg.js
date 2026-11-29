/**
 * easterEgg.js — acesso oculto ao painel administrativo.
 *
 * REGRA: 5 cliques no ícone de mapa, com no máximo 2 segundos entre um
 * clique e o seguinte. Se o visitante demorar, o setTimeout zera o contador
 * e ele precisa começar de novo.
 *
 * Observação de segurança: isto é conveniência de navegação, NÃO é proteção.
 * Qualquer pessoa que abra o DevTools acha esse código. Quem protege o painel
 * é o backend — ver README, seção Segurança.
 */

const PADRAO = {
  cliquesNecessarios: 5,
  janelaMs: 2000,
};

/**
 * @param {HTMLElement} elemento  Ícone que recebe os cliques.
 * @param {Function}    aoAtivar  Callback disparado ao completar a sequência.
 * @param {Object}      [opcoes]  { cliquesNecessarios, janelaMs }
 * @returns {Function}  Função para remover o listener.
 */
export function iniciarEasterEgg(elemento, aoAtivar, opcoes = {}) {
  if (!elemento) return () => {};

  const { cliquesNecessarios, janelaMs } = { ...PADRAO, ...opcoes };

  let contador = 0;
  let temporizador = null;

  function zerar() {
    contador = 0;
    temporizador = null;
    elemento.removeAttribute('data-progresso');
  }

  function aoClicar(evento) {
    evento.preventDefault();

    contador += 1;

    // Cada clique cancela o timer anterior e abre uma nova janela de 2s.
    clearTimeout(temporizador);

    if (contador >= cliquesNecessarios) {
      zerar();
      aoAtivar();
      return;
    }

    // Feedback visual discreto: o ícone cresce conforme a sequência avança.
    elemento.setAttribute('data-progresso', String(contador));
    temporizador = setTimeout(zerar, janelaMs);
  }

  elemento.addEventListener('click', aoClicar);

  return () => {
    clearTimeout(temporizador);
    elemento.removeEventListener('click', aoClicar);
  };
}
