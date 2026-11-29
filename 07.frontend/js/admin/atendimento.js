/**
 * atendimento.js — contato, avisos e perguntas frequentes.
 *
 * É a tela que resolve a Heurística 10 (ajuda e documentação) do relatório:
 * o "Fale Conosco" e o FAQ que aparecem na loja são escritos aqui, sem
 * mexer em código. Também guarda os textos que a loja mostra quando a busca
 * não acha nada (Heurística 9).
 */

import { $, $$, criar, escapar } from '../utils/dom.js';
import { store } from '../state/store.js';
import * as api from '../api/mockApi.js';
import { montarPainel, cartao, barraDeAlteracoes, ligarAjudaContextual, carimboDeSalvamento } from './painel.js';
import { registrarGuarda, removerGuarda } from '../modules/guardaSaida.js';
import { toastSucesso, toastErro } from '../ui/toast.js';
import { abrirAjudaPublica } from '../modules/ajudaPublica.js';

const CAMPOS = [
  'contatoTelefone', 'contatoInstagram', 'horarioAtendimento', 'avisoEncomenda',
  'buscaSemResultadoTitulo', 'buscaSemResultadoTexto',
];

export function renderizarAtendimento(container) {
  const area = montarPainel(container, 'atendimento');
  const salvo = { ...(store.get().config ?? {}) };
  let rascunho = recortar(salvo);

  area.innerHTML = `
    ${cartao({
      titulo: 'Contato e avisos',
      descricao: 'Aparecem no rodapé da loja e na janela “Fale Conosco”.',
      ajuda: 'O cliente que tem dúvida sobre prazo ou ingrediente costuma desistir da compra se não achar como perguntar. Deixar o contato visível resolve isso.',
      corpo: `
        <form class="grade-form grade-form--2" id="formContato">
          <div class="campo">
            <label class="campo__rotulo" for="atTelefone">Telefone de contato</label>
            <input class="entrada" id="atTelefone" name="contatoTelefone" maxlength="20"
                   placeholder="(11) 99999-9999" />
          </div>

          <div class="campo">
            <label class="campo__rotulo" for="atInstagram">Instagram</label>
            <input class="entrada" id="atInstagram" name="contatoInstagram" maxlength="40"
                   placeholder="@docinhosdanan" />
          </div>

          <div class="campo col-cheia">
            <label class="campo__rotulo" for="atHorario">Horário de atendimento</label>
            <input class="entrada" id="atHorario" name="horarioAtendimento" maxlength="80"
                   placeholder="Segunda a sábado, das 9h às 19h" />
          </div>

          <div class="campo col-cheia">
            <label class="campo__rotulo" for="atAviso">Aviso em destaque (opcional)</label>
            <input class="entrada" id="atAviso" name="avisoEncomenda" maxlength="120"
                   placeholder="Encomendas de festa: peça com 3 dias de antecedência" />
            <span class="campo__dica">Fica em uma faixa no topo do catálogo. Deixe vazio para esconder.</span>
          </div>
        </form>
      `,
    })}

    ${cartao({
      titulo: 'Perguntas frequentes',
      descricao: 'Aparecem na janela “Fale Conosco”, na ordem em que estiverem aqui.',
      ajuda: 'Responda aqui o que o cliente mais pergunta no WhatsApp: prazo, região de entrega e restrição alimentar. Cada resposta economiza uma conversa.',
      acoes: `<span class="cartao__acoes">
                <button class="botao botao--contorno botao--pequeno" type="button" id="btnVerFaq">
                  Ver como o cliente vê
                </button>
                <button class="botao botao--primario botao--pequeno" type="button" id="btnAddFaq">
                  + Pergunta
                </button>
              </span>`,
      corpo: '<div class="faq-editor" id="faqEditor"></div>',
    })}

    ${cartao({
      titulo: 'Quando a busca não encontra nada',
      descricao: 'Em vez de tela em branco, a loja mostra estes textos e um botão para limpar a busca.',
      ajuda: 'Uma busca sem resultado é um beco sem saída. Um texto gentil com sugestão e um botão de voltar evitam que a pessoa feche a página.',
      corpo: `
        <form class="grade-form grade-form--2" id="formVazio">
          <div class="campo">
            <label class="campo__rotulo" for="atVazioTitulo">Título</label>
            <input class="entrada" id="atVazioTitulo" name="buscaSemResultadoTitulo" maxlength="60" />
          </div>
          <div class="campo">
            <label class="campo__rotulo" for="atVazioTexto">Sugestão</label>
            <input class="entrada" id="atVazioTexto" name="buscaSemResultadoTexto" maxlength="120" />
          </div>
        </form>
      `,
    })}

    <p class="painel__carimbo" id="carimboAtendimento"></p>
  `;

  ligarAjudaContextual(area);

  const editor = $('#faqEditor', area);
  const barra = barraDeAlteracoes({ aoSalvar: salvar, aoDescartar: descartar });

  $('#btnAddFaq', area).addEventListener('click', () => {
    rascunho.faq = [...lerFaq(), { pergunta: '', resposta: '' }];
    pintarFaq();
    $$('.faq-item__pergunta', editor).at(-1)?.focus();
    sincronizar();
  });

  $('#btnVerFaq', area).addEventListener('click', () => {
    coletar();
    abrirAjudaPublica({ ...salvo, ...rascunho });
  });

  ['#formContato', '#formVazio'].forEach((seletor) => {
    $(seletor, area).addEventListener('input', () => { coletar(); sincronizar(); });
    $(seletor, area).addEventListener('submit', (e) => { e.preventDefault(); salvar(); });
  });

  editor.addEventListener('input', () => { coletar(); sincronizar(); });

  registrarGuarda({
    temAlteracoes: () => sujo(),
    aoDescartar: () => {},
    titulo: 'Atendimento não salvo',
    mensagem: 'Contato, FAQ e textos de busca ainda não foram salvos. Sair agora descarta tudo.',
  });

  preencher();
  pintarFaq();
  sincronizar();

  // -------------------------------------------------------------- lógica

  function recortar(origem) {
    const alvo = { faq: (origem.faq ?? []).map((item) => ({ ...item })) };
    CAMPOS.forEach((nome) => { alvo[nome] = origem[nome] ?? ''; });
    return alvo;
  }

  function lerFaq() { return rascunho.faq ?? []; }

  function preencher() {
    CAMPOS.forEach((nome) => {
      const campo = area.querySelector(`[name="${nome}"]`);
      if (campo) campo.value = rascunho[nome] ?? '';
    });
  }

  function pintarFaq() {
    const lista = lerFaq();

    if (!lista.length) {
      editor.innerHTML = `
        <div class="estado-vazio estado-vazio--compacto">
          <span class="estado-vazio__icone" aria-hidden="true">💬</span>
          <p class="estado-vazio__titulo">Nenhuma pergunta cadastrada</p>
          <p>Clique em “+ Pergunta” para começar pela dúvida mais comum.</p>
        </div>`;
      return;
    }

    editor.replaceChildren(...lista.map((item, indice) => itemFaq(item, indice, lista.length)));
  }

  function itemFaq(item, indice, total) {
    const el = criar('div', { class: 'faq-item' });
    el.innerHTML = `
      <div class="faq-item__ordem">
        <button class="faq-item__mover" type="button" data-mover="cima" ${indice === 0 ? 'disabled' : ''}
                aria-label="Mover pergunta para cima">▲</button>
        <span class="faq-item__numero">${indice + 1}</span>
        <button class="faq-item__mover" type="button" data-mover="baixo"
                ${indice === total - 1 ? 'disabled' : ''} aria-label="Mover pergunta para baixo">▼</button>
      </div>
      <div class="faq-item__campos">
        <input class="entrada faq-item__pergunta" data-campo="pergunta" maxlength="100"
               placeholder="Qual o prazo de entrega?" aria-label="Pergunta"
               value="${escapar(item.pergunta ?? '')}" />
        <textarea class="area-texto" data-campo="resposta" rows="2" maxlength="280"
                  placeholder="Resposta curta e direta." aria-label="Resposta">${escapar(item.resposta ?? '')}</textarea>
      </div>
      <button class="botao botao--perigo-suave botao--pequeno faq-item__remover" type="button"
              aria-label="Remover pergunta">Remover</button>
    `;

    $('.faq-item__remover', el).addEventListener('click', () => {
      coletar();
      rascunho.faq = lerFaq().filter((_, i) => i !== indice);
      pintarFaq();
      sincronizar();
    });

    $$('[data-mover]', el).forEach((botao) => {
      botao.addEventListener('click', () => {
        coletar();
        const lista2 = [...lerFaq()];
        const destino = botao.dataset.mover === 'cima' ? indice - 1 : indice + 1;
        if (destino < 0 || destino >= lista2.length) return;
        [lista2[indice], lista2[destino]] = [lista2[destino], lista2[indice]];
        rascunho.faq = lista2;
        pintarFaq();
        sincronizar();
      });
    });

    return el;
  }

  function coletar() {
    CAMPOS.forEach((nome) => {
      const campo = area.querySelector(`[name="${nome}"]`);
      if (campo) rascunho[nome] = campo.value.trim();
    });

    rascunho.faq = $$('.faq-item', editor).map((el) => ({
      pergunta: $('[data-campo="pergunta"]', el).value.trim(),
      resposta: $('[data-campo="resposta"]', el).value.trim(),
    }));
  }

  function sujo() {
    return JSON.stringify(rascunho) !== JSON.stringify(recortar(salvo));
  }

  function sincronizar() {
    barra.alternar(sujo());
  }

  async function salvar() {
    coletar();

    const faqLimpo = lerFaq().filter((item) => item.pergunta && item.resposta);
    const incompletas = lerFaq().length - faqLimpo.length;

    try {
      const nova = await api.salvarConfiguracoes({ ...rascunho, faq: faqLimpo });
      Object.assign(salvo, nova);
      store.set({ config: nova });
      rascunho = recortar(nova);
      preencher();
      pintarFaq();
      sincronizar();

      $('#carimboAtendimento', area).textContent = carimboDeSalvamento();
      toastSucesso(
        incompletas
          ? `Salvo. ${incompletas} pergunta(s) sem resposta foram descartadas.`
          : 'Atendimento salvo.'
      );
    } catch (erro) {
      toastErro(erro.message ?? 'Não foi possível salvar.');
    }
  }

  function descartar() {
    rascunho = recortar(salvo);
    preencher();
    pintarFaq();
    sincronizar();
    toastSucesso('Alterações descartadas.');
  }
}

export function encerrarAtendimento() {
  removerGuarda();
}
