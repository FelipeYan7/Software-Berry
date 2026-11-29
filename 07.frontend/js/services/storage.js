/**
 * storage.js — wrapper tolerante a falhas sobre localStorage/sessionStorage.
 *
 * Navegação anônima, cookies bloqueados e cota cheia fazem o localStorage
 * lançar exceção. Aqui tudo é encapsulado para que a aplicação nunca quebre
 * por causa de persistência — no pior caso ela roda só em memória.
 */

const PREFIXO = 'catalogo:';

function areaSegura(persistente) {
  try {
    return persistente ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function ler(chave, padrao = null, persistente = true) {
  const area = areaSegura(persistente);
  if (!area) return padrao;
  try {
    const bruto = area.getItem(PREFIXO + chave);
    return bruto === null ? padrao : JSON.parse(bruto);
  } catch {
    return padrao;
  }
}

export function gravar(chave, valor, persistente = true) {
  const area = areaSegura(persistente);
  if (!area) return false;
  try {
    area.setItem(PREFIXO + chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

export function remover(chave, persistente = true) {
  const area = areaSegura(persistente);
  if (!area) return;
  try {
    area.removeItem(PREFIXO + chave);
  } catch {
    /* silencioso de propósito */
  }
}
