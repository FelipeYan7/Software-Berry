/**
 * overlay.js — controla a cortina escura compartilhada por gaveta e modais.
 * Usa uma pilha: abrir o checkout por cima do carrinho não apaga a cortina,
 * e o ESC / clique fora sempre fecha apenas a camada do topo.
 */

import { $, travarScroll } from '../utils/dom.js';

const pilha = [];
let iniciado = false;

function elemento() {
  return $('#overlay');
}

function atualizar() {
  const el = elemento();
  if (!el) return;
  el.hidden = pilha.length === 0;
  travarScroll(pilha.length > 0);
}

function iniciar() {
  if (iniciado) return;
  iniciado = true;

  elemento()?.addEventListener('click', () => {
    pilha.at(-1)?.();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') pilha.at(-1)?.();
  });
}

/** Registra uma camada aberta e o que fazer quando pedirem para fechar. */
export function empilhar(aoFechar) {
  iniciar();
  pilha.push(aoFechar);
  atualizar();
}

/** Remove a camada do topo (chamado pelo próprio componente ao fechar). */
export function desempilhar() {
  pilha.pop();
  atualizar();
}
