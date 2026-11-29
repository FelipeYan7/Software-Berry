/**
 * publicacao.js — confirmação antes de publicar ou descartar alterações.
 *
 * Publicar mostra o que vai mudar na loja e, se a configuração foi alterada
 * em outro lugar (outra aba ou outro administrador) depois que a tela foi
 * aberta, avisa que salvar vai substituir aquilo. Nada é gravado sem o "sim".
 */

import { criar, escapar } from '../utils/dom.js';
import { abrirModal, confirmar } from '../ui/modal.js';

const valor = (objeto, caminho) => caminho.split('.').reduce((atual, parte) => atual?.[parte], objeto);
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Rótulos dos campos que mudaram entre duas versões (mesmo formato). */
export function camposAlterados(rotulos, antes, depois) {
  return Object.entries(rotulos)
    .filter(([caminho]) => !igual(valor(antes, caminho), valor(depois, caminho)))
    .map(([, rotulo]) => rotulo);
}

/**
 * @param {Object} opcoes
 * @param {Object<string,string>} opcoes.rotulos  caminho do campo → nome para o admin
 * @param {Object} opcoes.publicado  versão que estava no ar quando a tela abriu
 * @param {Object} opcoes.rascunho   versão editada
 * @param {Object|null} opcoes.servidor  versão no ar agora (null se não deu para ler)
 * @returns {Promise<boolean>}
 */
export function confirmarPublicacao({ rotulos, publicado, rascunho, servidor }) {
  const mudancas = camposAlterados(rotulos, publicado, rascunho);
  const conflitos = servidor ? camposAlterados(rotulos, publicado, servidor) : [];

  const corpo = criar('div', { class: 'publicacao' });
  corpo.innerHTML = `
    <p>Estas mudanças vão para a loja assim que você publicar:</p>
    <ul class="publicacao__lista">${mudancas.map((m) => `<li>${escapar(m)}</li>`).join('')}</ul>
    ${conflitos.length ? `
      <div class="publicacao__aviso" role="alert">
        <strong>Atenção: alterado em outro lugar.</strong>
        Depois que você abriu esta tela, alguém mudou: ${escapar(conflitos.join(', '))}.
        Publicar vai substituir pela versão que está na sua tela.
      </div>` : ''}
  `;

  return new Promise((resolve) => {
    let respondido = false;
    abrirModal({
      titulo: 'Publicar alterações?',
      corpo,
      aoFechar: () => { if (!respondido) resolve(false); },
      acoes: [
        {
          texto: 'Continuar editando',
          classe: 'botao botao--contorno',
          aoClicar: (fechar) => { respondido = true; resolve(false); fechar(); },
        },
        {
          texto: conflitos.length ? 'Substituir e publicar' : 'Publicar',
          classe: `botao ${conflitos.length ? 'botao--perigo' : 'botao--primario'}`,
          aoClicar: (fechar) => { respondido = true; resolve(true); fechar(); },
        },
      ],
    });
  });
}

/** Descartar também pede confirmação: o rascunho não pode ser recuperado. */
export const confirmarDescarte = () => confirmar({
  titulo: 'Descartar alterações?',
  mensagem: 'Tudo o que você mudou nesta tela desde a última publicação será perdido. A loja continua como está.',
  textoConfirmar: 'Descartar',
  textoCancelar: 'Continuar editando',
});
