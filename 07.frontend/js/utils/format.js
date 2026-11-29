/**
 * format.js — formatação e normalização de dados de exibição.
 */

const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
});

/**
 * 59.9 -> "R$ 59,90"
 * O Intl insere espaço NÃO separável (U+00A0) depois de "R$". Trocamos por
 * espaço comum para o texto do WhatsApp ficar previsível e fácil de comparar.
 */
export function formatarMoeda(valor) {
  const numero = Number(valor);
  return formatadorMoeda
    .format(Number.isFinite(numero) ? numero : 0)
    .replace(/ /g, ' ');
}

/** "R$ 1.234,56" | "1234,56" | 1234.56 -> 1234.56 */
export function paraNumero(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  const limpo = String(valor ?? '')
    .replace(/[^\d,.-]/g, '')
    .replace(/\.(?=\d{3}\b)/g, '')
    .replace(',', '.');
  const numero = parseFloat(limpo);
  return Number.isFinite(numero) ? numero : 0;
}

export const somenteDigitos = (valor) => String(valor ?? '').replace(/\D/g, '');

/** 11999999999 -> "(11) 99999-9999" */
export function formatarTelefone(valor) {
  const d = somenteDigitos(valor).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Telefone válido para checkout: DDD + 8 ou 9 dígitos. */
export const telefoneValido = (valor) => {
  const d = somenteDigitos(valor);
  return d.length === 10 || d.length === 11;
};

/**
 * WhatsApp da LOJA (destino do wa.me): país + DDD + número, 12 ou 13 dígitos.
 * Ex.: 5511999999999. Mesma regra da aba Pedido do painel e do backend.
 */
export const whatsappLojaValido = (valor) => /^\d{12,13}$/.test(String(valor ?? ''));

export function slugify(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/** Remove acentos e baixa a caixa — usado na busca do catálogo. */
export const normalizar = (texto) =>
  String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function debounce(fn, espera = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), espera);
  };
}
