/**
 * aparencia.js — "Design do site": tema, cor da marca, identidade visual
 * (logo, ícone, cores de apoio, fonte, botões e cards) e textos.
 *
 * O que essa tela resolve (e que a versão anterior não resolvia):
 *  - escolher uma cor agora recalcula hover, tom suave e COR DO TEXTO, então
 *    nenhuma combinação deixa botão ilegível (Heurística 5);
 *  - o contraste é medido e mostrado antes de salvar (Heurística 1);
 *  - existe prévia ao vivo de como a loja fica (Heurística 6: reconhecer em
 *    vez de lembrar);
 *  - sair sem salvar devolve tudo ao estado anterior (Heurística 3).
 */

import { $, $$, escapar } from '../utils/dom.js';
import { store } from '../state/store.js';
import * as api from '../api/mockApi.js';
import { montarPainel, cartao, barraDeAlteracoes, ligarAjudaContextual, carimboDeSalvamento } from './painel.js';
import {
  TEMAS, PALETA_SUGERIDA, aplicarTema, derivarPaleta, avaliarContraste,
  hexValido, limparPreferenciaVisitante, corPrimariaDoTema,
  FONTES, ESTILOS_BOTAO, ESTILOS_CARD, aplicarIdentidade, fundoLegivel,
} from '../modules/tema.js';
import { montarEditorComPrevia } from './previaAoVivo.js';
import { confirmarPublicacao, confirmarDescarte } from './publicacao.js';
import { campoUploadImagem } from '../ui/upload.js';
import { excluirNaoUsadas, idsDaConfig } from './imagensDaLoja.js';
import { registrarGuarda, removerGuarda } from '../modules/guardaSaida.js';
import { toastSucesso, toastErro } from '../ui/toast.js';

/** Grupos de botões de escolha única da identidade visual. "" = padrão do tema. */
const ESCOLHAS = [
  { campo: 'fonte', rotulo: 'Fonte', opcoes: FONTES.map((f) => ({ ...f, id: f.id === 'padrao' ? '' : f.id })) },
  { campo: 'estiloBotao', rotulo: 'Botões', opcoes: [{ id: '', nome: 'Padrão' }, ...ESTILOS_BOTAO] },
  { campo: 'estiloCard', rotulo: 'Cards dos produtos', opcoes: [{ id: '', nome: 'Padrão' }, ...ESTILOS_CARD] },
];

const CAMPOS_TEXTO = [
  'nomeLoja', 'logo', 'assinatura', 'bannerTitulo', 'bannerSubtitulo', 'textoRodape',
];

/** Nomes mostrados na confirmação de publicação. */
const ROTULOS = {
  tema: 'Tema', corPrimaria: 'Cor da marca', nomeLoja: 'Nome da loja', logo: 'Símbolo',
  assinatura: 'Assinatura', bannerTitulo: 'Título da abertura', bannerSubtitulo: 'Subtítulo da abertura',
  textoRodape: 'Texto do rodapé', 'identidade.logoImagem': 'Logo', 'identidade.favicon': 'Ícone da aba',
  'identidade.corSecundaria': 'Cor secundária', 'identidade.corFundo': 'Cor de fundo',
  'identidade.fonte': 'Fonte', 'identidade.estiloBotao': 'Estilo dos botões', 'identidade.estiloCard': 'Estilo dos cards',
};

export function renderizarAparencia(container) {
  const salvo = { ...(store.get().config ?? {}) };
  // O rascunho só aparece na prévia (iframe); o painel e a loja não mudam até publicar.
  const { formulario: area, previa } = montarEditorComPrevia(montarPainel(container, 'aparencia'), {
    obterConfig: () => ({ ...salvo, ...rascunho, identidade: { ...rascunho.identidade } }),
    temAlteracoes: () => sujo(),
  });

  // Rascunho: o que está na tela agora. Só vira config de verdade ao salvar.
  let rascunho = recortar(salvo);
  // Imagens enviadas nesta tela e ainda não salvas (apagadas se descartar).
  let enviadas = [];

  area.innerHTML = `
    ${cartao({
      titulo: 'Tema do site',
      descricao: 'Troca todas as cores de uma vez. A prévia abaixo atualiza na hora.',
      ajuda: 'O tema define fundo, superfícies, bordas e a cor principal. Você pode ficar só com o tema ou trocar a cor da marca no cartão seguinte.',
      corpo: `
        <div class="temas" id="seletorTemas" role="group" aria-label="Escolher tema">
          ${TEMAS.map((tema) => `
            <button class="tema-opcao" type="button" data-tema-id="${tema.id}" aria-pressed="false">
              <span class="tema-opcao__amostras" aria-hidden="true">
                ${tema.amostras.map((cor) => `<span class="tema-opcao__amostra" style="background:${cor}"></span>`).join('')}
              </span>
              <span class="tema-opcao__nome">${tema.nome}</span>
              <span class="tema-opcao__descricao">${tema.descricao}</span>
            </button>
          `).join('')}
        </div>
      `,
    })}

    ${cartao({
      titulo: 'Cor da marca',
      descricao: 'Opcional. Se escolher uma cor, ela substitui a cor principal do tema.',
      ajuda: 'O sistema calcula sozinho o tom de passar o mouse, o fundo suave dos selos e se o texto do botão deve ser branco ou escuro. O medidor de contraste segue a norma WCAG 2.1.',
      corpo: `
        <div class="paleta" id="paletaSugerida" role="group" aria-label="Cores sugeridas">
          ${PALETA_SUGERIDA.map((cor) => `
            <button class="paleta__item" type="button" data-cor="${cor.hex}"
                    title="${cor.nome}" aria-label="${cor.nome}" aria-pressed="false">
              <span class="paleta__amostra" style="background:${cor.hex}"></span>
              <span class="paleta__nome">${cor.nome}</span>
            </button>
          `).join('')}
        </div>

        <div class="cor-controles">
          <div class="campo">
            <label class="campo__rotulo" for="apCor">Escolher outra cor</label>
            <div class="cor-entrada">
              <input class="entrada-cor" id="apCor" type="color" value="#bd4572"
                     aria-describedby="apContraste" />
              <input class="entrada entrada--hex" id="apCorHex" type="text" maxlength="7"
                     spellcheck="false" placeholder="#bd4572" aria-label="Código da cor em hexadecimal" />
              <button class="botao botao--contorno botao--pequeno" type="button" id="btnLimparCor">
                Usar a cor do tema
              </button>
            </div>
          </div>

          <div class="medidor" id="apContraste" aria-live="polite"></div>
        </div>
      `,
    })}

    ${cartao({
      titulo: 'Identidade visual',
      descricao: 'Logo, ícone da aba, cores de apoio, fonte e o formato de botões e cards.',
      ajuda: 'O logo em imagem substitui o símbolo em texto no topo da loja. O ícone aparece na aba do navegador. A cor secundária pinta a abertura e o selo de categoria; a cor de fundo só é usada se o texto continuar legível sobre ela. As fontes são do próprio aparelho: nada é baixado.',
      corpo: `
        <div class="grade-form grade-form--2">
          <div id="apLogoImagem"></div>
          <div id="apFavicon"></div>

          <div class="campo">
            <label class="campo__rotulo" for="apSecundaria">Cor secundária</label>
            <div class="cor-entrada">
              <input class="entrada-cor" id="apSecundaria" type="color" value="#ffe7f0" />
              <input class="entrada entrada--hex" id="apSecundariaHex" type="text" maxlength="7"
                     spellcheck="false" placeholder="sem cor" aria-label="Código da cor secundária" />
              <button class="botao botao--contorno botao--pequeno" type="button" data-limpar="corSecundaria">
                Sem cor secundária
              </button>
            </div>
          </div>

          <div class="campo">
            <label class="campo__rotulo" for="apFundo">Cor de fundo</label>
            <div class="cor-entrada">
              <input class="entrada-cor" id="apFundo" type="color" value="#ffffff" aria-describedby="apFundoAviso" />
              <input class="entrada entrada--hex" id="apFundoHex" type="text" maxlength="7"
                     spellcheck="false" placeholder="do tema" aria-label="Código da cor de fundo" />
              <button class="botao botao--contorno botao--pequeno" type="button" data-limpar="corFundo">
                Usar o fundo do tema
              </button>
            </div>
            <span class="campo__dica" id="apFundoAviso" aria-live="polite"></span>
          </div>

          ${ESCOLHAS.map(({ campo, rotulo, opcoes }) => `
            <fieldset class="campo col-cheia escolha">
              <legend class="campo__rotulo">${rotulo}</legend>
              <div class="escolha__opcoes">
                ${opcoes.map((op) => `
                  <button class="escolha__opcao" type="button" data-escolha="${campo}" data-valor="${op.id}"
                          aria-pressed="false" ${campo === 'fonte' && op.id ? `data-fonte="${op.id}"` : ''}>
                    <span class="escolha__nome">${escapar(op.nome)}</span>
                    ${op.descricao ? `<span class="escolha__descricao">${escapar(op.descricao)}</span>` : ''}
                  </button>`).join('')}
              </div>
            </fieldset>`).join('')}
        </div>
      `,
    })}

    ${cartao({
      titulo: 'Identidade e textos',
      descricao: 'Nome, símbolo e as frases que aparecem na página pública.',
      ajuda: 'Tudo aqui é livre: nada está fixo no código. O símbolo pode ser um emoji (🧁, 🍰, 🎂) ou duas letras.',
      corpo: `
        <form class="grade-form grade-form--2" id="formAparencia">
          <div class="campo">
            <label class="campo__rotulo" for="apNome">Nome da loja</label>
            <input class="entrada" id="apNome" name="nomeLoja" maxlength="40" />
          </div>

          <div class="campo">
            <label class="campo__rotulo" for="apLogo">Símbolo / logo</label>
            <input class="entrada" id="apLogo" name="logo" maxlength="4" />
            <span class="campo__dica">Um emoji ou até 4 caracteres.</span>
          </div>

          <div class="campo col-cheia">
            <label class="campo__rotulo" for="apAssinatura">Assinatura curta</label>
            <input class="entrada" id="apAssinatura" name="assinatura" maxlength="40" />
            <span class="campo__dica">Aparece embaixo do nome, no rodapé e no login.</span>
          </div>

          <div class="campo col-cheia">
            <label class="campo__rotulo" for="apBannerTitulo">Título do banner</label>
            <input class="entrada" id="apBannerTitulo" name="bannerTitulo" maxlength="90" />
          </div>

          <div class="campo col-cheia">
            <label class="campo__rotulo" for="apBannerSub">Subtítulo do banner</label>
            <textarea class="area-texto" id="apBannerSub" name="bannerSubtitulo"
                      rows="2" maxlength="160"></textarea>
          </div>

          <div class="campo col-cheia">
            <label class="campo__rotulo" for="apRodape">Texto do rodapé</label>
            <input class="entrada" id="apRodape" name="textoRodape" maxlength="120" />
          </div>
        </form>
      `,
    })}

    <p class="painel__carimbo" id="carimboAparencia"></p>
  `;

  ligarAjudaContextual(area);

  const formulario = $('#formAparencia', area);
  const campoCor = $('#apCor', area);
  const campoHex = $('#apCorHex', area);
  const barra = barraDeAlteracoes({ aoSalvar: salvar, aoDescartar: descartar });

  const DADOS_IMAGEM = {
    logoImagem: { rotulo: 'Logo da loja (imagem)', dica: 'PNG com fundo transparente fica melhor. Altura exibida: 40 px.' },
    favicon: { rotulo: 'Ícone da aba do navegador', dica: 'Quadrado, de 64 × 64 a 512 × 512 px.' },
  };
  const camposImagem = {
    logoImagem: recriarCampo('logoImagem', null),
    favicon: recriarCampo('favicon', null),
  };

  /** (Re)cria o campo de upload com o valor do rascunho, no lugar do anterior. */
  function recriarCampo(campo, anterior) {
    const novo = campoUploadImagem({
      ...DADOS_IMAGEM[campo],
      valor: rascunho.identidade[campo],
      aoMudar: (img) => mudarImagem(campo, img),
    });
    if (anterior) anterior.elemento.replaceWith(novo.elemento);
    else $(campo === 'logoImagem' ? '#apLogoImagem' : '#apFavicon', area).append(novo.elemento);
    return novo;
  }

  function mudarImagem(campo, imagem) {
    if (imagem?.id) enviadas.push(imagem.id);
    rascunho.identidade[campo] = imagem;
    sincronizar();
  }

  // Cores de apoio: seletor + campo hex, com "limpar".
  [['corSecundaria', '#apSecundaria', '#apSecundariaHex'], ['corFundo', '#apFundo', '#apFundoHex']]
    .forEach(([campo, seletor, seletorHex]) => {
      $(seletor, area).addEventListener('input', (e) => {
        rascunho.identidade[campo] = e.target.value;
        sincronizar();
      });
      $(seletorHex, area).addEventListener('input', (e) => {
        const valor = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`;
        if (hexValido(valor)) {
          rascunho.identidade[campo] = valor.toLowerCase();
          sincronizar({ preservarHex: true });
        }
      });
    });

  area.addEventListener('click', (e) => {
    const limpar = e.target.closest('[data-limpar]');
    if (limpar) {
      rascunho.identidade[limpar.dataset.limpar] = '';
      sincronizar();
      return;
    }
    const escolha = e.target.closest('[data-escolha]');
    if (escolha) {
      rascunho.identidade[escolha.dataset.escolha] = escolha.dataset.valor;
      sincronizar();
    }
  });

  // ------------------------------------------------------------- eventos

  $$('.tema-opcao', area).forEach((botao) => {
    botao.addEventListener('click', () => {
      rascunho.tema = botao.dataset.temaId;
      sincronizar();
    });
  });

  $$('.paleta__item', area).forEach((botao) => {
    botao.addEventListener('click', () => {
      rascunho.corPrimaria = botao.dataset.cor;
      sincronizar();
    });
  });

  campoCor.addEventListener('input', () => {
    rascunho.corPrimaria = campoCor.value;
    sincronizar();
  });

  campoHex.addEventListener('input', () => {
    const valor = campoHex.value.startsWith('#') ? campoHex.value : `#${campoHex.value}`;
    if (hexValido(valor)) {
      rascunho.corPrimaria = valor.toLowerCase();
      sincronizar({ preservarHex: true });
    }
  });

  $('#btnLimparCor', area).addEventListener('click', () => {
    rascunho.corPrimaria = '';
    sincronizar();
  });

  formulario.addEventListener('input', () => {
    CAMPOS_TEXTO.forEach((nome) => {
      const campo = formulario.querySelector(`[name="${nome}"]`);
      if (campo) rascunho[nome] = campo.value;
    });
    sincronizar();
  });

  registrarGuarda({
    temAlteracoes: () => sujo(),
    aoDescartar: () => excluirNaoUsadas(enviadas, salvo),
    titulo: 'Design não salvo',
    mensagem: 'As mudanças de tema, cor e textos ainda não foram salvas. Sair agora descarta tudo.',
  });

  preencherFormulario();
  sincronizar();

  // -------------------------------------------------------------- lógica

  function recortar(origem) {
    const alvo = { tema: origem.tema ?? 'nan', corPrimaria: origem.corPrimaria ?? '' };
    const id = origem.identidade ?? {};
    const ref = (img) => (img?.id ? { id: img.id, url: img.url } : null);
    alvo.identidade = {
      logoImagem: ref(id.logoImagem),
      favicon: ref(id.favicon),
      corSecundaria: id.corSecundaria ?? '',
      corFundo: id.corFundo ?? '',
      // Fonte desconhecida (ex.: "arredondada", removida) vira Padrão.
      fonte: FONTES.some((f) => f.id === id.fonte && f.id !== 'padrao') ? id.fonte : '',
      estiloBotao: id.estiloBotao ?? '',
      estiloCard: id.estiloCard ?? '',
    };
    CAMPOS_TEXTO.forEach((nome) => { alvo[nome] = origem[nome] ?? ''; });
    return alvo;
  }

  function sujo() {
    return JSON.stringify(rascunho) !== JSON.stringify(recortar(salvo));
  }

  function preencherFormulario() {
    CAMPOS_TEXTO.forEach((nome) => {
      const campo = formulario.querySelector(`[name="${nome}"]`);
      if (campo) campo.value = rascunho[nome] ?? '';
    });
  }

  /** Redesenha os indicadores e manda o rascunho para a prévia. */
  function sincronizar({ preservarHex = false } = {}) {
    pintarIdentidade(preservarHex);

    $$('.tema-opcao', area).forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.temaId === rascunho.tema))
    );
    $$('.paleta__item', area).forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.cor === rascunho.corPrimaria))
    );

    const corAtual = rascunho.corPrimaria || corPrimariaDoTema(rascunho.tema);
    campoCor.value = hexValido(corAtual) ? corAtual : '#bd4572';
    if (!preservarHex) campoHex.value = rascunho.corPrimaria || '';
    campoHex.placeholder = corAtual;

    pintarMedidor(corAtual);
    previa.atualizar();
    barra.alternar(sujo());
  }

  function pintarIdentidade(preservarHex) {
    const { identidade } = rascunho;
    [['corSecundaria', '#apSecundaria', '#apSecundariaHex', '#ffe7f0'], ['corFundo', '#apFundo', '#apFundoHex', '#ffffff']]
      .forEach(([campo, seletor, seletorHex, padrao]) => {
        $(seletor, area).value = hexValido(identidade[campo]) ? identidade[campo] : padrao;
        if (!preservarHex) $(seletorHex, area).value = identidade[campo] || '';
      });

    const aviso = $('#apFundoAviso', area);
    if (!identidade.corFundo) aviso.textContent = 'Vazio: usa o fundo do tema.';
    else if (rascunho.tema === 'escuro') aviso.textContent = 'No tema escuro a loja usa o fundo do tema.';
    else aviso.textContent = fundoLegivel(identidade.corFundo, rascunho.tema)
      ? 'Contraste bom com o texto da loja.'
      : 'Contraste baixo com o texto: esta cor não será usada. Escolha um tom mais claro.';

    $$('[data-escolha]', area).forEach((b) =>
      b.setAttribute('aria-pressed', String((identidade[b.dataset.escolha] ?? '') === b.dataset.valor))
    );
  }

  function pintarMedidor(cor) {
    const alvo = $('#apContraste', area);
    const paleta = derivarPaleta(cor, rascunho.tema === 'escuro');
    const nota = avaliarContraste(paleta.primaria, paleta.contraste);

    alvo.className = `medidor ${nota.ok ? 'medidor--ok' : 'medidor--alerta'}`;
    alvo.innerHTML = `
      <span class="medidor__selo" style="background:${paleta.primaria}; color:${paleta.contraste}">
        ${nota.ok ? '✓' : '!'} Botão
      </span>
      <span class="medidor__texto">
        <strong>${nota.recado}</strong>
        <span>Contraste ${nota.razao.toFixed(1)}:1 · ${nota.nivel} · texto ${
          paleta.contraste === '#ffffff' ? 'branco' : 'escuro'
        } escolhido automaticamente</span>
      </span>
    `;
  }

  // --------------------------------------------------------------- ações

  /** Pergunta antes de publicar (mostra o que muda e se houve mudança em outro lugar). */
  async function salvar() {
    let servidor = null;
    try { servidor = recortar(await api.obterConfiguracoes()); } catch { /* segue sem o aviso */ }
    const ok = await confirmarPublicacao({
      rotulos: ROTULOS,
      publicado: normalizado(recortar(salvo)),
      rascunho: normalizado(rascunho),
      servidor: servidor && normalizado(servidor),
    });
    if (ok) await publicar();
  }

  async function publicar() {
    try {
      const antes = idsDaConfig(salvo);
      const nova = await api.salvarConfiguracoes(normalizado(rascunho));
      Object.assign(salvo, nova);
      store.set({ config: nova });

      limparPreferenciaVisitante();
      aplicarTema(nova.tema, nova.corPrimaria);
      aplicarIdentidade(nova.identidade);

      // Só agora, com a nova aparência salva, as imagens trocadas podem sair.
      excluirNaoUsadas([...antes, ...enviadas], nova);
      enviadas = [];
      rascunho = recortar(salvo);

      $('#carimboAparencia', area).textContent = carimboDeSalvamento();
      barra.esconder();
      previa.atualizar();
      toastSucesso('Design publicado. A loja já está com a cara nova.');
    } catch (erro) {
      toastErro(erro.message ?? 'Não foi possível salvar.');
    }
  }

  async function descartar() {
    if (!(await confirmarDescarte())) return;
    excluirNaoUsadas(enviadas, salvo);
    enviadas = [];
    rascunho = recortar(salvo);
    camposImagem.logoImagem = recriarCampo('logoImagem', camposImagem.logoImagem);
    camposImagem.favicon = recriarCampo('favicon', camposImagem.favicon);
    preencherFormulario();
    sincronizar();
    toastSucesso('Alterações descartadas.');
  }
}

/** Forma comparável (e enviada ao backend): identidade com vazios nulos e imagens só pelo id. */
const normalizado = (dados) => ({ ...dados, identidade: paraEnvio(dados.identidade) });

/** Vazio vira null: o backend guarda só o que foi escolhido. */
function paraEnvio(identidade) {
  const vazioNulo = (v) => v || null;
  return {
    logoImagem: identidade.logoImagem ? { id: identidade.logoImagem.id } : null,
    favicon: identidade.favicon ? { id: identidade.favicon.id } : null,
    corSecundaria: vazioNulo(identidade.corSecundaria),
    corFundo: vazioNulo(identidade.corFundo),
    fonte: vazioNulo(identidade.fonte),
    estiloBotao: vazioNulo(identidade.estiloBotao),
    estiloCard: vazioNulo(identidade.estiloCard),
  };
}

/** Chamado pelo roteador ao sair da tela. */
export function encerrarAparencia() {
  removerGuarda();
}
