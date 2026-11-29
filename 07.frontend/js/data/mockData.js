/**
 * mockData.js — DADOS FICTÍCIOS (semente) da Docinhos da Nan.
 *
 * =========================================================================
 * PONTO DE TROCA PARA O BACKEND
 * =========================================================================
 * Este arquivo existe apenas para alimentar o protótipo. Quando o backend
 * Java/Spring Boot estiver de pé, NADA aqui precisa ser reescrito: basta
 * trocar a implementação de js/api/mockApi.js por um cliente HTTP real.
 * O formato dos objetos abaixo é o contrato esperado do JSON da API.
 *
 * Produto  -> GET /api/produtos
 * Config   -> GET /api/configuracoes
 *
 * IMPORTANTE: nada aqui é fixo na interface. Nome da loja, cores, textos,
 * categorias, produtos, FAQ e contato são todos editáveis pelo painel.
 * =========================================================================
 */

/**
 * @typedef {Object} OpcaoProduto
 * @property {string} nome      Rótulo exibido e usado na mensagem (ex.: "Sabor").
 * @property {string[]} valores Valores disponíveis (ex.: ["Tradicional","Nozes"]).
 *
 * @typedef {Object} Produto
 * @property {number} id
 * @property {string} nome
 * @property {string} descricao
 * @property {number} preco        Em reais, com centavos (ex.: 3.5).
 * @property {string} unidade      Como o preço é cobrado: "unidade", "cento", "caixa"...
 * @property {string} categoria
 * @property {string} imagem
 * @property {string} alergenicos  Texto curto exibido no card (H2 e H10).
 * @property {boolean} ativo       Inativo não aparece no catálogo público.
 * @property {OpcaoProduto[]} opcoes
 */

import { SECOES_PADRAO } from '../modules/secoes.js';

/** @type {Produto[]} */
export const PRODUTOS_SEMENTE = [
  {
    id: 1,
    nome: 'Brigadeiro Gourmet',
    descricao: 'Chocolate belga 53%, ponto de colher e granulado crocante. O clássico da casa.',
    preco: 4.5,
    unidade: 'unidade',
    categoria: 'Chocolates',
    imagem: 'assets/img/produto-01.svg',
    alergenicos: 'Contém leite e soja.',
    ativo: true,
    opcoes: [{ nome: 'Sabor', valores: ['Tradicional', 'Meio amargo', 'Nozes', 'Ninho'] }],
  },
  {
    id: 2,
    nome: 'Beijinho',
    descricao: 'Leite condensado cozido no ponto com coco fresco e um cravo por cima.',
    preco: 4.0,
    unidade: 'unidade',
    categoria: 'Festa',
    imagem: 'assets/img/produto-02.svg',
    alergenicos: 'Contém leite e coco.',
    ativo: true,
    opcoes: [],
  },
  {
    id: 3,
    nome: 'Caixa Especial 12 Doces',
    descricao: 'Caixa montada com fita, ideal para presente. Você escolhe a combinação.',
    preco: 68.0,
    unidade: 'caixa',
    categoria: 'Presentes',
    imagem: 'assets/img/produto-03.svg',
    alergenicos: 'Pode conter leite, ovos, glúten e oleaginosas.',
    ativo: true,
    opcoes: [
      { nome: 'Combinação', valores: ['Sortida', 'Só chocolate', 'Sem oleaginosas'] },
      { nome: 'Fita', valores: ['Rosa', 'Kraft', 'Dourada'] },
    ],
  },
  {
    id: 4,
    nome: 'Bolo de Pote',
    descricao: 'Camadas de bolo fofinho e recheio cremoso em pote de 250 ml.',
    preco: 18.9,
    unidade: 'unidade',
    categoria: 'Bolos',
    imagem: 'assets/img/produto-04.svg',
    alergenicos: 'Contém leite, ovos e glúten.',
    ativo: true,
    opcoes: [{ nome: 'Sabor', valores: ['Ninho com Nutella', 'Prestígio', 'Limão', 'Cenoura'] }],
  },
  {
    id: 5,
    nome: 'Trufa Belga',
    descricao: 'Casquinha de chocolate belga com ganache macio e um toque de flor de sal.',
    preco: 7.5,
    unidade: 'unidade',
    categoria: 'Gourmet',
    imagem: 'assets/img/produto-05.svg',
    alergenicos: 'Contém leite. Pode conter oleaginosas.',
    ativo: true,
    opcoes: [{ nome: 'Sabor', valores: ['Maracujá', 'Café', 'Pistache', 'Frutas vermelhas'] }],
  },
  {
    id: 6,
    nome: 'Cupcake Decorado',
    descricao: 'Massa de baunilha com cobertura de buttercream e acabamento à mão.',
    preco: 12.0,
    unidade: 'unidade',
    categoria: 'Festa',
    imagem: 'assets/img/produto-06.svg',
    alergenicos: 'Contém leite, ovos e glúten.',
    ativo: true,
    opcoes: [{ nome: 'Cor da cobertura', valores: ['Rosa', 'Branca', 'Lilás', 'Azul'] }],
  },
  {
    id: 7,
    nome: 'Bem-Casado',
    descricao: 'Massa amanteigada com doce de leite, embrulhado em papel vegetal e fita.',
    preco: 6.5,
    unidade: 'unidade',
    categoria: 'Presentes',
    imagem: 'assets/img/produto-07.svg',
    alergenicos: 'Contém leite, ovos e glúten.',
    ativo: true,
    opcoes: [],
  },
  {
    id: 8,
    nome: 'Cookie Recheado',
    descricao: 'Cookie alto e macio no centro, com gotas de chocolate meio amargo.',
    preco: 14.0,
    unidade: 'unidade',
    categoria: 'Gourmet',
    imagem: 'assets/img/produto-08.svg',
    alergenicos: 'Contém leite, ovos, glúten e soja.',
    ativo: true,
    opcoes: [{ nome: 'Recheio', valores: ['Ninho', 'Nutella', 'Doce de leite'] }],
  },
];

/**
 * @typedef {Object} Configuracoes
 * Tudo que o administrador consegue mudar sem tocar em código.
 */
export const CONFIG_SEMENTE = {
  // --- Identidade da loja ---
  nomeLoja: 'Docinhos da Nan',
  logo: '🧁',
  assinatura: 'Confeitaria afetiva',
  bannerTitulo: 'Doce feito à mão, do jeitinho que você pediu',
  bannerSubtitulo:
    'Escolha os docinhos, monte seu pedido e finalize pelo WhatsApp. Sem cadastro, sem complicação.',
  textoRodape: 'Docinhos da Nan — confeitaria afetiva, feita em casa com carinho.',

  // --- Aparência (multitema) ---
  tema: 'nan',              // nan | claro | escuro | chocolate | menta
  corPrimaria: '',          // vazio = usa a cor do tema; ex.: '#e0568a'

  // --- Checkout WhatsApp ---
  // País + DDD + número, só dígitos (ex.: 5511999999999). Vazio = a loja ainda
  // não configurou: o checkout avisa em vez de abrir um destino inválido.
  whatsapp: '',
  saudacao: 'Oi, Nan! Gostaria de fazer o pedido abaixo 💕',
  taxaEntrega: 10.0,
  formasPagamento: ['A definir', 'Pix', 'Cartão de crédito', 'Cartão de débito', 'Dinheiro'],
  formasEntrega: ['A definir', 'Entrega (delivery)', 'Retirada com a Nan'],

  // --- Atendimento e ajuda (Heurística 10) ---
  contatoTelefone: '(11) 91234-5678',
  contatoInstagram: '@docinhosdanan',
  horarioAtendimento: 'Segunda a sábado, das 9h às 19h',
  avisoEncomenda: 'Encomendas de festa: peça com 3 dias de antecedência 💕',
  faq: [
    {
      pergunta: 'Qual o prazo de entrega?',
      resposta:
        'Pedidos do cardápio saem em até 24h. Encomendas de festa precisam de 3 dias de antecedência.',
    },
    {
      pergunta: 'Vocês entregam em qual região?',
      resposta:
        'Entregamos na região central e bairros vizinhos. Fora disso, combinamos a retirada pelo WhatsApp.',
    },
    {
      pergunta: 'Tenho restrição alimentar. E agora?',
      resposta:
        'Cada docinho mostra os alergênicos no card. Se precisar de algo sem lactose ou sem glúten, é só avisar na observação do pedido.',
    },
    {
      pergunta: 'Consigo montar uma caixa personalizada?',
      resposta:
        'Sim! Escolha a Caixa Especial e diga a combinação na observação do pedido.',
    },
  ],

  // --- Textos de estado (Heurística 9) ---
  buscaSemResultadoTitulo: 'Não encontramos esse docinho',
  buscaSemResultadoTexto: 'Que tal procurar por brigadeiro, bolo ou trufa?',

  // --- Identidade visual (vazio = usa o tema) ---
  // logoImagem/favicon: { id, url } de uma imagem enviada; fonte: padrao |
  // classica | moderna | arredondada; estiloBotao: arredondado | suave | reto;
  // estiloCard: plano | borda | sombra.
  identidade: {},

  // --- Banners (até 8, na ordem da lista) ---
  banners: [],

  // --- Seções da página inicial (ordem e visibilidade; ver modules/secoes.js) ---
  secoes: SECOES_PADRAO.map((secao) => ({ ...secao })),

  // --- Informações da loja ---
  descricaoLoja: '',
  endereco: '',
  documento: '',
  facebook: '',
  tiktok: '',
  site: '',
};
