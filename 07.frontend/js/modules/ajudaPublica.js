/**
 * ajudaPublica.js — janela "Fale Conosco" da loja.
 *
 * Heurística 10 (ajuda e documentação): o relatório apontou que não havia
 * nenhum caminho visível para tirar dúvida sobre prazo de entrega ou
 * ingrediente alergênico antes de fechar a compra. Isto resolve, e todo o
 * conteúdo é editável no painel (Atendimento e FAQ).
 */

import { criar, escapar } from '../utils/dom.js';
import { somenteDigitos } from '../utils/format.js';
import { abrirModal } from '../ui/modal.js';
import { store } from '../state/store.js';

export function abrirAjudaPublica(configuracao) {
  const config = configuracao ?? store.get().config ?? {};
  const corpo = criar('div', { class: 'ajuda' });

  const contatos = [
    config.contatoTelefone && { icone: '📱', rotulo: 'WhatsApp / telefone', valor: config.contatoTelefone },
    config.contatoInstagram && { icone: '📷', rotulo: 'Instagram', valor: config.contatoInstagram },
    config.horarioAtendimento && { icone: '🕘', rotulo: 'Atendimento', valor: config.horarioAtendimento },
  ].filter(Boolean);

  const faq = (config.faq ?? []).filter((item) => item.pergunta && item.resposta);

  corpo.innerHTML = `
    ${contatos.length ? `
      <ul class="ajuda__contatos">
        ${contatos.map((c) => `
          <li class="ajuda__contato">
            <span class="ajuda__icone" aria-hidden="true">${c.icone}</span>
            <span>
              <strong>${escapar(c.valor)}</strong>
              <span class="ajuda__rotulo">${escapar(c.rotulo)}</span>
            </span>
          </li>
        `).join('')}
      </ul>` : ''}

    ${faq.length ? `
      <div class="ajuda__faq">
        <h3 class="ajuda__titulo">Perguntas frequentes</h3>
        ${faq.map((item, i) => `
          <details class="ajuda__item"${i === 0 ? ' open' : ''}>
            <summary class="ajuda__pergunta">${escapar(item.pergunta)}</summary>
            <p class="ajuda__resposta">${escapar(item.resposta)}</p>
          </details>
        `).join('')}
      </div>` : ''}

    ${!contatos.length && !faq.length
      ? '<p class="ajuda__vazio">Os canais de atendimento ainda não foram preenchidos no painel.</p>'
      : ''}
  `;

  const numero = somenteDigitos(config.whatsapp ?? '');

  abrirModal({
    titulo: 'Fale com a gente',
    subtitulo: config.nomeLoja
      ? `Dúvida sobre prazo, entrega ou ingrediente? É só chamar.`
      : undefined,
    corpo,
    acoes: [
      { texto: 'Fechar', classe: 'botao botao--contorno', aoClicar: (f) => f() },
      ...(numero
        ? [{
            texto: 'Chamar no WhatsApp',
            classe: 'botao botao--sucesso',
            aoClicar: (fechar) => {
              const texto = encodeURIComponent(
                `Oi! Estou no site da ${config.nomeLoja ?? 'loja'} e queria tirar uma dúvida.`
              );
              window.open(`https://wa.me/${numero}?text=${texto}`, '_blank', 'noopener');
              fechar();
            },
          }]
        : []),
    ],
  });
}
