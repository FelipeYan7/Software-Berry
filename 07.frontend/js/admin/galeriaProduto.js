/**
 * galeriaProduto.js — fotos de um produto no formulário do painel.
 *
 * Até 8 fotos, em ordem; a primeira é a capa. Cada foto é enviada na hora
 * (POST /api/imagens) e só fica ligada ao produto quando o formulário é salvo.
 * Remover tira a foto do produto; o arquivo continua no servidor (permite
 * "Desfazer" e evita apagar algo antes do salvamento).
 */

import { criar, escapar } from '../utils/dom.js';
import { enviarImagem, urlImagem } from '../api/mockApi.js';
import { TIPOS_ACEITOS, validarArquivoImagem } from '../ui/upload.js';

const MAXIMO_FOTOS = 8;

/**
 * @param {Array<{id:number,url:string}>} fotosIniciais
 * @param {Function} [aoMudar] Recebe a lista atual a cada mudança.
 * @returns {{ elemento: HTMLElement, fotos: () => Array<{id:number,url:string}> }}
 */
export function galeriaProduto(fotosIniciais = [], aoMudar = () => {}) {
  let fotos = [...fotosIniciais];

  const elemento = criar('div', { class: 'galeria-produto' });
  elemento.innerHTML = `
    <ul class="galeria-produto__lista" aria-label="Fotos do produto"></ul>
    <div class="galeria-produto__acoes">
      <input class="sr-only" type="file" multiple accept="${TIPOS_ACEITOS.join(',')}"
             aria-label="Escolher fotos do produto" tabindex="-1" />
      <button class="botao botao--contorno botao--pequeno" type="button" data-acao="adicionar">
        + Adicionar fotos
      </button>
      <span class="campo__dica">A primeira foto é a capa. JPG, PNG ou WebP, até 5 MB cada, no máximo ${MAXIMO_FOTOS}.</span>
      <span class="galeria-produto__status" role="status" aria-live="polite"></span>
    </div>
  `;

  const lista = elemento.querySelector('.galeria-produto__lista');
  const entrada = elemento.querySelector('input[type="file"]');
  const botaoAdicionar = elemento.querySelector('[data-acao="adicionar"]');
  const status = elemento.querySelector('.galeria-produto__status');

  function mostrarStatus(texto, erro = false) {
    status.textContent = texto;
    status.classList.toggle('galeria-produto__status--erro', erro);
  }

  function mudou() {
    pintar();
    aoMudar([...fotos]);
  }

  function pintar() {
    lista.innerHTML = fotos.map((foto, i) => `
      <li class="galeria-produto__item${i === 0 ? ' galeria-produto__item--capa' : ''}">
        <img src="${escapar(foto.url)}" alt="Foto ${i + 1}${i === 0 ? ' (capa)' : ''}" />
        ${i === 0 ? '<span class="galeria-produto__capa">Capa</span>' : ''}
        <span class="galeria-produto__controles">
          <button type="button" class="galeria-produto__botao" data-mover="-1" data-indice="${i}"
                  aria-label="Mover foto ${i + 1} para antes" ${i === 0 ? 'disabled' : ''}>‹</button>
          <button type="button" class="galeria-produto__botao" data-mover="1" data-indice="${i}"
                  aria-label="Mover foto ${i + 1} para depois" ${i === fotos.length - 1 ? 'disabled' : ''}>›</button>
          <button type="button" class="galeria-produto__botao galeria-produto__botao--remover"
                  data-remover="${i}" aria-label="Remover foto ${i + 1}">×</button>
        </span>
      </li>
    `).join('');
    botaoAdicionar.disabled = fotos.length >= MAXIMO_FOTOS;
  }

  lista.addEventListener('click', (e) => {
    const mover = e.target.closest('[data-mover]');
    const remover = e.target.closest('[data-remover]');
    if (mover) {
      const de = Number(mover.dataset.indice);
      const para = de + Number(mover.dataset.mover);
      [fotos[de], fotos[para]] = [fotos[para], fotos[de]];
      mudou();
      // Mantém o foco na foto movida (no botão que ainda estiver ativo na nova posição).
      lista.querySelector(`[data-indice="${para}"][data-mover]:not(:disabled)`)?.focus();
      mostrarStatus(`Foto movida para a posição ${para + 1}.${para === 0 ? ' Agora é a capa.' : ''}`);
    } else if (remover) {
      fotos.splice(Number(remover.dataset.remover), 1);
      mudou();
      botaoAdicionar.focus();
      mostrarStatus('Foto removida do produto. Salve para confirmar.');
    }
  });

  botaoAdicionar.addEventListener('click', () => entrada.click());

  entrada.addEventListener('change', async () => {
    const arquivos = [...(entrada.files ?? [])].slice(0, MAXIMO_FOTOS - fotos.length);
    entrada.value = '';
    if (!arquivos.length) return;

    botaoAdicionar.disabled = true;
    elemento.setAttribute('aria-busy', 'true');
    const erros = [];
    for (const [i, arquivo] of arquivos.entries()) {
      const problema = validarArquivoImagem(arquivo);
      if (problema) {
        erros.push(`${arquivo.name}: ${problema}`);
        continue;
      }
      mostrarStatus(`Enviando ${i + 1} de ${arquivos.length}...`);
      try {
        const enviada = await enviarImagem(arquivo);
        fotos.push({ id: enviada.id, url: urlImagem(enviada.url) });
        mudou();
      } catch (erro) {
        erros.push(`${arquivo.name}: ${erro.message}`);
      }
    }
    elemento.removeAttribute('aria-busy');
    pintar();
    mostrarStatus(erros.length ? erros.join(' ') : 'Fotos enviadas. Salve o produto para confirmar.', erros.length > 0);
  });

  pintar();
  return { elemento, fotos: () => [...fotos] };
}
