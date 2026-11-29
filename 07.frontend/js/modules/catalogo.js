/**
 * catalogo.js — vista pública: aviso, seções configuradas (abertura, banners,
 * produtos, sobre, contato — ver secoesLoja.js), busca, filtros e grid.
 *
 * Heurística 7: busca + chips de categoria funcionam como atalho.
 * Heurística 6: o card mostra foto, nome, descrição, alergênicos e preço
 *               juntos — nada precisa ser memorizado de outra tela.
 * Heurística 9: busca sem resultado nunca deixa a tela em branco; mostra
 *               sugestão e um botão para limpar o filtro.
 */

import { $, $$, criar, delegar, escapar } from '../utils/dom.js';
import { formatarMoeda, normalizar, debounce } from '../utils/format.js';
import { store } from '../state/store.js';
import { abrirModal } from '../ui/modal.js';
import { toastSucesso } from '../ui/toast.js';
import { adicionarItem } from './carrinho.js';
import { abrirGaveta } from './gavetaCarrinho.js';
import { htmlSecoes } from './secoesLoja.js';
import { normalizarSecoes } from './secoes.js';
import { ligarCarrossel } from '../ui/carrossel.js';

let desinscrever = null;

/** Renderiza a tela do catálogo dentro do container de rotas. */
export function renderizarCatalogo(container) {
  const { config } = store.get();

  const abertura = normalizarSecoes(config?.secoes).some((s) => s.tipo === 'abertura' && s.ativa);

  container.innerHTML = `
    ${config?.avisoEncomenda ? `
      <p class="faixa-aviso" role="status">
        <span aria-hidden="true">📌</span> ${escapar(config.avisoEncomenda)}
      </p>` : ''}
    ${abertura ? '' : `<h1 class="sr-only">${escapar(config?.nomeLoja ?? 'Catálogo')}</h1>`}
    ${htmlSecoes(config)}
  `;

  $$('[data-carrossel-raiz]', container).forEach(ligarCarrossel);

  const campoBusca = $('#campoBusca', container);
  campoBusca.value = store.get().filtro.texto;

  campoBusca.addEventListener('input', debounce((e) => {
    store.set({ filtro: { ...store.get().filtro, texto: e.target.value } });
  }, 220));

  delegar($('#chipsCategorias', container), 'click', '.chip', (_e, chip) => {
    store.set({ filtro: { ...store.get().filtro, categoria: chip.dataset.categoria } });
  });

  delegar($('#gradeProdutos', container), 'click', '[data-adicionar]', (_e, botao) => {
    const produto = store.get().produtos.find((p) => p.id === Number(botao.dataset.adicionar));
    if (produto) adicionarAoCarrinho(produto);
  });

  delegar($('#gradeProdutos', container), 'click', '[data-fotos]', (_e, botao) => {
    const produto = store.get().produtos.find((p) => p.id === Number(botao.dataset.fotos));
    if (produto) abrirFotos(produto);
  });

  // "Ver cardápio", a vitrine e os botões dos banners levam à seção (sem mudar a rota).
  delegar(container, 'click', '[data-ir-secao]', (_e, botao) => {
    const titulo = $(`#${botao.dataset.irSecao} [tabindex="-1"]`, container);
    titulo?.scrollIntoView({ behavior: preferirMenosMovimento() ? 'auto' : 'smooth', block: 'start' });
    titulo?.focus({ preventScroll: true });
  });

  delegar(container, 'click', '[data-limpar-busca]', () => {
    campoBusca.value = '';
    store.set({ filtro: { texto: '', categoria: 'Todos' } });
    campoBusca.focus();
  });

  desinscrever?.();
  desinscrever = store.subscribe(() => pintar(container));
  pintar(container);
}

/** Chamado pelo roteador ao sair da tela — evita ouvintes acumulados. */
export function encerrarCatalogo() {
  desinscrever?.();
  desinscrever = null;
}

// --------------------------------------------------------------- interno

function pintar(container) {
  const grade = $('#gradeProdutos', container);
  if (!grade) return;

  const { produtos, carregando, erro, filtro, config } = store.get();

  if (carregando) {
    grade.innerHTML = Array.from({ length: 8 }, () => '<div class="esqueleto"></div>').join('');
    return;
  }

  if (erro) {
    grade.innerHTML = '';
    grade.append(estadoVazio('⚠️', 'Não foi possível carregar o cardápio', erro));
    return;
  }

  pintarChips(container, produtos, filtro.categoria);
  pintarVitrine(container, produtos);

  const visiveis = filtrar(produtos, filtro);
  const contagem = $('#contagemProdutos', container);
  const filtrando = Boolean(filtro.texto) || filtro.categoria !== 'Todos';

  if (contagem) {
    contagem.textContent = `${visiveis.length} ${visiveis.length === 1 ? 'docinho' : 'docinhos'}`;
  }

  // Loja sem nenhum produto ativo (ex.: instalação nova): não é "busca sem resultado".
  if (!produtos.some((p) => p.ativo)) {
    grade.innerHTML = '';
    grade.append(estadoVazio('🧁', 'O cardápio ainda está vazio', 'Em breve teremos novidades por aqui.'));
    return;
  }

  if (!visiveis.length) {
    grade.innerHTML = '';
    grade.append(
      estadoVazio(
        '🔍',
        config?.buscaSemResultadoTitulo || 'Não encontramos esse docinho',
        config?.buscaSemResultadoTexto || 'Que tal procurar por brigadeiro, bolo ou trufa?',
        filtrando
          ? '<button class="botao botao--primario" type="button" data-limpar-busca>Ver todo o cardápio</button>'
          : ''
      )
    );
    return;
  }

  grade.innerHTML = visiveis.map(cartaoProduto).join('');
}

const IMAGEM_PADRAO = 'assets/img/placeholder.svg';
const preferirMenosMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Vitrine do topo: até 4 produtos ativos com foto ou ilustração, como doces
 * numa bandeja. Com menos de 2, some (não mostra espaço vazio).
 */
function pintarVitrine(container, produtos) {
  const vitrine = $('#vitrine', container);
  if (!vitrine) return;

  const destaque = produtos
    .filter((p) => p.ativo && p.imagem && !p.imagem.endsWith(IMAGEM_PADRAO))
    .slice(0, 4);
  const assinatura = destaque.map((p) => `${p.id}:${p.imagem}`).join('|');
  if (vitrine.dataset.assinatura === assinatura) return; // evita refazer (e reanimar) à toa

  vitrine.dataset.assinatura = assinatura;
  vitrine.hidden = destaque.length < 2;
  vitrine.innerHTML = destaque.map((p, i) => `
    <li class="vitrine__item" style="--i:${i}">
      <button class="vitrine__botao" type="button" data-ir-secao="cardapio" aria-label="${escapar(p.nome)}: ver no cardápio">
        <img class="vitrine__foto" src="${escapar(p.imagem)}" alt="" loading="lazy"
             onerror="this.src='${IMAGEM_PADRAO}'" />
      </button>
    </li>
  `).join('');
}

function filtrar(produtos, { texto, categoria }) {
  const termo = normalizar(texto).trim();

  return produtos
    .filter((p) => p.ativo)
    .filter((p) => categoria === 'Todos' || p.categoria === categoria)
    .filter((p) => !termo || normalizar(`${p.nome} ${p.descricao} ${p.categoria}`).includes(termo));
}

function pintarChips(container, produtos, ativa) {
  const alvo = $('#chipsCategorias', container);
  if (!alvo) return;

  const categorias = ['Todos', ...new Set(produtos.filter((p) => p.ativo).map((p) => p.categoria))];

  alvo.innerHTML = categorias
    .map((cat) => `
      <button class="chip" type="button" data-categoria="${escapar(cat)}"
              aria-pressed="${cat === ativa}">${escapar(cat)}</button>
    `)
    .join('');
}

function cartaoProduto(produto) {
  const temOpcoes = produto.opcoes?.length > 0;
  const unidade = produto.unidade && produto.unidade !== 'unidade'
    ? `<span class="cartao-produto__unidade">/ ${escapar(produto.unidade)}</span>` : '';

  const totalFotos = produto.imagens?.length ?? 0;
  const foto = `
    <img class="cartao-produto__imagem" src="${escapar(produto.imagem)}"
         alt="${escapar(produto.nome)}" loading="lazy"
         onerror="this.src='assets/img/placeholder.svg'" />`;

  return `
    <article class="cartao-produto">
      <div class="cartao-produto__midia">
        ${totalFotos > 1
          ? `<button class="cartao-produto__fotos" type="button" data-fotos="${produto.id}"
                     aria-label="Ver as ${totalFotos} fotos de ${escapar(produto.nome)}">
               ${foto}
               <span class="cartao-produto__contador" aria-hidden="true">+${totalFotos - 1} fotos</span>
             </button>`
          : foto}
        <span class="cartao-produto__selo">${escapar(produto.categoria)}</span>
      </div>
      <div class="cartao-produto__corpo">
        <h3 class="cartao-produto__titulo">${escapar(produto.nome)}</h3>
        <p class="cartao-produto__descricao">${escapar(produto.descricao)}</p>
        ${produto.alergenicos
          ? `<p class="cartao-produto__alergenicos" title="Informação de alergênicos">
               <span aria-hidden="true">⚠️</span> ${escapar(produto.alergenicos)}
             </p>` : ''}
        <div class="cartao-produto__rodape">
          <span class="cartao-produto__preco">${formatarMoeda(produto.preco)}${unidade}</span>
          <button class="botao botao--primario botao--bloco" type="button"
                  data-adicionar="${produto.id}">
            ${temOpcoes ? 'Escolher e adicionar' : 'Adicionar ao Carrinho'}
          </button>
        </div>
      </div>
    </article>
  `;
}

function estadoVazio(icone, titulo, texto, acaoHtml = '') {
  const el = criar('div', { class: 'estado-vazio' }, [
    criar('span', { class: 'estado-vazio__icone', texto: icone }),
    criar('p', { class: 'estado-vazio__titulo', texto: titulo }),
    criar('p', { texto }),
  ]);
  if (acaoHtml) el.insertAdjacentHTML('beforeend', acaoHtml);
  el.style.gridColumn = '1 / -1';
  return el;
}

/** Todas as fotos do produto, com rolagem lateral (toque) e miniaturas. */
function abrirFotos(produto) {
  const corpo = criar('div', { class: 'galeria-fotos' });
  corpo.innerHTML = `
    <div class="galeria-fotos__trilho" tabindex="0" aria-label="Fotos de ${escapar(produto.nome)}">
      ${produto.imagens.map((foto, i) => `
        <img class="galeria-fotos__foto" id="foto-${produto.id}-${i}" src="${escapar(foto.url)}"
             alt="${escapar(produto.nome)}, foto ${i + 1} de ${produto.imagens.length}" />
      `).join('')}
    </div>
    <div class="galeria-fotos__miniaturas">
      ${produto.imagens.map((foto, i) => `
        <button type="button" class="galeria-fotos__miniatura" data-ir="${i}"
                aria-label="Ver foto ${i + 1}">
          <img src="${escapar(foto.url)}" alt="" />
        </button>
      `).join('')}
    </div>
  `;

  abrirModal({
    titulo: produto.nome,
    corpo,
    tamanho: 'lg',
    acoes: [{ texto: 'Fechar', classe: 'botao botao--contorno', aoClicar: (f) => f() }],
  });

  corpo.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-ir]');
    if (botao) corpo.querySelector(`#foto-${produto.id}-${botao.dataset.ir}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  });
}

/** Sem variações entra direto; com variações abre o seletor. */
function adicionarAoCarrinho(produto) {
  if (!produto.opcoes?.length) {
    adicionarItem(produto, {}, 1);
    confirmarAdicao(produto.nome);
    return;
  }
  abrirSeletorVariacoes(produto);
}

/** Heurística 1: confirma na hora e oferece o próximo passo. */
function confirmarAdicao(nome) {
  toastSucesso(`${nome} adicionado ao carrinho.`, {
    acao: { texto: 'Ver carrinho', aoClicar: abrirGaveta },
  });
}

function abrirSeletorVariacoes(produto) {
  const form = criar('form', { class: 'grade-form', id: 'formVariacao' });

  form.innerHTML = `
    <div class="variacao-resumo">
      <img src="${escapar(produto.imagem)}" alt="" class="variacao-resumo__foto"
           onerror="this.src='assets/img/placeholder.svg'" />
      <div>
        <strong>${escapar(produto.nome)}</strong>
        <span>${formatarMoeda(produto.preco)} cada</span>
        ${produto.alergenicos
          ? `<span class="variacao-resumo__alergenicos">⚠️ ${escapar(produto.alergenicos)}</span>` : ''}
      </div>
    </div>

    ${produto.opcoes
      .map((opcao, indice) => `
        <div class="campo">
          <label class="campo__rotulo" for="opc${indice}">${escapar(opcao.nome)}</label>
          <select class="selecao" id="opc${indice}" name="${escapar(opcao.nome)}">
            ${opcao.valores.map((v) => `<option value="${escapar(v)}">${escapar(v)}</option>`).join('')}
          </select>
        </div>
      `)
      .join('')}

    <div class="campo">
      <label class="campo__rotulo" for="opcQtd">Quantidade</label>
      <input class="entrada" id="opcQtd" name="__quantidade" type="number"
             min="1" max="99" step="1" value="1" inputmode="numeric" />
    </div>
  `;

  const { fechar } = abrirModal({
    titulo: 'Como você quer?',
    subtitulo: 'Escolha as opções antes de adicionar.',
    corpo: form,
    acoes: [
      { texto: 'Cancelar', classe: 'botao botao--contorno', aoClicar: (f) => f() },
      { texto: 'Adicionar ao Carrinho', classe: 'botao botao--primario', aoClicar: () => confirmarVariacao() },
    ],
  });

  form.addEventListener('submit', (e) => { e.preventDefault(); confirmarVariacao(); });

  function confirmarVariacao() {
    const dados = Object.fromEntries(new FormData(form).entries());
    const quantidade = Math.max(1, Math.min(99, parseInt(dados.__quantidade, 10) || 1));
    delete dados.__quantidade;

    adicionarItem(produto, dados, quantidade);
    confirmarAdicao(produto.nome);
    fechar();
  }
}
