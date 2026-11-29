/**
 * produtos.js — cardápio: criar, editar, ativar/desativar e excluir.
 *
 * Melhorias de usabilidade desta tela:
 *  - busca e ordenação na tabela, com contagem visível (H7, H1);
 *  - excluir mostra "Desfazer" por alguns segundos (H3);
 *  - o formulário valida enquanto você digita e mostra a imagem escolhida
 *    antes de salvar (H5, H6);
 *  - estados vazios explicam o que fazer em vez de deixar a tela em branco (H9).
 */

import { $, $$, criar, delegar, escapar } from '../utils/dom.js';
import { formatarMoeda, paraNumero, normalizar, debounce } from '../utils/format.js';
import { store } from '../state/store.js';
import * as api from '../api/mockApi.js';
import { montarPainel, cartao, ligarAjudaContextual } from './painel.js';
import { abrirModal, confirmar } from '../ui/modal.js';
import { criarValidador, obrigatorio, minimo, numeroMaiorQue, ligarContador } from '../ui/formulario.js';
import { toastSucesso, toastErro } from '../ui/toast.js';
import { galeriaProduto } from './galeriaProduto.js';

const IMAGENS_DISPONIVEIS = [
  'assets/img/produto-01.svg', 'assets/img/produto-02.svg', 'assets/img/produto-03.svg',
  'assets/img/produto-04.svg', 'assets/img/produto-05.svg', 'assets/img/produto-06.svg',
  'assets/img/produto-07.svg', 'assets/img/produto-08.svg', 'assets/img/placeholder.svg',
];

const UNIDADES = ['unidade', 'cento', 'caixa', 'kit', 'kg', 'fatia'];

const ORDENACOES = {
  nome: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
  'preco-asc': (a, b) => a.preco - b.preco,
  'preco-desc': (a, b) => b.preco - a.preco,
  categoria: (a, b) => a.categoria.localeCompare(b.categoria, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'),
};

let filtro = { texto: '', status: 'todos', ordem: 'nome' };

export function renderizarProdutos(container) {
  const area = montarPainel(container, 'produtos');

  area.innerHTML = `
    <div class="metricas" id="metricas"></div>

    ${cartao({
      titulo: 'Cardápio',
      descricao: 'Tudo que aparece na loja sai daqui. Itens inativos ficam guardados, não são apagados.',
      ajuda: 'Desativar é diferente de excluir: o item sai da loja mas continua no painel, pronto para voltar. Excluir remove de vez — mas dá para desfazer logo depois.',
      acoes: `<button class="botao botao--primario botao--pequeno" type="button" id="btnNovoProduto">
                + Novo docinho
              </button>`,
      corpo: `
        <div class="tabela-ferramentas">
          <div class="busca busca--compacta">
            <svg class="busca__icone" viewBox="0 0 24 24" width="18" height="18" fill="none"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4.3-4.3"></path>
            </svg>
            <label class="sr-only" for="buscaAdmin">Buscar no cardápio</label>
            <input class="entrada" id="buscaAdmin" type="search" placeholder="Buscar por nome ou categoria..." />
          </div>

          <div class="tabela-ferramentas__filtros">
            <label class="sr-only" for="filtroStatus">Filtrar por status</label>
            <select class="selecao selecao--compacta" id="filtroStatus">
              <option value="todos">Todos os status</option>
              <option value="ativos">Somente ativos</option>
              <option value="inativos">Somente inativos</option>
            </select>

            <label class="sr-only" for="ordemTabela">Ordenar</label>
            <select class="selecao selecao--compacta" id="ordemTabela">
              <option value="nome">Nome (A–Z)</option>
              <option value="categoria">Categoria</option>
              <option value="preco-asc">Menor preço</option>
              <option value="preco-desc">Maior preço</option>
            </select>
          </div>
        </div>

        <p class="tabela-contagem" id="contagemTabela" aria-live="polite"></p>

        <div class="tabela-rolagem">
          <table class="tabela">
            <thead>
              <tr>
                <th scope="col">Docinho</th>
                <th scope="col">Categoria</th>
                <th scope="col">Preço</th>
                <th scope="col">Variações</th>
                <th scope="col">Status</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody id="corpoTabela"></tbody>
          </table>
        </div>
      `,
    })}
  `;

  ligarAjudaContextual(area);

  $('#btnNovoProduto', area).addEventListener('click', () => abrirFormulario(null));

  const campoBusca = $('#buscaAdmin', area);
  campoBusca.value = filtro.texto;
  campoBusca.addEventListener('input', debounce(() => {
    filtro = { ...filtro, texto: campoBusca.value };
    pintar(area);
  }, 180));

  const selStatus = $('#filtroStatus', area);
  selStatus.value = filtro.status;
  selStatus.addEventListener('change', () => {
    filtro = { ...filtro, status: selStatus.value };
    pintar(area);
  });

  const selOrdem = $('#ordemTabela', area);
  selOrdem.value = filtro.ordem;
  selOrdem.addEventListener('change', () => {
    filtro = { ...filtro, ordem: selOrdem.value };
    pintar(area);
  });

  delegar($('#corpoTabela', area), 'click', '[data-acao]', async (_e, botao) => {
    const id = Number(botao.dataset.id);
    const produto = store.get().produtos.find((p) => p.id === id);
    if (!produto) return;

    if (botao.dataset.acao === 'editar') abrirFormulario(produto);
    if (botao.dataset.acao === 'excluir') await excluir(produto);
    if (botao.dataset.acao === 'alternar') await alternarAtivo(produto);
  });

  delegar(area, 'click', '[data-limpar-filtros]', () => {
    filtro = { texto: '', status: 'todos', ordem: 'nome' };
    campoBusca.value = '';
    selStatus.value = 'todos';
    selOrdem.value = 'nome';
    pintar(area);
  });

  pintar(area);
}

// --------------------------------------------------------------- pintura

function aplicarFiltro(produtos) {
  const termo = normalizar(filtro.texto).trim();

  return produtos
    .filter((p) => (filtro.status === 'todos'
      ? true
      : filtro.status === 'ativos' ? p.ativo : !p.ativo))
    .filter((p) => !termo || normalizar(`${p.nome} ${p.categoria} ${p.descricao}`).includes(termo))
    .sort(ORDENACOES[filtro.ordem] ?? ORDENACOES.nome);
}

function pintar(area) {
  const produtos = store.get().produtos;
  const corpo = $('#corpoTabela', area);
  const metricas = $('#metricas', area);
  if (!corpo) return;

  const ativos = produtos.filter((p) => p.ativo).length;
  const categorias = new Set(produtos.map((p) => p.categoria)).size;
  const medio = produtos.length
    ? produtos.reduce((s, p) => s + Number(p.preco), 0) / produtos.length
    : 0;

  metricas.innerHTML = `
    ${metrica(produtos.length, 'Docinhos cadastrados', '🧁')}
    ${metrica(`${ativos}`, 'Aparecendo na loja', '👀')}
    ${metrica(`${categorias}`, 'Categorias em uso', '🏷️')}
    ${metrica(formatarMoeda(medio), 'Preço médio', '💰')}
  `;

  const visiveis = aplicarFiltro(produtos);
  const contagem = $('#contagemTabela', area);
  const filtrando = filtro.texto || filtro.status !== 'todos';

  contagem.innerHTML = filtrando
    ? `Mostrando <strong>${visiveis.length}</strong> de ${produtos.length} ·
       <button class="botao botao--link" type="button" data-limpar-filtros>Limpar filtros</button>`
    : `<strong>${produtos.length}</strong> ${produtos.length === 1 ? 'docinho' : 'docinhos'} no cardápio`;

  if (!produtos.length) {
    corpo.innerHTML = linhaVazia('🧁', 'Cardápio vazio',
      'Clique em “Novo docinho” para cadastrar o primeiro item da loja.');
    return;
  }

  if (!visiveis.length) {
    corpo.innerHTML = linhaVazia('🔍', 'Nenhum resultado',
      'Nada bateu com esse filtro. Tente outro termo ou limpe os filtros.',
      '<button class="botao botao--contorno botao--pequeno" type="button" data-limpar-filtros>Limpar filtros</button>');
    return;
  }

  corpo.innerHTML = visiveis.map(linha).join('');
}

const metrica = (valor, rotulo, icone) => `
  <div class="metrica">
    <span class="metrica__icone" aria-hidden="true">${icone}</span>
    <p class="metrica__valor">${escapar(valor)}</p>
    <p class="metrica__rotulo">${escapar(rotulo)}</p>
  </div>`;

const linhaVazia = (icone, titulo, texto, acao = '') => `
  <tr><td colspan="6">
    <div class="estado-vazio">
      <span class="estado-vazio__icone" aria-hidden="true">${icone}</span>
      <p class="estado-vazio__titulo">${titulo}</p>
      <p>${texto}</p>
      ${acao}
    </div>
  </td></tr>`;

function linha(produto) {
  const variacoes = produto.opcoes?.length
    ? produto.opcoes.map((o) => `${o.nome} (${o.valores.length})`).join(', ')
    : '—';

  return `
    <tr${produto.ativo ? '' : ' class="tabela__linha--inativa"'}>
      <td class="tabela__principal">
        <div class="tabela__produto">
          <img class="tabela__miniatura" src="${escapar(produto.imagem)}" alt=""
               onerror="this.src='assets/img/placeholder.svg'" />
          <span>
            <span class="tabela__nome">${escapar(produto.nome)}</span>
            ${produto.alergenicos
              ? `<span class="tabela__alergenicos">${escapar(produto.alergenicos)}</span>` : ''}
          </span>
        </div>
      </td>
      <td data-rotulo="Categoria">${escapar(produto.categoria)}</td>
      <td data-rotulo="Preço">
        <span>
          ${formatarMoeda(produto.preco)}
          <span class="tabela__unidade">/ ${escapar(produto.unidade ?? 'unidade')}</span>
        </span>
      </td>
      <td data-rotulo="Variações">${escapar(variacoes)}</td>
      <td data-rotulo="Status">
        <button class="pilula ${produto.ativo ? 'pilula--ativo' : 'pilula--inativo'}"
                type="button" data-acao="alternar" data-id="${produto.id}"
                title="${produto.ativo ? 'Clique para tirar da loja' : 'Clique para publicar na loja'}">
          ${produto.ativo ? 'Na loja' : 'Guardado'}
        </button>
      </td>
      <td class="tabela__acoes">
        <span class="acoes-linha">
          <button class="botao botao--contorno botao--pequeno" type="button"
                  data-acao="editar" data-id="${produto.id}">Editar</button>
          <button class="botao botao--perigo-suave botao--pequeno" type="button"
                  data-acao="excluir" data-id="${produto.id}">Excluir</button>
        </span>
      </td>
    </tr>
  `;
}

// ------------------------------------------------------------- operações

async function recarregar() {
  const produtos = await api.listarProdutos();
  store.set({ produtos });
  const area = $('#painelArea');
  if (area) pintar(area);
}

async function alternarAtivo(produto) {
  try {
    await api.atualizarProduto(produto.id, { ...produto, ativo: !produto.ativo });
    await recarregar();
    toastSucesso(
      produto.ativo
        ? `“${produto.nome}” saiu da loja.`
        : `“${produto.nome}” já está na loja.`
    );
  } catch (erro) {
    toastErro(erro.message);
  }
}

/** Excluir com saída de emergência: o toast oferece "Desfazer" (H3). */
async function excluir(produto) {
  const ok = await confirmar({
    titulo: 'Excluir do cardápio',
    mensagem: `“${produto.nome}” sai do painel e da loja. Você ainda consegue desfazer logo depois.`,
    textoConfirmar: 'Excluir',
  });
  if (!ok) return;

  try {
    await api.excluirProduto(produto.id);
    await recarregar();

    toastSucesso(`“${produto.nome}” excluído.`, {
      acao: {
        texto: 'Desfazer',
        aoClicar: async () => {
          try {
            await api.restaurarProduto(produto);
            await recarregar();
            toastSucesso(`“${produto.nome}” voltou para o cardápio.`);
          } catch (erro) {
            toastErro(erro.message);
          }
        },
      },
    });
  } catch (erro) {
    toastErro(erro.message);
  }
}

// ------------------------------------------------------------ formulário

function abrirFormulario(produto) {
  const edicao = Boolean(produto);
  const dados = produto ?? {
    nome: '', descricao: '', preco: '', unidade: 'unidade', categoria: '',
    imagem: IMAGENS_DISPONIVEIS[0], alergenicos: '', ativo: true, opcoes: [], imagens: [],
  };
  // Com fotos, "imagem" é a capa enviada; a ilustração volta ao padrão caso as fotos sejam removidas.
  const ilustracao = dados.imagem?.includes('/uploads/') ? IMAGENS_DISPONIVEIS[0] : dados.imagem;

  const categoriasExistentes = [...new Set(store.get().produtos.map((p) => p.categoria))];

  const form = criar('form', { class: 'grade-form grade-form--2', id: 'formProduto', novalidate: true });
  form.innerHTML = `
    <div class="campo col-cheia">
      <label class="campo__rotulo" for="pNome">Nome do docinho *</label>
      <input class="entrada" id="pNome" name="nome" maxlength="60" autocomplete="off"
             aria-describedby="erro-nome" value="${escapar(dados.nome)}" />
      <span class="campo__erro" id="erro-nome" data-erro="nome" hidden></span>
    </div>

    <div class="campo col-cheia">
      <label class="campo__rotulo" for="pDescricao">Descrição</label>
      <textarea class="area-texto" id="pDescricao" name="descricao" rows="2"
                maxlength="180">${escapar(dados.descricao)}</textarea>
      <span class="campo__dica campo__dica--linha">
        <span>Uma frase curta é suficiente — o cliente lê rápido.</span>
        <span class="contador-chars" id="contaDescricao"></span>
      </span>
    </div>

    <div class="campo">
      <label class="campo__rotulo" for="pPreco">Preço *</label>
      <div class="entrada-prefixo">
        <span class="entrada-prefixo__rotulo">R$</span>
        <input class="entrada" id="pPreco" name="preco" inputmode="decimal" placeholder="4,50"
               aria-describedby="erro-preco"
               value="${dados.preco === '' ? '' : String(dados.preco).replace('.', ',')}" />
      </div>
      <span class="campo__erro" id="erro-preco" data-erro="preco" hidden></span>
    </div>

    <div class="campo">
      <label class="campo__rotulo" for="pUnidade">Cobrado por</label>
      <select class="selecao" id="pUnidade" name="unidade">
        ${UNIDADES.map((u) => `<option value="${u}"${u === (dados.unidade ?? 'unidade') ? ' selected' : ''}>${u}</option>`).join('')}
      </select>
    </div>

    <div class="campo">
      <label class="campo__rotulo" for="pCategoria">Categoria *</label>
      <input class="entrada" id="pCategoria" name="categoria" list="listaCategorias"
             placeholder="Chocolates" autocomplete="off" aria-describedby="erro-categoria"
             value="${escapar(dados.categoria)}" />
      <datalist id="listaCategorias">
        ${categoriasExistentes.map((c) => `<option value="${escapar(c)}"></option>`).join('')}
      </datalist>
      <span class="campo__erro" id="erro-categoria" data-erro="categoria" hidden></span>
    </div>

    <div class="campo">
      <label class="campo__rotulo" for="pAlergenicos">Alergênicos</label>
      <input class="entrada" id="pAlergenicos" name="alergenicos" maxlength="80"
             placeholder="Contém leite e soja." value="${escapar(dados.alergenicos ?? '')}" />
      <span class="campo__dica">Aparece no card, para quem tem restrição.</span>
    </div>

    <div class="campo col-cheia">
      <span class="campo__rotulo">Fotos do produto</span>
      <div id="galeriaFotos"></div>
    </div>

    <div class="campo col-cheia">
      <span class="campo__rotulo">Ilustração (usada quando não há fotos)</span>
      <div class="seletor-imagem">
        <img class="seletor-imagem__previa" id="previaImagem" alt="Prévia da imagem escolhida"
             src="${escapar(ilustracao)}" onerror="this.src='assets/img/placeholder.svg'" />
        <div class="seletor-imagem__lista" id="listaImagens" role="group" aria-label="Escolher imagem">
          ${IMAGENS_DISPONIVEIS.map((src) => `
            <button class="seletor-imagem__item" type="button" data-imagem="${src}"
                    aria-pressed="${src === ilustracao}" aria-label="Usar esta imagem">
              <img src="${src}" alt="" />
            </button>
          `).join('')}
        </div>
      </div>
      <label class="campo__rotulo campo__rotulo--secundario" for="pImagem">Ou cole o endereço de uma imagem</label>
      <input class="entrada" id="pImagem" name="imagem" placeholder="https://..."
             value="${escapar(ilustracao)}" />
    </div>

    <div class="campo col-cheia">
      <label class="interruptor">
        <input type="checkbox" name="ativo" ${dados.ativo ? 'checked' : ''} />
        <span>Publicar na loja assim que salvar</span>
      </label>
    </div>

    <div class="campo col-cheia">
      <span class="campo__rotulo">Variações (opcional)</span>
      <div class="opcoes-editor" id="editorOpcoes"></div>
      <button class="botao botao--contorno botao--pequeno" type="button" id="btnAddOpcao">
        + Adicionar variação
      </button>
      <span class="campo__dica">
        Ex.: nome “Sabor”, valores “Tradicional, Nozes, Ninho”.
        No pedido aparece assim: <em>2x Brigadeiro Gourmet (Sabor: Nozes)</em>.
      </span>
    </div>
  `;

  const { fechar, caixa } = abrirModal({
    titulo: edicao ? 'Editar docinho' : 'Novo docinho',
    subtitulo: edicao ? dados.nome : 'Preencha o essencial — dá para ajustar depois.',
    corpo: form,
    tamanho: 'lg',
    acoes: [
      { texto: 'Cancelar', classe: 'botao botao--contorno', aoClicar: (f) => f() },
      { texto: edicao ? 'Salvar alterações' : 'Cadastrar docinho', classe: 'botao botao--primario', aoClicar: () => salvar() },
    ],
  });

  // ---------------------------------------------------------- interações

  const editor = $('#editorOpcoes', caixa);
  (dados.opcoes ?? []).forEach((opcao) => editor.append(linhaOpcao(opcao)));

  $('#btnAddOpcao', caixa).addEventListener('click', () => {
    const nova = linhaOpcao({ nome: '', valores: [] });
    editor.append(nova);
    $('[data-campo="nome"]', nova).focus();
  });

  const galeria = galeriaProduto(dados.imagens ?? []);
  $('#galeriaFotos', caixa).append(galeria.elemento);

  const campoImagem = $('#pImagem', caixa);
  const previa = $('#previaImagem', caixa);

  function marcarImagem(src) {
    previa.src = src || 'assets/img/placeholder.svg';
    $$('.seletor-imagem__item', caixa).forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.imagem === src))
    );
  }

  delegar($('#listaImagens', caixa), 'click', '[data-imagem]', (_e, botao) => {
    campoImagem.value = botao.dataset.imagem;
    marcarImagem(botao.dataset.imagem);
  });

  campoImagem.addEventListener('input', () => marcarImagem(campoImagem.value.trim()));

  ligarContador($('#pDescricao', caixa), $('#contaDescricao', caixa), 180);

  const validador = criarValidador(form, {
    nome: [obrigatorio('Dê um nome ao docinho.'), minimo(2, 'O nome está curto demais.')],
    preco: [obrigatorio('Informe o preço.'), numeroMaiorQue(0, 'O preço precisa ser maior que zero.')],
    categoria: [obrigatorio('Informe uma categoria (ex.: Chocolates).')],
  });

  form.addEventListener('submit', (e) => { e.preventDefault(); salvar(); });

  async function salvar() {
    const { valido, valores } = validador.enviar();
    if (!valido) {
      toastErro('Confira os campos destacados.');
      return;
    }

    const payload = {
      nome: valores.nome,
      descricao: valores.descricao ?? '',
      preco: paraNumero(valores.preco),
      unidade: valores.unidade || 'unidade',
      categoria: valores.categoria,
      alergenicos: valores.alergenicos ?? '',
      imagem: valores.imagem || 'assets/img/placeholder.svg',
      imagens: galeria.fotos(),
      ativo: valores.ativo === 'on',
      opcoes: $$('.opcao-linha', caixa)
        .map((linhaEl) => ({
          nome: $('[data-campo="nome"]', linhaEl).value.trim(),
          valores: $('[data-campo="valores"]', linhaEl).value
            .split(',').map((v) => v.trim()).filter(Boolean),
        }))
        .filter((o) => o.nome && o.valores.length),
    };

    try {
      if (edicao) await api.atualizarProduto(produto.id, payload);
      else await api.criarProduto(payload);

      await recarregar();
      toastSucesso(edicao ? 'Alterações salvas.' : `“${payload.nome}” entrou no cardápio.`);
      fechar();
    } catch (erro) {
      toastErro(erro.message);
    }
  }
}

function linhaOpcao(opcao) {
  const linhaEl = criar('div', { class: 'opcao-linha' });
  linhaEl.innerHTML = `
    <input class="entrada" data-campo="nome" placeholder="Sabor"
           aria-label="Nome da variação" value="${escapar(opcao.nome ?? '')}" />
    <input class="entrada" data-campo="valores" placeholder="Tradicional, Nozes, Ninho"
           aria-label="Valores separados por vírgula"
           value="${escapar((opcao.valores ?? []).join(', '))}" />
    <button class="botao botao--perigo-suave botao--pequeno" type="button" data-remover>Remover</button>
  `;
  $('[data-remover]', linhaEl).addEventListener('click', () => linhaEl.remove());
  return linhaEl;
}
