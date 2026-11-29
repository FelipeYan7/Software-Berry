/**
 * upload.js — campo reutilizável de imagem com prévia (logo, banners, produtos).
 *
 * A validação aqui (formato e tamanho) só dá retorno rápido; quem decide é o
 * backend, que confere o conteúdo real do arquivo.
 *
 * "Trocar" envia uma imagem NOVA: a anterior continua existindo e só deixa de
 * ser usada quando a tela que contém o campo for salva.
 */

import { criar, escapar } from '../utils/dom.js';
import { enviarImagem, urlImagem } from '../api/mockApi.js';

export const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANHO_MAXIMO = 5 * 1024 * 1024; // mesmo limite do backend (5 MB)

/** Retorno rápido antes do envio; devolve a mensagem de erro ou null. */
export function validarArquivoImagem(arquivo) {
  if (!TIPOS_ACEITOS.includes(arquivo.type)) return 'Formato não aceito. Envie uma imagem JPG, PNG ou WebP.';
  if (arquivo.size > TAMANHO_MAXIMO) return 'A imagem pode ter no máximo 5 MB.';
  return null;
}

let contador = 0;

/**
 * @param {Object}   opcoes
 * @param {string}   opcoes.rotulo        Texto do campo (ex.: "Logo da loja").
 * @param {string}   [opcoes.dica]        Orientação de tamanho/proporção.
 * @param {{id:number,url:string}|null} [opcoes.valor] Imagem atual.
 * @param {Function} [opcoes.aoMudar]     Recebe a nova imagem ({id,url}) ou null.
 * @returns {{ elemento: HTMLElement, valor: () => ({id:number,url:string}|null) }}
 */
export function campoUploadImagem({ rotulo, dica = '', valor = null, aoMudar = () => {} }) {
  const id = `upload-${++contador}`;
  let atual = valor;

  const elemento = criar('div', { class: 'upload-imagem' });
  elemento.innerHTML = `
    <span class="campo__rotulo" id="${id}-rotulo">${escapar(rotulo)}</span>
    <div class="upload-imagem__corpo">
      <div class="upload-imagem__previa" aria-hidden="true">
        <img alt="" hidden />
        <span class="upload-imagem__vazio">Sem imagem</span>
      </div>
      <div class="upload-imagem__acoes">
        <input class="sr-only" id="${id}" type="file" accept="${TIPOS_ACEITOS.join(',')}"
               aria-labelledby="${id}-rotulo" />
        <button class="botao botao--contorno botao--pequeno" type="button" data-acao="escolher">
          Escolher imagem
        </button>
        <button class="botao botao--texto botao--pequeno" type="button" data-acao="remover" hidden>
          Remover
        </button>
        <span class="campo__dica">${escapar(dica || 'JPG, PNG ou WebP, até 5 MB.')}</span>
        <span class="upload-imagem__status" role="status" aria-live="polite"></span>
      </div>
    </div>
  `;

  const entrada = elemento.querySelector('input[type="file"]');
  const imagem = elemento.querySelector('img');
  const vazio = elemento.querySelector('.upload-imagem__vazio');
  const botaoEscolher = elemento.querySelector('[data-acao="escolher"]');
  const botaoRemover = elemento.querySelector('[data-acao="remover"]');
  const status = elemento.querySelector('.upload-imagem__status');

  function pintar() {
    const temImagem = Boolean(atual?.url);
    imagem.hidden = !temImagem;
    vazio.hidden = temImagem;
    if (temImagem) imagem.src = urlImagem(atual.url);
    botaoEscolher.textContent = temImagem ? 'Trocar imagem' : 'Escolher imagem';
    botaoRemover.hidden = !temImagem;
  }

  function mostrarStatus(texto, erro = false) {
    status.textContent = texto;
    status.classList.toggle('upload-imagem__status--erro', erro);
  }

  botaoEscolher.addEventListener('click', () => entrada.click());

  botaoRemover.addEventListener('click', () => {
    atual = null;
    pintar();
    mostrarStatus('Imagem removida deste campo. Salve para confirmar.');
    aoMudar(null);
  });

  entrada.addEventListener('change', async () => {
    const arquivo = entrada.files?.[0];
    entrada.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;

    const problema = validarArquivoImagem(arquivo);
    if (problema) {
      mostrarStatus(problema, true);
      return;
    }

    botaoEscolher.disabled = true;
    elemento.setAttribute('aria-busy', 'true');
    mostrarStatus('Enviando imagem...');
    try {
      const enviada = await enviarImagem(arquivo);
      atual = { id: enviada.id, url: enviada.url };
      pintar();
      mostrarStatus(`Imagem enviada (${enviada.largura} × ${enviada.altura}).`);
      aoMudar(atual);
    } catch (erro) {
      mostrarStatus(erro.message, true);            // imagem anterior continua
    } finally {
      botaoEscolher.disabled = false;
      elemento.removeAttribute('aria-busy');
    }
  });

  pintar();
  return { elemento, valor: () => atual };
}
