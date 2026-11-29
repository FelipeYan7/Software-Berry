/**
 * minhaLoja.js — "Minha loja": banners, seções da página inicial e
 * informações da loja (descrição, endereço, documento e redes).
 *
 * Tudo é editado num rascunho e só vai para o servidor (MySQL) ao salvar.
 * Imagens novas são enviadas na hora, mas as antigas só são apagadas depois
 * que a configuração nova foi salva (ver imagensDaLoja.js).
 */

import { $, $$, escapar } from '../utils/dom.js';
import { store } from '../state/store.js';
import * as api from '../api/mockApi.js';
import { montarPainel, cartao, barraDeAlteracoes, ligarAjudaContextual, carimboDeSalvamento } from './painel.js';
import { campoUploadImagem } from '../ui/upload.js';
import { TIPOS_SECAO, normalizarSecoes, mover } from '../modules/secoes.js';
import { excluirNaoUsadas, idsDaConfig } from './imagensDaLoja.js';
import { registrarGuarda, removerGuarda } from '../modules/guardaSaida.js';
import { toastSucesso, toastErro } from '../ui/toast.js';
import { montarEditorComPrevia } from './previaAoVivo.js';
import { confirmarPublicacao, confirmarDescarte } from './publicacao.js';

const MAX_BANNERS = 8;
const LINK_HTTPS = /^https:\/\/[^\s<>"]{1,200}$/;

const DESTINOS = [
  { valor: '', nome: 'Sem botão' },
  { valor: '#cardapio', nome: 'Ir para o cardápio' },
  { valor: '#sobre', nome: 'Ir para "Sobre a loja"' },
  { valor: '#contato', nome: 'Ir para o contato' },
  { valor: 'whatsapp', nome: 'Abrir o WhatsApp da loja' },
  { valor: 'site', nome: 'Abrir um site (https)' },
];

const CAMPOS_INFO = ['descricaoLoja', 'endereco', 'documento', 'facebook', 'tiktok', 'site'];

/** Nomes mostrados na confirmação de publicação. */
const ROTULOS = {
  banners: 'Banners', secoes: 'Seções da página inicial', descricaoLoja: 'Descrição da loja',
  endereco: 'Endereço', documento: 'CNPJ ou CPF', facebook: 'Facebook', tiktok: 'TikTok', site: 'Site',
};

export function renderizarMinhaLoja(container) {
  const salvo = { ...(store.get().config ?? {}) };
  // O rascunho só aparece na prévia (iframe); a loja não muda até publicar.
  const { formulario: area, previa } = montarEditorComPrevia(montarPainel(container, 'loja'), {
    obterConfig: () => ({ ...salvo, ...paraEnvio(rascunho, { comUrl: true }) }),
    temAlteracoes: () => sujo(),
  });
  let rascunho = recortar(salvo);
  let enviadas = [];

  area.innerHTML = `
    ${cartao({
      titulo: 'Banners',
      descricao: `Até ${MAX_BANNERS} imagens em carrossel, na ordem desta lista. Banners desligados ficam guardados, mas não aparecem.`,
      ajuda: 'Use imagens largas para computador (ex.: 1920 × 800 px). A imagem para celular é opcional (ex.: 1080 × 810 px); sem ela, a de computador é recortada. O texto aparece por cima da imagem.',
      acoes: '<button class="botao botao--primario botao--pequeno" type="button" id="btnNovoBanner">+ Adicionar banner</button>',
      corpo: '<ol class="lista-editavel" id="listaBanners"></ol>',
    })}

    ${cartao({
      titulo: 'Seções da página inicial',
      descricao: 'Ligue, desligue e mude a ordem do que aparece na loja. Os produtos ficam sempre visíveis.',
      ajuda: 'Seções sem conteúdo não aparecem mesmo ligadas: "Banners" precisa de pelo menos um banner ligado, "Sobre a loja" precisa da descrição e "Contato" de algum contato. Os textos da abertura ficam em "Design do site".',
      corpo: '<ol class="lista-editavel" id="listaSecoes"></ol>',
    })}

    ${cartao({
      titulo: 'Informações da loja',
      descricao: 'Aparecem nas seções "Sobre a loja" e "Contato" e no rodapé.',
      corpo: `
        <form class="grade-form grade-form--2" id="formInfo" novalidate>
          <div class="campo col-cheia">
            <label class="campo__rotulo" for="infoDescricao">Descrição da loja</label>
            <textarea class="area-texto" id="infoDescricao" name="descricaoLoja" rows="4" maxlength="600"></textarea>
            <span class="campo__dica">Conte quem faz, como faz e o que torna a loja especial.</span>
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="infoEndereco">Endereço ou região</label>
            <input class="entrada" id="infoEndereco" name="endereco" maxlength="160" autocomplete="off" />
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="infoDocumento">CNPJ ou CPF (opcional)</label>
            <input class="entrada" id="infoDocumento" name="documento" maxlength="30" autocomplete="off" />
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="infoFacebook">Facebook</label>
            <input class="entrada" id="infoFacebook" name="facebook" maxlength="80" placeholder="nome da página" />
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="infoTiktok">TikTok</label>
            <input class="entrada" id="infoTiktok" name="tiktok" maxlength="60" placeholder="@perfil" />
          </div>
          <div class="campo col-cheia">
            <label class="campo__rotulo" for="infoSite">Site</label>
            <input class="entrada" id="infoSite" name="site" type="url" maxlength="210" placeholder="https://..." />
            <span class="campo__dica">O Instagram e o telefone ficam em "Atendimento e FAQ".</span>
          </div>
        </form>
      `,
    })}

    <p class="painel__carimbo" id="carimboLoja"></p>
  `;

  ligarAjudaContextual(area);
  const barra = barraDeAlteracoes({ aoSalvar: salvar, aoDescartar: descartar });
  const listaBanners = $('#listaBanners', area);
  const listaSecoes = $('#listaSecoes', area);
  const formInfo = $('#formInfo', area);

  // -------------------------------------------------------------- eventos

  $('#btnNovoBanner', area).addEventListener('click', () => {
    if (rascunho.banners.length >= MAX_BANNERS) return;
    rascunho.banners.push(bannerVazio());
    pintarBanners();
    $$('.item-editavel', listaBanners).at(-1)?.querySelector('[data-acao="escolher"]')?.focus();
    atualizar();
  });

  listaBanners.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-banner]');
    if (!botao) return;
    const indice = Number(botao.closest('[data-indice]').dataset.indice);
    const acao = botao.dataset.banner;
    if (acao === 'remover') {
      rascunho.banners.splice(indice, 1);
      pintarBanners();
      focarApos(listaBanners, Math.min(indice, rascunho.banners.length - 1), 'remover', $('#btnNovoBanner', area));
    } else {
      const passo = acao === 'subir' ? -1 : 1;
      rascunho.banners = mover(rascunho.banners, indice, passo);
      pintarBanners();
      focarApos(listaBanners, indice + passo, acao);
    }
    atualizar();
  });

  listaBanners.addEventListener('input', (e) => {
    const item = e.target.closest('[data-indice]');
    const campo = e.target.dataset.campo;
    if (!item || !campo) return;
    const banner = rascunho.banners[Number(item.dataset.indice)];
    if (campo === 'ativo') {
      banner.ativo = e.target.checked;
      item.classList.toggle('item-editavel--desligado', !banner.ativo);
    }
    else if (campo === 'destino') {
      banner.destino = e.target.value;
      $('[data-site]', item).hidden = banner.destino !== 'site';
    } else banner[campo] = e.target.value;
    atualizar();
  });

  listaSecoes.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-secao]');
    if (!botao) return;
    const indice = Number(botao.closest('[data-indice]').dataset.indice);
    const passo = botao.dataset.secao === 'subir' ? -1 : 1;
    rascunho.secoes = mover(rascunho.secoes, indice, passo);
    pintarSecoes();
    focarApos(listaSecoes, indice + passo, botao.dataset.secao);
    atualizar();
  });

  listaSecoes.addEventListener('input', (e) => {
    const item = e.target.closest('[data-indice]');
    const campo = e.target.dataset.campo;
    if (!item || !campo) return;
    const secao = rascunho.secoes[Number(item.dataset.indice)];
    secao[campo] = campo === 'ativa' ? e.target.checked : e.target.value;
    if (campo === 'ativa') item.classList.toggle('item-editavel--desligado', !secao.ativa);
    atualizar();
  });

  formInfo.addEventListener('input', (e) => {
    if (CAMPOS_INFO.includes(e.target.name)) rascunho[e.target.name] = e.target.value;
    atualizar();
  });

  registrarGuarda({
    temAlteracoes: () => sujo(),
    aoDescartar: () => excluirNaoUsadas(enviadas, salvo),
    titulo: 'Loja não salva',
    mensagem: 'As mudanças em banners, seções e informações ainda não foram salvas. Sair agora descarta tudo.',
  });

  pintarTudo();

  // --------------------------------------------------------------- desenho

  function pintarTudo() {
    pintarBanners();
    pintarSecoes();
    CAMPOS_INFO.forEach((nome) => { formInfo.elements[nome].value = rascunho[nome]; });
    atualizar();
  }

  function pintarBanners() {
    const total = rascunho.banners.length;
    $('#btnNovoBanner', area).disabled = total >= MAX_BANNERS;

    if (!total) {
      listaBanners.innerHTML = '<li class="lista-editavel__vazia">Nenhum banner ainda. Adicione o primeiro para mostrar promoções e novidades.</li>';
      return;
    }

    listaBanners.innerHTML = rascunho.banners.map((banner, i) => `
      <li class="item-editavel ${banner.ativo ? '' : 'item-editavel--desligado'}" data-indice="${i}">
        <div class="item-editavel__topo">
          <strong class="item-editavel__titulo">Banner ${i + 1}</strong>
          <label class="interruptor">
            <input type="checkbox" data-campo="ativo" ${banner.ativo ? 'checked' : ''} /> Ligado
          </label>
          ${botoesOrdem('banner', i, total, `banner ${i + 1}`)}
          <button class="botao botao--perigo-suave botao--pequeno" type="button" data-banner="remover"
                  aria-label="Remover banner ${i + 1}">Remover</button>
        </div>
        <div class="grade-form grade-form--2">
          <div data-upload="imagem"></div>
          <div data-upload="imagemCelular"></div>
          <div class="campo">
            <label class="campo__rotulo" for="bTitulo${i}">Título</label>
            <input class="entrada" id="bTitulo${i}" data-campo="titulo" maxlength="80" value="${escapar(banner.titulo)}" />
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="bTexto${i}">Texto</label>
            <input class="entrada" id="bTexto${i}" data-campo="texto" maxlength="160" value="${escapar(banner.texto)}" />
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="bDestino${i}">Botão leva para</label>
            <select class="selecao" id="bDestino${i}" data-campo="destino">
              ${DESTINOS.map((d) => `<option value="${d.valor}" ${d.valor === banner.destino ? 'selected' : ''}>${escapar(d.nome)}</option>`).join('')}
            </select>
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="bBotao${i}">Texto do botão</label>
            <input class="entrada" id="bBotao${i}" data-campo="textoBotao" maxlength="30"
                   placeholder="Ex.: Ver novidades" value="${escapar(banner.textoBotao)}" />
          </div>
          <div class="campo col-cheia" data-site ${banner.destino === 'site' ? '' : 'hidden'}>
            <label class="campo__rotulo" for="bSite${i}">Endereço do site</label>
            <input class="entrada" id="bSite${i}" data-campo="site" type="url" maxlength="210"
                   placeholder="https://..." value="${escapar(banner.site)}" />
          </div>
        </div>
      </li>
    `).join('');

    // Campos de imagem (componente com upload próprio).
    $$('.item-editavel', listaBanners).forEach((item, i) => {
      const banner = rascunho.banners[i];
      [['imagem', 'Imagem para computador', 'Obrigatória. Larga, ex.: 1920 × 800 px.'],
       ['imagemCelular', 'Imagem para celular', 'Opcional. Ex.: 1080 × 810 px.']]
        .forEach(([campo, rotulo, dica]) => {
          const { elemento } = campoUploadImagem({
            rotulo, dica, valor: banner[campo],
            aoMudar: (img) => {
              if (img?.id) enviadas.push(img.id);
              banner[campo] = img;
              atualizar();
            },
          });
          $(`[data-upload="${campo}"]`, item).append(elemento);
        });
    });
  }

  function pintarSecoes() {
    const total = rascunho.secoes.length;
    listaSecoes.innerHTML = rascunho.secoes.map((secao, i) => {
      const tipo = TIPOS_SECAO[secao.tipo];
      const fixa = secao.tipo === 'produtos';
      const comTextos = !['abertura'].includes(secao.tipo);
      return `
        <li class="item-editavel ${secao.ativa ? '' : 'item-editavel--desligado'}" data-indice="${i}">
          <div class="item-editavel__topo">
            <span class="item-editavel__titulo">
              <strong>${escapar(tipo.nome)}</strong>
              <span class="campo__dica">${escapar(tipo.descricao)}</span>
            </span>
            <label class="interruptor">
              <input type="checkbox" data-campo="ativa" ${secao.ativa ? 'checked' : ''} ${fixa ? 'disabled' : ''}
                     aria-label="Mostrar a seção ${escapar(tipo.nome)}" /> ${fixa ? 'Sempre ligada' : 'Ligada'}
            </label>
            ${botoesOrdem('secao', i, total, `a seção ${tipo.nome}`)}
          </div>
          ${comTextos ? `
            <div class="grade-form grade-form--2">
              <div class="campo">
                <label class="campo__rotulo" for="sTitulo${i}">Título${secao.tipo === 'banners' ? ' (opcional)' : ''}</label>
                <input class="entrada" id="sTitulo${i}" data-campo="titulo" maxlength="80" value="${escapar(secao.titulo)}" />
              </div>
              <div class="campo">
                <label class="campo__rotulo" for="sDescricao${i}">Frase de apoio (opcional)</label>
                <input class="entrada" id="sDescricao${i}" data-campo="descricao" maxlength="200" value="${escapar(secao.descricao)}" />
              </div>
              ${fixa ? `
                <div class="campo">
                  <label class="campo__rotulo" for="sLayout${i}">Mostrar os produtos em</label>
                  <select class="selecao" id="sLayout${i}" data-campo="layout">
                    <option value="grade" ${secao.layout === 'grade' ? 'selected' : ''}>Grade (fotos grandes)</option>
                    <option value="lista" ${secao.layout === 'lista' ? 'selected' : ''}>Lista (foto ao lado)</option>
                  </select>
                </div>` : ''}
            </div>` : '<p class="campo__dica">Os textos da abertura ficam em "Design do site".</p>'}
        </li>
      `;
    }).join('');
  }

  // ---------------------------------------------------------------- lógica

  function atualizar() {
    barra.alternar(sujo());
    previa.atualizar();
  }

  function sujo() {
    return JSON.stringify(paraEnvio(rascunho)) !== JSON.stringify(paraEnvio(recortar(salvo)));
  }

  /** Confere o que o servidor também recusaria, com mensagem para o admin. */
  function problema() {
    for (const [i, b] of rascunho.banners.entries()) {
      if (!b.imagem?.id) return `O banner ${i + 1} precisa de uma imagem para computador.`;
      if (b.destino === 'site' && !LINK_HTTPS.test(b.site.trim())) {
        return `O banner ${i + 1} leva para um site: use um endereço que comece com https://.`;
      }
      if (b.destino && !b.textoBotao.trim()) return `Escreva o texto do botão do banner ${i + 1}.`;
    }
    const site = rascunho.site.trim();
    if (site && !LINK_HTTPS.test(site)) return 'O site da loja precisa começar com https://.';
    return null;
  }

  /** Valida, mostra o que muda (e se houve mudança em outro lugar) e só então publica. */
  async function salvar() {
    const erro = problema();
    if (erro) {
      toastErro(erro);
      return;
    }
    let servidor = null;
    try { servidor = paraEnvio(recortar(await api.obterConfiguracoes())); } catch { /* segue sem o aviso */ }
    const ok = await confirmarPublicacao({
      rotulos: ROTULOS,
      publicado: paraEnvio(recortar(salvo)),
      rascunho: paraEnvio(rascunho),
      servidor,
    });
    if (ok) await publicar();
  }

  async function publicar() {
    try {
      const antes = idsDaConfig(salvo);
      const nova = await api.salvarConfiguracoes(paraEnvio(rascunho));
      Object.assign(salvo, nova);
      store.set({ config: nova });

      // Só agora, com a configuração nova salva, as imagens soltas podem sair.
      excluirNaoUsadas([...antes, ...enviadas], nova);
      enviadas = [];
      rascunho = recortar(salvo);
      pintarTudo();

      $('#carimboLoja', area).textContent = carimboDeSalvamento();
      toastSucesso('Loja publicada. As mudanças já estão no ar.');
    } catch (falha) {
      toastErro(falha.message ?? 'Não foi possível salvar.');
    }
  }

  async function descartar() {
    if (!(await confirmarDescarte())) return;
    excluirNaoUsadas(enviadas, salvo);
    enviadas = [];
    rascunho = recortar(salvo);
    pintarTudo();
    toastSucesso('Alterações descartadas.');
  }
}

/** Chamado pelo roteador ao sair da tela. */
export function encerrarMinhaLoja() {
  removerGuarda();
}

// ------------------------------------------------------------- conversões

function bannerVazio() {
  return { imagem: null, imagemCelular: null, titulo: '', texto: '', textoBotao: '', destino: '', site: '', ativo: true };
}

/** Config salva → rascunho editável (o link vira "destino" + endereço do site). */
function recortar(config) {
  const ref = (img) => (img?.id ? { id: img.id, url: img.url } : null);
  const rascunho = {
    banners: (config.banners ?? []).map((b) => {
      const link = b.linkBotao ?? '';
      const ehSite = link.startsWith('https://');
      return {
        imagem: ref(b.imagem),
        imagemCelular: ref(b.imagemCelular),
        titulo: b.titulo ?? '',
        texto: b.texto ?? '',
        textoBotao: b.textoBotao ?? '',
        destino: ehSite ? 'site' : link,
        site: ehSite ? link : '',
        ativo: b.ativo !== false,
      };
    }),
    secoes: normalizarSecoes(config.secoes),
  };
  CAMPOS_INFO.forEach((nome) => { rascunho[nome] = config[nome] ?? ''; });
  return rascunho;
}

/**
 * Rascunho → corpo enviado ao backend (imagens só pelo id).
 * Com comUrl, as imagens levam também o endereço (usado só pela prévia).
 */
function paraEnvio(rascunho, { comUrl = false } = {}) {
  const imagem = (ref) => (ref ? (comUrl ? { id: ref.id, url: ref.url } : { id: ref.id }) : null);
  const vazioNulo = (v) => (String(v ?? '').trim() ? String(v).trim() : null);
  const dados = {
    banners: rascunho.banners.map((b) => ({
      imagem: imagem(b.imagem),
      imagemCelular: imagem(b.imagemCelular),
      titulo: vazioNulo(b.titulo),
      texto: vazioNulo(b.texto),
      textoBotao: b.destino ? vazioNulo(b.textoBotao) : null,
      linkBotao: b.destino === 'site' ? vazioNulo(b.site) : (b.destino || null),
      ativo: b.ativo,
    })),
    secoes: rascunho.secoes.map((s) => ({
      tipo: s.tipo,
      ativa: s.ativa,
      titulo: vazioNulo(s.titulo),
      descricao: vazioNulo(s.descricao),
      ...(s.tipo === 'produtos' ? { layout: s.layout } : {}),
    })),
  };
  CAMPOS_INFO.forEach((nome) => { dados[nome] = String(rascunho[nome] ?? '').trim(); });
  return dados;
}

// ------------------------------------------------------------------ apoio

/** Botões ↑ ↓ com rótulo acessível; o primeiro não sobe e o último não desce. */
function botoesOrdem(tipo, indice, total, nome) {
  return `
    <span class="item-editavel__ordem">
      <button class="botao botao--contorno botao--icone" type="button" data-${tipo}="subir"
              aria-label="Subir ${escapar(nome)}" ${indice === 0 ? 'disabled' : ''}>↑</button>
      <button class="botao botao--contorno botao--icone" type="button" data-${tipo}="descer"
              aria-label="Descer ${escapar(nome)}" ${indice === total - 1 ? 'disabled' : ''}>↓</button>
    </span>
  `;
}

/** Depois de redesenhar, devolve o foco a um botão equivalente (não se perde o lugar). */
function focarApos(lista, indice, acao, alternativa = null) {
  const item = lista.querySelector(`[data-indice="${indice}"]`);
  const preferido = item?.querySelector(`[data-banner="${acao}"]:not(:disabled), [data-secao="${acao}"]:not(:disabled)`);
  const qualquer = item?.querySelector('.item-editavel__ordem button:not(:disabled)');
  (preferido || qualquer || alternativa)?.focus();
}
