/**
 * previaAoVivo.js — prévia REAL da loja ao lado do editor.
 *
 * A prévia é a própria página pública (index.html?previa) num iframe, então
 * o que aparece aqui é exatamente o que o cliente verá. O rascunho vai para
 * ela por postMessage a cada mudança; nada é salvo até o admin publicar.
 *
 * Computador: a página é desenhada com 1280 px e reduzida para caber.
 * Celular: 390 px, com as regras de tela pequena valendo de verdade.
 * Em telas estreitas a prévia vira um painel que abre por um botão.
 */

import { $ } from '../utils/dom.js';
import { TIPO_MENSAGEM } from '../modules/modoPrevia.js';
import { empilhar, desempilhar } from '../ui/overlay.js';

const DISPOSITIVOS = {
  computador: { largura: 1280, nome: 'Computador' },
  celular: { largura: 390, nome: 'Celular' },
};

/**
 * Divide a área do painel em editor + prévia.
 * @param {HTMLElement} area
 * @param {Object} opcoes
 * @param {() => Object} opcoes.obterConfig    Configuração completa com o rascunho aplicado.
 * @param {() => boolean} opcoes.temAlteracoes  Há algo diferente do publicado?
 * @returns {{ formulario: HTMLElement, previa: { atualizar: Function } }}
 */
export function montarEditorComPrevia(area, { obterConfig, temAlteracoes }) {
  area.innerHTML = `
    <div class="editor-previa">
      <div class="editor-previa__formulario"></div>
      <aside class="editor-previa__lado" aria-label="Prévia da loja">
        <div class="previa-viva" id="previaViva">
          <div class="previa-viva__barra">
            <div class="previa-viva__titulos">
              <h2 class="previa-viva__titulo">Prévia ao vivo</h2>
              <p class="previa-viva__estado" role="status" aria-live="polite"></p>
            </div>
            <div class="previa-viva__dispositivos" role="group" aria-label="Ver a prévia como">
              ${Object.entries(DISPOSITIVOS).map(([id, d]) => `
                <button class="botao botao--contorno botao--pequeno" type="button"
                        data-dispositivo="${id}" aria-pressed="false">${d.nome}</button>`).join('')}
            </div>
            <button class="botao botao--primario botao--pequeno previa-viva__fechar" type="button" data-previa="fechar">
              Voltar a editar
            </button>
          </div>
          <div class="previa-viva__moldura">
            <iframe class="previa-viva__quadro" src="index.html?previa#/" title="Prévia da loja com as alterações não salvas"
                    loading="eager" tabindex="0"></iframe>
          </div>
        </div>
      </aside>
      <button class="botao botao--primario previa-viva__abrir" type="button" data-previa="abrir"
              aria-controls="previaViva" aria-expanded="false">Ver prévia</button>
    </div>
  `;

  const raiz = $('.editor-previa', area);
  const moldura = $('.previa-viva__moldura', raiz);
  const quadro = $('.previa-viva__quadro', raiz);
  const estado = $('.previa-viva__estado', raiz);
  const botaoAbrir = $('[data-previa="abrir"]', raiz);
  // Quem edita pelo celular começa vendo a loja como celular (a de computador ficaria minúscula).
  let dispositivo = window.matchMedia('(max-width: 767px)').matches ? 'celular' : 'computador';
  let pronta = false;
  let espera = null;
  let aberta = false;

  function enviar() {
    estado.textContent = temAlteracoes()
      ? 'Mostrando alterações ainda não publicadas.'
      : 'Igual à loja publicada.';
    if (!pronta) return;
    quadro.contentWindow?.postMessage({ tipo: TIPO_MENSAGEM, config: obterConfig() }, window.location.origin);
  }

  /** Mudanças seguidas (digitação) viram um só redesenho. */
  function atualizar() {
    clearTimeout(espera);
    espera = setTimeout(enviar, 120);
  }

  function ajustarEscala() {
    const { largura } = DISPOSITIVOS[dispositivo];
    const disponivel = moldura.clientWidth;
    const altura = moldura.clientHeight;
    if (!disponivel || !altura) return;
    const escala = Math.min(1, disponivel / largura);
    quadro.style.width = `${largura}px`;
    quadro.style.height = `${Math.round(altura / escala)}px`;
    quadro.style.transform = `scale(${escala})`;
    quadro.style.left = `${Math.max(0, (disponivel - largura * escala) / 2)}px`;
  }

  function escolherDispositivo(id) {
    dispositivo = id;
    raiz.querySelectorAll('[data-dispositivo]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.dispositivo === id)));
    moldura.dataset.dispositivo = id;
    ajustarEscala();
  }

  function abrir() {
    if (aberta) return;
    aberta = true;
    raiz.classList.add('editor-previa--aberta');
    botaoAbrir.setAttribute('aria-expanded', 'true');
    empilhar(fechar);
    requestAnimationFrame(ajustarEscala);
    $('[data-previa="fechar"]', raiz).focus();
  }

  function fechar() {
    if (!aberta) return;
    aberta = false;
    raiz.classList.remove('editor-previa--aberta');
    botaoAbrir.setAttribute('aria-expanded', 'false');
    desempilhar();
    botaoAbrir.focus();
  }

  raiz.addEventListener('click', (e) => {
    const alvo = e.target.closest('[data-dispositivo], [data-previa]');
    if (!alvo) return;
    if (alvo.dataset.dispositivo) escolherDispositivo(alvo.dataset.dispositivo);
    if (alvo.dataset.previa === 'abrir') abrir();
    if (alvo.dataset.previa === 'fechar') fechar();
  });

  // O iframe avisa quando terminou de carregar os produtos.
  const aoReceber = (e) => {
    if (e.origin !== window.location.origin || e.source !== quadro.contentWindow) return;
    if (e.data?.tipo !== `${TIPO_MENSAGEM}-pronta`) return;
    pronta = true;
    enviar();
  };
  window.addEventListener('message', aoReceber);

  const observador = new ResizeObserver(ajustarEscala);
  observador.observe(moldura);

  // Ao sair da tela (o roteador troca o conteúdo), solta os ouvintes.
  const limpeza = new MutationObserver(() => {
    if (raiz.isConnected) return;
    window.removeEventListener('message', aoReceber);
    observador.disconnect();
    limpeza.disconnect();
    if (aberta) desempilhar();
  });
  limpeza.observe(document.getElementById('app'), { childList: true, subtree: true });

  escolherDispositivo(dispositivo);
  atualizar();   // depois que a tela terminar de montar o rascunho

  return { formulario: $('.editor-previa__formulario', raiz), previa: { atualizar } };
}
