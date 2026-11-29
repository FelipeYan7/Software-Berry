/**
 * ajuda.js — documentação curta do próprio painel.
 *
 * Heurística 10: "mesmo que seja melhor se o sistema puder ser usado sem
 * documentação, pode ser necessário fornecer ajuda; ela deve ser fácil de
 * buscar, focada na tarefa e não muito extensa." Por isso: passo a passo
 * das tarefas reais, não manual de funcionalidades.
 */

import { $, escapar } from '../utils/dom.js';
import { store } from '../state/store.js';
import { montarPainel, cartao } from './painel.js';
import { removerGuarda } from '../modules/guardaSaida.js';

const TAREFAS = [
  {
    titulo: 'Cadastrar um docinho novo',
    passos: [
      'Abra a aba <strong>Cardápio</strong> e clique em “+ Novo docinho”.',
      'Preencha nome, preço e categoria — os três campos com asterisco.',
      'Escolha uma imagem na lista ou cole o endereço de uma foto sua.',
      'Se o doce tem sabores ou cores, adicione uma <strong>variação</strong>.',
      'Clique em “Cadastrar docinho”. Ele já aparece na loja.',
    ],
  },
  {
    titulo: 'Tirar um item da loja sem apagar',
    passos: [
      'Na tabela do cardápio, clique na etiqueta <strong>“Na loja”</strong> do item.',
      'Ela vira “Guardado” e o docinho some da vitrine na hora.',
      'Para trazer de volta, clique de novo. Nada foi perdido.',
    ],
  },
  {
    titulo: 'Mudar as cores do site',
    passos: [
      'Vá em <strong>Design do site</strong> e escolha um tema.',
      'Se quiser a cor exata da marca, use a paleta ou o seletor de cor.',
      'Confira o medidor de contraste: ele avisa se o texto do botão ficaria difícil de ler.',
      'Olhe a <strong>prévia da loja</strong> logo abaixo e clique em “Salvar agora”.',
    ],
  },
  {
    titulo: 'Trocar o número que recebe os pedidos',
    passos: [
      'Abra <strong>Pedido e WhatsApp</strong>.',
      'Escreva o número com país e DDD, só dígitos: 5511999999999.',
      'A dica embaixo do campo mostra para qual número vai o pedido.',
      'A prévia mostra o texto final. Salve quando estiver certo.',
    ],
  },
  {
    titulo: 'Responder dúvidas antes que elas cheguem',
    passos: [
      'Em <strong>Atendimento e FAQ</strong>, adicione as perguntas mais comuns.',
      'Use “Ver como o cliente vê” para conferir.',
      'Prazo, região de entrega e restrição alimentar são as três que mais aparecem.',
    ],
  },
];

export function renderizarAjuda(container) {
  removerGuarda();
  const area = montarPainel(container, 'ajuda');
  const config = store.get().config ?? {};

  area.innerHTML = `
    ${cartao({
      titulo: 'Como usar o painel',
      descricao: 'As cinco tarefas do dia a dia, em passos curtos.',
      corpo: `
        <div class="ajuda-tarefas">
          ${TAREFAS.map((tarefa, i) => `
            <details class="ajuda-tarefa"${i === 0 ? ' open' : ''}>
              <summary class="ajuda-tarefa__titulo">${escapar(tarefa.titulo)}</summary>
              <ol class="ajuda-tarefa__passos">
                ${tarefa.passos.map((p) => `<li>${p}</li>`).join('')}
              </ol>
            </details>
          `).join('')}
        </div>
      `,
    })}

    ${cartao({
      titulo: 'Coisas boas de saber',
      corpo: `
        <ul class="lista-dicas">
          <li><strong>Nada é definitivo.</strong> Excluir um docinho mostra “Desfazer” por alguns segundos, e sair de uma tela com alterações pendentes sempre pergunta antes.</li>
          <li><strong>O que você vê é o que o cliente vê.</strong> Todas as telas de edição têm prévia ao vivo — design, mensagem do WhatsApp e FAQ.</li>
          <li><strong>Nada está fixo no código.</strong> Nome, cores, textos, categorias, produtos e FAQ saem todos do painel.</li>
          <li><strong>Este é um protótipo.</strong> Os dados ficam salvos só neste navegador. Quando o sistema for para o ar com o servidor, eles passam a valer para todo mundo.</li>
        </ul>
      `,
    })}

    ${cartao({
      titulo: 'Acesso ao painel',
      descricao: 'Como voltar aqui depois de sair.',
      corpo: `
        <p class="ajuda-atalho">
          Na loja, clique <strong>5 vezes seguidas</strong> no ícone de mapa do rodapé
          <span class="ajuda-atalho__icone" aria-hidden="true">🗺️</span>
          — com menos de 2 segundos entre um clique e outro. A tela de login aparece.
        </p>
        <p class="alerta alerta--aviso">
          ⚠️ Esse atalho é só conveniência, não é segurança. Enquanto o sistema não tiver
          servidor, qualquer pessoa com o endereço <code>#/admin/login</code> chega aqui.
        </p>
      `,
    })}

    ${cartao({
      titulo: 'Resumo da loja',
      corpo: `
        <dl class="resumo-loja">
          <div><dt>Nome</dt><dd>${escapar(config.nomeLoja ?? '—')}</dd></div>
          <div><dt>Docinhos cadastrados</dt><dd>${store.get().produtos.length}</dd></div>
          <div><dt>Na loja agora</dt><dd>${store.get().produtos.filter((p) => p.ativo).length}</dd></div>
          <div><dt>Pedidos vão para</dt><dd>${config.whatsapp ? `+${escapar(config.whatsapp)}` : 'ainda não configurado'}</dd></div>
          <div><dt>Perguntas no FAQ</dt><dd>${(config.faq ?? []).length}</dd></div>
        </dl>
      `,
    })}
  `;

  // Sem interações extras: esta tela é só leitura.
  return $('#painelArea', container);
}
