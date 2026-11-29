/**
 * secoesLoja.js — HTML das seções da página inicial, na ordem configurada.
 *
 * Cada seção ligada vira um bloco; seções sem conteúdo (sem banners, sem
 * texto do "Sobre", sem nenhum contato) não aparecem, para a página nunca
 * mostrar um espaço vazio. A de produtos sempre aparece.
 */

import { escapar } from '../utils/dom.js';
import { whatsappLojaValido, somenteDigitos } from '../utils/format.js';
import { normalizarSecoes, bannersVisiveis } from './secoes.js';

/** Monta todas as seções ligadas. */
export function htmlSecoes(config) {
  return normalizarSecoes(config?.secoes)
    .filter((secao) => secao.ativa)
    .map((secao) => MONTADORES[secao.tipo]?.(config, secao) ?? '')
    .join('');
}

/** Layout da lista de produtos configurado ("grade" ou "lista"). */
export const layoutProdutos = (config) =>
  normalizarSecoes(config?.secoes).find((s) => s.tipo === 'produtos')?.layout ?? 'grade';

const MONTADORES = {
  abertura: htmlAbertura,
  banners: htmlBanners,
  produtos: htmlProdutos,
  sobre: htmlSobre,
  contato: htmlContato,
};

function htmlAbertura(config) {
  return `
    <section class="banner" aria-labelledby="tituloAbertura">
      <div class="container banner__grade">
        <div class="banner__conteudo">
          <h1 class="banner__titulo" id="tituloAbertura">${escapar(config?.bannerTitulo ?? '')}</h1>
          <p class="banner__subtitulo">${escapar(config?.bannerSubtitulo ?? '')}</p>
          <button class="botao botao--primario botao--grande banner__acao" type="button" data-ir-secao="cardapio">
            Ver cardápio
          </button>
        </div>
        <ul class="vitrine" id="vitrine" aria-label="Alguns produtos do cardápio" hidden></ul>
      </div>
    </section>
  `;
}

function htmlBanners(config, secao) {
  const banners = bannersVisiveis(config?.banners);
  if (!banners.length) return '';
  const varios = banners.length > 1;
  const rotulo = secao.titulo || 'Destaques da loja';

  return `
    <section class="secao-banners container" aria-label="${escapar(rotulo)}">
      ${secao.titulo ? `<h2 class="secao-banners__titulo">${escapar(secao.titulo)}</h2>` : ''}
      <div class="carrossel" data-carrossel-raiz>
        <ul class="carrossel__trilho" ${varios ? 'tabindex="0" aria-roledescription="carrossel"' : ''}
            aria-label="${escapar(rotulo)}">
          ${banners.map((banner, i) => slide(banner, i, banners.length, config)).join('')}
        </ul>
        ${varios ? `
          <div class="carrossel__controles">
            <button class="botao botao--contorno carrossel__seta" type="button" data-carrossel="anterior"
                    aria-label="Banner anterior">‹</button>
            <div class="carrossel__pontos">
              ${banners.map((_, i) => `
                <button class="carrossel__ponto" type="button" aria-label="Ir para o banner ${i + 1}"
                        aria-current="${i === 0}"></button>`).join('')}
            </div>
            <button class="botao botao--contorno carrossel__seta" type="button" data-carrossel="proximo"
                    aria-label="Próximo banner">›</button>
          </div>` : ''}
      </div>
    </section>
  `;
}

function slide(banner, indice, total, config) {
  const temLegenda = banner.titulo || banner.texto || botaoBanner(banner, config);
  const alt = banner.titulo || `Banner ${indice + 1}`;
  return `
    <li class="carrossel__slide" aria-roledescription="slide" aria-label="${indice + 1} de ${total}">
      <picture class="carrossel__imagem">
        ${banner.imagemCelular?.url
          ? `<source media="(max-width: 639px)" srcset="${escapar(banner.imagemCelular.url)}" />` : ''}
        <img src="${escapar(banner.imagem.url)}" alt="${temLegenda ? '' : escapar(alt)}"
             ${indice === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} />
      </picture>
      ${temLegenda ? `
        <div class="carrossel__legenda">
          ${banner.titulo ? `<p class="carrossel__titulo">${escapar(banner.titulo)}</p>` : ''}
          ${banner.texto ? `<p class="carrossel__texto">${escapar(banner.texto)}</p>` : ''}
          ${botaoBanner(banner, config)}
        </div>` : ''}
    </li>
  `;
}

/** Botão do banner: âncora interna, WhatsApp da loja ou site https. */
function botaoBanner(banner, config) {
  const texto = banner.textoBotao?.trim();
  const link = banner.linkBotao ?? '';
  if (!texto || !link) return '';

  const classe = 'botao botao--primario botao--grande';
  const interno = link.match(/^#(cardapio|contato|sobre)$/);
  if (interno) {
    return `<button class="${classe}" type="button" data-ir-secao="${interno[1]}">${escapar(texto)}</button>`;
  }
  const externo = link === 'whatsapp' ? linkWhatsapp(config) : (/^https:\/\//.test(link) ? link : '');
  if (!externo) return '';
  return `<a class="${classe}" href="${escapar(externo)}" target="_blank" rel="noopener noreferrer">${escapar(texto)}</a>`;
}

function htmlProdutos(config, secao) {
  return `
    <section class="secao container" aria-labelledby="tituloCatalogo" id="cardapio">
      <div class="secao__cabecalho">
        <div>
          <h2 id="tituloCatalogo" tabindex="-1">${escapar(secao.titulo || 'Cardápio')}</h2>
          ${secao.descricao ? `<p class="secao__descricao">${escapar(secao.descricao)}</p>` : ''}
        </div>
        <p class="secao__contagem" id="contagemProdutos" aria-live="polite"></p>
      </div>

      <div class="filtros">
        <div class="busca">
          <svg class="busca__icone" viewBox="0 0 24 24" width="18" height="18" fill="none"
               stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4.3-4.3"></path>
          </svg>
          <label class="sr-only" for="campoBusca">Buscar produtos</label>
          <input class="entrada" id="campoBusca" type="search" autocomplete="off"
                 placeholder="Buscar brigadeiro, bolo, trufa..." />
        </div>
        <div class="chips" id="chipsCategorias" role="group" aria-label="Filtrar por categoria"></div>
      </div>

      <div class="grade-produtos ${secao.layout === 'lista' ? 'grade-produtos--lista' : ''}" id="gradeProdutos"></div>
    </section>
  `;
}

function htmlSobre(config, secao) {
  if (!config?.descricaoLoja?.trim()) return '';
  return `
    <section class="secao container" aria-labelledby="tituloSobre" id="sobre">
      <div class="secao__cabecalho">
        <div>
          <h2 id="tituloSobre" tabindex="-1">${escapar(secao.titulo || 'Sobre a loja')}</h2>
          ${secao.descricao ? `<p class="secao__descricao">${escapar(secao.descricao)}</p>` : ''}
        </div>
      </div>
      <p class="secao-sobre__texto">${escapar(config.descricaoLoja)}</p>
    </section>
  `;
}

function htmlContato(config, secao) {
  const itens = itensDeContato(config);
  if (!itens.length) return '';
  return `
    <section class="secao container" aria-labelledby="tituloContato" id="contato">
      <div class="secao__cabecalho">
        <div>
          <h2 id="tituloContato" tabindex="-1">${escapar(secao.titulo || 'Fale com a gente')}</h2>
          ${secao.descricao ? `<p class="secao__descricao">${escapar(secao.descricao)}</p>` : ''}
        </div>
      </div>
      <ul class="contato-lista">
        ${itens.map(({ icone, rotulo, texto, href }) => `
          <li>
            ${href
              ? `<a class="contato-item" href="${escapar(href)}" target="_blank" rel="noopener noreferrer">`
              : '<div class="contato-item">'}
              <span class="contato-item__icone" aria-hidden="true">${icone}</span>
              <span><span class="contato-item__rotulo">${escapar(rotulo)}</span>${escapar(texto)}</span>
            ${href ? '</a>' : '</div>'}
          </li>`).join('')}
      </ul>
    </section>
  `;
}

// ------------------------------------------------------------- contatos

/** Contatos e redes da loja (usado na seção Contato e no rodapé). */
export function itensDeContato(config = {}) {
  const itens = [];
  const whatsapp = linkWhatsapp(config);
  if (whatsapp) itens.push({ icone: '💬', rotulo: 'WhatsApp', texto: 'Enviar mensagem', href: whatsapp });
  if (config.contatoTelefone) {
    const digitos = somenteDigitos(config.contatoTelefone);
    itens.push({ icone: '📞', rotulo: 'Telefone', texto: config.contatoTelefone, href: digitos.length >= 8 ? `tel:${digitos}` : '' });
  }
  redesSociais(config).forEach((rede) => itens.push(rede));
  if (config.endereco) itens.push({ icone: '📍', rotulo: 'Endereço', texto: config.endereco, href: '' });
  if (config.horarioAtendimento) itens.push({ icone: '🕒', rotulo: 'Horário', texto: config.horarioAtendimento, href: '' });
  return itens;
}

/** Redes sociais com link montado a partir do @ (só caracteres seguros). */
export function redesSociais(config = {}) {
  const perfil = (valor) => {
    const nome = String(valor ?? '').trim().replace(/^@/, '');
    return /^[A-Za-z0-9._-]{1,60}$/.test(nome) ? nome : '';
  };
  const redes = [];
  const instagram = perfil(config.contatoInstagram);
  if (instagram) redes.push({ icone: '📷', rotulo: 'Instagram', texto: `@${instagram}`, href: `https://www.instagram.com/${instagram}` });
  const facebook = perfil(config.facebook);
  if (facebook) redes.push({ icone: '👍', rotulo: 'Facebook', texto: facebook, href: `https://www.facebook.com/${facebook}` });
  const tiktok = perfil(config.tiktok);
  if (tiktok) redes.push({ icone: '🎵', rotulo: 'TikTok', texto: `@${tiktok}`, href: `https://www.tiktok.com/@${tiktok}` });
  if (/^https:\/\/[^\s<>"]+$/.test(config.site ?? '')) {
    redes.push({ icone: '🌐', rotulo: 'Site', texto: config.site.replace(/^https:\/\//, ''), href: config.site });
  }
  return redes;
}

function linkWhatsapp(config) {
  return whatsappLojaValido(config?.whatsapp) ? `https://wa.me/${config.whatsapp}` : '';
}
