/**
 * store.js — estado global minimalista com padrão observer.
 * ~30 linhas no lugar de Redux: qualquer módulo lê com get() e reage
 * com subscribe(). Sem framework, sem dependências.
 */

export function criarStore(estadoInicial = {}) {
  let estado = { ...estadoInicial };
  const ouvintes = new Set();

  return {
    /** Snapshot do estado atual (somente leitura por convenção). */
    get: () => estado,

    /** Aceita objeto parcial ou função (estadoAtual) => objetoParcial. */
    set(parcial) {
      const fatia = typeof parcial === 'function' ? parcial(estado) : parcial;
      estado = { ...estado, ...fatia };
      ouvintes.forEach((fn) => fn(estado));
    },

    /** Registra ouvinte e devolve a função de cancelamento. */
    subscribe(fn) {
      ouvintes.add(fn);
      return () => ouvintes.delete(fn);
    },
  };
}

export const store = criarStore({
  produtos: [],
  config: null,
  carrinho: [],
  carregando: true,
  erro: null,
  filtro: { texto: '', categoria: 'Todos' },
});
