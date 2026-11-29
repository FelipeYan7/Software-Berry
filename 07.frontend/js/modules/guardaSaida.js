/**
 * guardaSaida.js — impede perder alterações não salvas sem querer.
 *
 * Heurística 5 (prevenção de erros) e Heurística 3 (controle e liberdade):
 * em vez de descartar em silêncio quando o admin troca de aba, o sistema
 * pergunta — e a resposta "Descartar" devolve a tela ao estado salvo.
 *
 * A tela que tem formulário registra um guarda; o roteador consulta antes
 * de trocar de rota.
 */

let guarda = null;

/**
 * @param {Object} config
 * @param {Function} config.temAlteracoes  () => boolean
 * @param {Function} config.aoDescartar    Reverte prévias (ex.: tema aplicado)
 * @param {string}  [config.titulo]
 * @param {string}  [config.mensagem]
 */
export function registrarGuarda(config) {
  guarda = config;
}

export function removerGuarda() {
  guarda = null;
}

export function temPendencias() {
  try {
    return Boolean(guarda?.temAlteracoes?.());
  } catch {
    return false;
  }
}

export function descartarPendencias() {
  try {
    guarda?.aoDescartar?.();
  } finally {
    guarda = null;
  }
}

export function textoDoGuarda() {
  return {
    titulo: guarda?.titulo ?? 'Alterações não salvas',
    mensagem:
      guarda?.mensagem ??
      'Você mudou algumas coisas e ainda não salvou. Se sair agora, essas mudanças são perdidas.',
  };
}

// Fechar a aba ou recarregar com alterações pendentes: o navegador pergunta antes.
window.addEventListener('beforeunload', (e) => {
  if (!temPendencias()) return;
  e.preventDefault();
  e.returnValue = '';
});
