/**
 * tema.js — motor de temas e cores.
 *
 * O admin escolhe um tema e, opcionalmente, uma cor principal própria.
 * Trocar só a --cor-primaria não basta: o hover, o tom suave (fundos de
 * selo/chip) e a COR DO TEXTO em cima do botão precisam acompanhar, senão
 * dá para escolher um amarelo claro e ficar com texto branco ilegível.
 *
 * Por isso este módulo calcula tudo a partir de um único hex e valida o
 * contraste pela fórmula da WCAG 2.1 — o painel mostra o resultado para o
 * admin (Heurística 1: visibilidade do estado; Heurística 5: prevenção de
 * erro antes de salvar).
 */

import * as storage from '../services/storage.js';

// amostras: [primária, fundo, superfície]; texto: cor do texto do tema (mesma de variables.css).
export const TEMAS = [
  { id: 'nan',       nome: 'Rosa Nan',   descricao: 'O tema da marca',      amostras: ['#bd4572', '#fff7fa', '#ffffff'], texto: '#3a1d28' },
  { id: 'claro',     nome: 'Neutro',     descricao: 'Roxo em fundo cinza',  amostras: ['#7c3aed', '#f6f7fb', '#ffffff'], texto: '#16182a' },
  { id: 'escuro',    nome: 'Escuro',     descricao: 'Para vitrine à noite', amostras: ['#f472a6', '#141013', '#1f1a20'], texto: '#f4eef2' },
  { id: 'chocolate', nome: 'Chocolate',  descricao: 'Caramelo e creme',     amostras: ['#96603a', '#fdf8f2', '#ffffff'], texto: '#2f1d10' },
  { id: 'menta',     nome: 'Menta',      descricao: 'Verde suave',          amostras: ['#14806b', '#f3fbf9', '#ffffff'], texto: '#0d2b25' },
];

const temaPorId = (id) => TEMAS.find((t) => t.id === id) ?? TEMAS[0];

/** Cor primária de fábrica de um tema (usada quando a loja não escolheu outra). */
export const corPrimariaDoTema = (id) => temaPorId(id).amostras[0];

/** Atalhos de cor oferecidos no painel, todos com contraste já conferido. */
export const PALETA_SUGERIDA = [
  { hex: '#bd4572', nome: 'Rosa Nan' },
  { hex: '#c2185b', nome: 'Framboesa' },
  { hex: '#e07a5f', nome: 'Doce de leite' },
  { hex: '#96603a', nome: 'Chocolate' },
  { hex: '#7c3aed', nome: 'Uva' },
  { hex: '#14806b', nome: 'Menta' },
  { hex: '#2563eb', nome: 'Azul' },
  { hex: '#b45309', nome: 'Caramelo' },
];

const CHAVE_PREFERENCIA = 'tema-preferido';
const TEMA_PADRAO = 'nan';

// ------------------------------------------------------- utilidades de cor

export const hexValido = (valor) => /^#?[0-9a-f]{6}$/i.test(String(valor ?? '').trim());

function paraRgb(hex) {
  const limpo = String(hex).replace('#', '');
  return [
    parseInt(limpo.slice(0, 2), 16),
    parseInt(limpo.slice(2, 4), 16),
    parseInt(limpo.slice(4, 6), 16),
  ];
}

const paraHex = ([r, g, b]) =>
  `#${[r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`;

/** Luminância relativa (WCAG 2.1). */
function luminancia(hex) {
  const [r, g, b] = paraRgb(hex).map((canal) => {
    const s = canal / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste entre duas cores: 1 (igual) a 21 (preto x branco). */
export function contraste(corA, corB) {
  const a = luminancia(corA);
  const b = luminancia(corB);
  const [maior, menor] = a > b ? [a, b] : [b, a];
  return (maior + 0.05) / (menor + 0.05);
}

/** Escolhe branco ou quase-preto — o que for mais legível sobre o fundo. */
export function textoLegivelSobre(fundo) {
  return contraste(fundo, '#ffffff') >= contraste(fundo, '#1a1016') ? '#ffffff' : '#1a1016';
}

/** Mistura duas cores; proporcao = 0 devolve a primeira, 1 devolve a segunda. */
export function misturar(corA, corB, proporcao) {
  const a = paraRgb(corA);
  const b = paraRgb(corB);
  return paraHex(a.map((canal, i) => canal + (b[i] - canal) * proporcao));
}

/** Classificação da WCAG, usada como aviso amigável no painel. */
export function avaliarContraste(fundo, texto) {
  const razao = contraste(fundo, texto);
  if (razao >= 7) return { razao, nivel: 'AAA', ok: true, recado: 'Contraste excelente' };
  if (razao >= 4.5) return { razao, nivel: 'AA', ok: true, recado: 'Contraste bom' };
  if (razao >= 3) return { razao, nivel: 'AA grande', ok: true, recado: 'Aceitável só em texto grande' };
  return { razao, nivel: 'Insuficiente', ok: false, recado: 'Contraste baixo — escolha um tom mais escuro' };
}

// ------------------------------------------------------------- aplicação

/**
 * Deriva a paleta completa a partir da cor escolhida.
 * @param {string} hex
 * @param {boolean} temaEscuro
 */
export function derivarPaleta(hex, temaEscuro = false) {
  const base = hex.startsWith('#') ? hex : `#${hex}`;
  return {
    primaria: base,
    hover: misturar(base, temaEscuro ? '#ffffff' : '#000000', 0.16),
    suave: misturar(base, temaEscuro ? '#1f1a20' : '#ffffff', temaEscuro ? 0.78 : 0.88),
    contraste: textoLegivelSobre(base),
  };
}

/**
 * Aplica tema e cor no documento.
 * @param {string} tema        id de TEMAS
 * @param {string} corPrimaria hex opcional que sobrescreve a cor do tema
 */
export function aplicarTema(tema = TEMA_PADRAO, corPrimaria = '') {
  const raiz = document.documentElement;
  const valido = TEMAS.some((t) => t.id === tema) ? tema : TEMA_PADRAO;

  raiz.setAttribute('data-tema', valido);
  corPersonalizada = hexValido(corPrimaria) ? corPrimaria : '';
  aplicarCorDeFundo();
  aplicarCorPrimaria(valido);

  atualizarIcone(valido);
  atualizarCorDaBarra();
}

let corPersonalizada = '';
const PROPRIEDADES_PRIMARIA = ['--cor-primaria', '--cor-primaria-hover', '--cor-primaria-suave',
  '--cor-primaria-contraste', '--cor-primaria-texto'];

/** Cor da marca escolhida pela loja, recalculada para o tema em uso (claro ou escuro). */
function aplicarCorPrimaria(tema) {
  const raiz = document.documentElement;
  if (!corPersonalizada) {
    PROPRIEDADES_PRIMARIA.forEach((prop) => raiz.style.removeProperty(prop));
    return;
  }
  const paleta = derivarPaleta(corPersonalizada, tema === 'escuro');
  raiz.style.setProperty('--cor-primaria', paleta.primaria);
  raiz.style.setProperty('--cor-primaria-hover', paleta.hover);
  raiz.style.setProperty('--cor-primaria-suave', paleta.suave);
  raiz.style.setProperty('--cor-primaria-contraste', paleta.contraste);
  raiz.style.setProperty('--cor-primaria-texto', corComoTexto(paleta.primaria, tema));
}

/**
 * A cor da marca usada como TEXTO precisa de contraste ≥ 4,5:1 sobre o fundo e
 * sobre os cartões do tema; se não tiver, é misturada aos poucos com a cor de
 * texto do tema até chegar lá (um amarelo claro vira um mostarda legível).
 */
export function corComoTexto(hex, tema = TEMA_PADRAO) {
  const { amostras: [, fundo, superficie], texto } = temaPorId(tema);
  const legivel = (cor) => Math.min(contraste(cor, fundo), contraste(cor, superficie)) >= 4.5;
  for (let passo = 0; passo <= 20; passo += 1) {
    const cor = misturar(hex, texto, passo / 20);
    if (legivel(cor)) return cor;
  }
  return texto;
}

// ---------------------------------------------------- identidade visual

/** Fontes do sistema (nenhum download): cada opção é uma pilha de fontes. */
export const FONTES = [
  { id: 'padrao',      nome: 'Padrão',      descricao: 'Limpa e firme' },
  { id: 'classica',    nome: 'Clássica',    descricao: 'Serifada, de confeitaria' },
  { id: 'moderna',     nome: 'Moderna',     descricao: 'Geométrica e leve' },
];
// "arredondada" foi removida: no Windows e no Android não havia fonte do sistema
// arredondada e ela ficava igual à Padrão. Configurações antigas com esse valor
// são tratadas como Padrão (aqui e no backend).
export const ESTILOS_BOTAO = [
  { id: 'arredondado', nome: 'Pílula' },
  { id: 'suave',       nome: 'Cantos suaves' },
  { id: 'reto',        nome: 'Reto' },
];
export const ESTILOS_CARD = [
  { id: 'plano',  nome: 'Sem moldura' },
  { id: 'borda',  nome: 'Com borda' },
  { id: 'sombra', nome: 'Com sombra' },
];

const valorDe = (lista, id) => (lista.some((item) => item.id === id) ? id : null);
let identidadeAtual = {};

/**
 * Aplica fonte, estilos, cor secundária, cor de fundo e favicon da loja.
 * A cor de fundo só vale se o texto do tema continuar legível sobre ela
 * (contraste mínimo 4,5:1); caso contrário, fica a do tema.
 */
export function aplicarIdentidade(identidade = {}) {
  identidadeAtual = identidade ?? {};
  const raiz = document.documentElement;
  const { fonte, estiloBotao, estiloCard, corSecundaria, favicon } = identidadeAtual;

  definirAtributo(raiz, 'data-fonte', valorDe(FONTES, fonte));
  definirAtributo(raiz, 'data-botao', valorDe(ESTILOS_BOTAO, estiloBotao));
  definirAtributo(raiz, 'data-card', valorDe(ESTILOS_CARD, estiloCard));

  if (hexValido(corSecundaria)) {
    raiz.style.setProperty('--cor-secundaria', corSecundaria);
    raiz.style.setProperty('--cor-secundaria-contraste', textoLegivelSobre(corSecundaria));
  } else {
    raiz.style.removeProperty('--cor-secundaria');
    raiz.style.removeProperty('--cor-secundaria-contraste');
  }

  aplicarCorDeFundo();

  const icone = document.querySelector('link[rel="icon"]');
  if (icone) {
    icone.href = favicon?.url || 'assets/img/favicon.svg';
    icone.type = favicon?.url ? '' : 'image/svg+xml';
  }
}

/** O texto do tema continua legível sobre a cor de fundo? (o painel mostra o aviso) */
export function fundoLegivel(corFundo, tema) {
  return hexValido(corFundo) && contraste(corFundo, temaPorId(tema).texto) >= 4.5;
}

function aplicarCorDeFundo() {
  const raiz = document.documentElement;
  ['--fundo', '--fundo-alt'].forEach((prop) => raiz.style.removeProperty(prop));
  const { corFundo } = identidadeAtual;
  const tema = raiz.getAttribute('data-tema');
  if (tema === 'escuro' || !fundoLegivel(corFundo, tema)) return;
  raiz.style.setProperty('--fundo', corFundo);
  raiz.style.setProperty('--fundo-alt', misturar(corFundo, '#000000', 0.04));
}

function definirAtributo(elemento, nome, valor) {
  if (valor) elemento.setAttribute(nome, valor);
  else elemento.removeAttribute(nome);
}

/** Cor primária que está valendo agora (do tema ou personalizada). */
export function corPrimariaAtual() {
  return getComputedStyle(document.documentElement)
    .getPropertyValue('--cor-primaria')
    .trim() || '#bd4572';
}

/** Alternância rápida claro/escuro do visitante (só muda a experiência dele). */
export function alternarClaroEscuro(temaDaLoja = TEMA_PADRAO) {
  const atual = document.documentElement.getAttribute('data-tema');
  const proximo = atual === 'escuro' ? temaDaLoja : 'escuro';

  document.documentElement.setAttribute('data-tema', proximo);
  aplicarCorDeFundo();   // no escuro, a cor de fundo da loja não vale
  aplicarCorPrimaria(proximo);
  storage.gravar(CHAVE_PREFERENCIA, proximo);
  atualizarIcone(proximo);
  atualizarCorDaBarra();
  return proximo;
}

export const preferenciaVisitante = () => storage.ler(CHAVE_PREFERENCIA, null);

/** Chamada quando o admin troca o tema: a escolha da loja volta a valer. */
export const limparPreferenciaVisitante = () => storage.remover(CHAVE_PREFERENCIA);

function atualizarIcone(tema) {
  const icone = document.getElementById('iconeTema');
  const botao = document.getElementById('btnAlternarTema');
  const escuro = tema === 'escuro';

  if (icone) icone.textContent = escuro ? '☀️' : '🌙';
  if (botao) {
    const rotulo = escuro ? 'Mudar para o tema claro' : 'Mudar para o tema escuro';
    botao.setAttribute('aria-label', rotulo);
    botao.setAttribute('title', rotulo);
  }
}

/** Mantém a barra do navegador no celular combinando com o tema. */
function atualizarCorDaBarra() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', corPrimariaAtual());
}
