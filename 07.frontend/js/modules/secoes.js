/**
 * secoes.js — regras das seções da página inicial, usadas pela loja e pelo painel.
 *
 * O backend guarda a lista na ordem escolhida. Aqui ela é normalizada: tipos
 * desconhecidos ou repetidos saem, os que faltam entram no fim (desligados) e
 * a seção de produtos fica sempre ligada — a loja nunca fica sem cardápio.
 */

export const TIPOS_SECAO = {
  abertura: { nome: 'Abertura', descricao: 'Frase principal da loja e fotos em destaque.' },
  banners:  { nome: 'Banners', descricao: 'Imagens de promoção ou novidade, em carrossel.' },
  produtos: { nome: 'Produtos', descricao: 'O cardápio com busca e filtros. Sempre visível.' },
  sobre:    { nome: 'Sobre a loja', descricao: 'A apresentação da loja.' },
  contato:  { nome: 'Contato', descricao: 'Telefone, WhatsApp, redes sociais e endereço.' },
};

const TITULOS_PADRAO = { produtos: 'Cardápio', sobre: 'Sobre a loja', contato: 'Fale com a gente' };

/** Ordem de fábrica. Sobre e Contato começam desligadas para a loja continuar como era. */
export const SECOES_PADRAO = [
  { tipo: 'abertura', ativa: true },
  { tipo: 'banners', ativa: true },
  { tipo: 'produtos', ativa: true, titulo: 'Cardápio', layout: 'grade' },
  { tipo: 'sobre', ativa: false, titulo: 'Sobre a loja' },
  { tipo: 'contato', ativa: false, titulo: 'Fale com a gente' },
];

/** Lista completa e válida de seções, na ordem salva. */
export function normalizarSecoes(salvas) {
  const vistas = new Set();
  const lista = [];

  (Array.isArray(salvas) ? salvas : SECOES_PADRAO).forEach((secao) => {
    if (!secao || !TIPOS_SECAO[secao.tipo] || vistas.has(secao.tipo)) return;
    vistas.add(secao.tipo);
    lista.push({ ...secao, ativa: secao.tipo === 'produtos' ? true : secao.ativa !== false });
  });

  Object.keys(TIPOS_SECAO).forEach((tipo) => {
    if (!vistas.has(tipo)) lista.push({ tipo, ativa: tipo === 'produtos' });
  });

  return lista.map((secao) => ({
    ...secao,
    titulo: secao.titulo || TITULOS_PADRAO[secao.tipo] || '',
    descricao: secao.descricao || '',
    ...(secao.tipo === 'produtos' ? { layout: secao.layout === 'lista' ? 'lista' : 'grade' } : {}),
  }));
}

/** Banners que aparecem na loja: ligados e com imagem. */
export const bannersVisiveis = (banners) =>
  (Array.isArray(banners) ? banners : []).filter((b) => b?.ativo !== false && b?.imagem?.url);

/** Move o item da posição `de` para `de + passo`, sem sair da lista. */
export function mover(lista, de, passo) {
  const para = de + passo;
  if (para < 0 || para >= lista.length) return lista;
  const copia = [...lista];
  [copia[de], copia[para]] = [copia[para], copia[de]];
  return copia;
}
