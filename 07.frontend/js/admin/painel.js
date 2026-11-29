/**
 * painel.js — casca do painel administrativo.
 *
 * Além do topo e das abas, oferece dois recursos usados por todas as telas:
 *  - barraDeAlteracoes(): faixa fixa "você tem alterações não salvas"
 *    (Heurística 1: o sistema mostra o estado; Heurística 3: dá saída);
 *  - cartao(): cabeçalho padronizado com botão de ajuda contextual
 *    (Heurística 4: consistência; Heurística 10: ajuda no lugar certo).
 */

import { $, criar, escapar } from '../utils/dom.js';
import { store } from '../state/store.js';
import { sair, sessaoAtual } from './auth.js';
import { navegar } from '../modules/router.js';
import { confirmar, abrirModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';

const ABAS = [
  { id: 'produtos',      rota: '/admin/produtos',      icone: '🧁', titulo: 'Cardápio' },
  { id: 'pedidos-recebidos', rota: '/admin/pedidos-recebidos', icone: '🧾', titulo: 'Pedidos recebidos' },
  { id: 'aparencia',     rota: '/admin/aparencia',     icone: '🎨', titulo: 'Design do site' },
  { id: 'loja',          rota: '/admin/loja',          icone: '🏪', titulo: 'Minha loja' },
  { id: 'pedido',        rota: '/admin/pedido',        icone: '💬', titulo: 'Pedido e WhatsApp' },
  { id: 'atendimento',   rota: '/admin/atendimento',   icone: '💌', titulo: 'Atendimento e FAQ' },
  { id: 'ajuda',         rota: '/admin/ajuda',         icone: '❓', titulo: 'Como usar o painel' },
];

/**
 * Monta a casca e devolve o container onde a seção deve se desenhar.
 * @returns {HTMLElement}
 */
export function montarPainel(container, abaAtiva) {
  const config = store.get().config ?? {};
  const sessao = sessaoAtual();
  const aba = ABAS.find((a) => a.id === abaAtiva);

  container.innerHTML = `
    <div class="painel">
      <header class="painel__topo">
        <div class="painel__identidade">
          <span class="painel__logo" aria-hidden="true">${escapar(config.logo ?? '🧁')}</span>
          <div>
            <h1 class="painel__titulo">${escapar(config.nomeLoja ?? 'Minha loja')}</h1>
            <p class="painel__caminho">Painel · ${escapar(aba?.titulo ?? '')}</p>
          </div>
          <span class="painel__etiqueta">Admin</span>
        </div>

        <div class="painel__acoes">
          <span class="painel__usuario" title="Sessão atual">👤 ${escapar(sessao?.usuario ?? '')}</span>
          <a class="botao botao--contorno botao--pequeno" href="#/" data-link>Ver a loja</a>
          <button class="botao botao--fantasma botao--pequeno" type="button" id="btnSair">Sair</button>
        </div>
      </header>

      <div class="painel__conteudo">
        <nav class="abas" aria-label="Seções do painel">
          <!-- Celular: as seções ficam num menu que abre por este botão (nada escondido em rolagem lateral). -->
          <button class="abas__menu" type="button" aria-expanded="false" aria-controls="listaAbas">
            <span class="abas__icone" aria-hidden="true">${aba?.icone ?? ''}</span>
            <span class="abas__menu-texto">${escapar(aba?.titulo ?? 'Seções')}</span>
            <span class="abas__menu-dica">Trocar de seção</span>
            <span class="abas__seta" aria-hidden="true">▾</span>
          </button>
          <div class="abas__lista" id="listaAbas">
          ${ABAS.map((item) => `
            <a class="abas__item" href="#${item.rota}" data-link
               ${item.id === abaAtiva ? 'aria-current="page"' : ''}>
              <span class="abas__icone" aria-hidden="true">${item.icone}</span>
              <span>${item.titulo}</span>
            </a>
          `).join('')}
          </div>
        </nav>

        <div class="painel__area" id="painelArea"></div>
      </div>

      <div class="barra-alteracoes" id="barraAlteracoes" hidden role="status">
        <span class="barra-alteracoes__texto">
          <span aria-hidden="true">●</span> Você tem alterações não salvas
        </span>
        <span class="barra-alteracoes__acoes">
          <button class="botao botao--fantasma botao--pequeno" type="button" data-barra="descartar">
            Descartar
          </button>
          <button class="botao botao--primario botao--pequeno" type="button" data-barra="salvar">
            Salvar agora
          </button>
        </span>
      </div>
    </div>
  `;

  ligarMenuDeAbas($('.abas', container));

  $('#btnSair', container).addEventListener('click', async () => {
    const ok = await confirmar({
      titulo: 'Sair do painel',
      mensagem: 'Você voltará para a loja e precisará entrar de novo para editar.',
      textoConfirmar: 'Sair',
      perigo: false,
    });
    if (!ok) return;
    sair();
    toast('Sessão encerrada.');
    navegar('/', { substituir: true });
  });

  return $('#painelArea', container);
}

/** Abre e fecha o menu de seções do celular (Esc fecha e devolve o foco ao botão). */
function ligarMenuDeAbas(nav) {
  const botao = $('.abas__menu', nav);
  const alternar = (abrir) => {
    nav.classList.toggle('abas--aberta', abrir);
    botao.setAttribute('aria-expanded', String(abrir));
  };
  botao.addEventListener('click', () => {
    const abrir = !nav.classList.contains('abas--aberta');
    alternar(abrir);
    if (abrir) $('.abas__item[aria-current="page"]', nav)?.focus();
  });
  nav.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !nav.classList.contains('abas--aberta')) return;
    e.stopPropagation();
    alternar(false);
    botao.focus();
  });
}

/**
 * Liga a faixa de alterações pendentes desta tela.
 * @returns {{mostrar:Function, esconder:Function}}
 */
export function barraDeAlteracoes({ aoSalvar, aoDescartar }) {
  const barra = $('#barraAlteracoes');
  if (!barra) return { mostrar() {}, esconder() {} };

  barra.querySelector('[data-barra="salvar"]').onclick = () => aoSalvar();
  barra.querySelector('[data-barra="descartar"]').onclick = () => aoDescartar();

  return {
    mostrar: () => { barra.hidden = false; },
    esconder: () => { barra.hidden = true; },
    alternar: (visivel) => { barra.hidden = !visivel; },
  };
}

/**
 * Cartão padrão de seção, com ajuda contextual opcional.
 * @param {Object} opcoes { titulo, descricao, ajuda, acoes (HTML), corpo (HTML) }
 */
export function cartao({ titulo, descricao = '', ajuda = '', acoes = '', corpo = '', id = '' }) {
  return `
    <section class="cartao" ${id ? `id="${id}"` : ''}>
      <header class="cartao__cabecalho">
        <div class="cartao__titulos">
          <h2 class="cartao__titulo">
            ${escapar(titulo)}
            ${ajuda ? `<button class="ajuda-bolha" type="button" data-ajuda="${escapar(ajuda)}"
                        aria-label="O que é isto?">?</button>` : ''}
          </h2>
          ${descricao ? `<p class="cartao__descricao">${escapar(descricao)}</p>` : ''}
        </div>
        ${acoes}
      </header>
      <div class="cartao__corpo">${corpo}</div>
    </section>
  `;
}

/** Liga todos os botões "?" de uma área a um modal de explicação. */
export function ligarAjudaContextual(area) {
  area.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-ajuda]');
    if (!botao) return;
    const titulo = botao.closest('.cartao__titulo')?.textContent.replace('?', '').trim() ?? 'Ajuda';
    abrirModal({
      titulo: `Sobre: ${titulo}`,
      corpo: criar('p', { texto: botao.dataset.ajuda }),
      acoes: [{ texto: 'Entendi', classe: 'botao botao--primario', aoClicar: (f) => f() }],
    });
  });
}

/** "salvo às 14:32" — devolve o texto pronto. */
export const carimboDeSalvamento = () =>
  `Salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
