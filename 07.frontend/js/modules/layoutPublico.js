/**
 * layoutPublico.js — cabeçalho e rodapé fixos da loja.
 * Mantém textos e logo sincronizados com as configurações e liga o botão de
 * tema, o "Fale Conosco" (Heurística 10) e o Easter Egg do mapa.
 */

import { $, escapar } from '../utils/dom.js';
import { store } from '../state/store.js';
import { alternarClaroEscuro } from './tema.js';
import { iniciarEasterEgg } from './easterEgg.js';
import { abrirAjudaPublica } from './ajudaPublica.js';
import { redesSociais } from './secoesLoja.js';
import { navegar } from './router.js';
import { toast } from '../ui/toast.js';

export function iniciarLayoutPublico() {
  $('#btnAlternarTema')?.addEventListener('click', () => {
    alternarClaroEscuro(store.get().config?.tema ?? 'nan');
  });

  $('#btnAjuda')?.addEventListener('click', () => abrirAjudaPublica());
  $('#linkAjudaRodape')?.addEventListener('click', (e) => {
    e.preventDefault();
    abrirAjudaPublica();
  });

  iniciarEasterEgg($('#mapaSecreto'), () => {
    toast('🔓 Acesso administrativo liberado');
    navegar('/admin/login');
  });

  store.subscribe(sincronizar);
  sincronizar();
}

function sincronizar() {
  const config = store.get().config;
  if (!config) return;

  const logo = $('#marcaIcone');
  const nome = $('#marcaTexto');
  const assinatura = $('#marcaAssinatura');
  const rodape = $('#rodapeTexto');
  const contato = $('#rodapeContato');

  if (logo) {
    // Logo enviado (imagem) tem prioridade sobre o símbolo em texto/emoji.
    const url = config.identidade?.logoImagem?.url;
    if (url) logo.innerHTML = `<img class="marca__logo" src="${escapar(url)}" alt="" />`;
    else logo.textContent = config.logo ?? '';
  }
  if (nome) nome.textContent = config.nomeLoja ?? '';

  if (assinatura) {
    assinatura.textContent = config.assinatura ?? '';
    assinatura.hidden = !config.assinatura;
  }

  if (rodape) rodape.textContent = config.textoRodape ?? '';

  if (contato) {
    const partes = [config.contatoTelefone, config.contatoInstagram, config.horarioAtendimento]
      .filter(Boolean)
      .map((t) => `<span>${escapar(t)}</span>`);
    contato.innerHTML = partes.join('<span aria-hidden="true">·</span>');
    contato.hidden = partes.length === 0;
  }

  const redes = $('#rodapeRedes');
  if (redes) {
    const itens = redesSociais(config);
    redes.innerHTML = itens.map(({ rotulo, href }) =>
      `<a href="${escapar(href)}" target="_blank" rel="noopener noreferrer">${escapar(rotulo)}</a>`).join('');
    redes.hidden = itens.length === 0;
  }

  const legal = $('#rodapeLegal');
  if (legal) {
    const partes = [config.endereco, config.documento].filter(Boolean);
    legal.textContent = partes.join(' · ');
    legal.hidden = partes.length === 0;
  }

  document.title = config.nomeLoja
    ? `${config.nomeLoja}${config.assinatura ? ` — ${config.assinatura}` : ''}`
    : 'Catálogo Online';
}
