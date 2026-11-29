/**
 * carrossel.js — liga setas e pontos a um trilho com rolagem nativa.
 *
 * O deslize por toque/arrasto é do próprio navegador (scroll-snap); aqui só
 * se sincroniza o ponto atual e se movem os slides pelas setas e pelo teclado.
 * Não há troca automática: o visitante controla o ritmo.
 */

import { $, $$ } from '../utils/dom.js';

export function ligarCarrossel(raiz) {
  const trilho = $('.carrossel__trilho', raiz);
  const slides = $$('.carrossel__slide', raiz);
  const pontos = $$('.carrossel__ponto', raiz);
  if (!trilho || slides.length < 2) return;

  const atual = () => Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth));
  const irPara = (indice) => {
    const alvo = (indice + slides.length) % slides.length;
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    trilho.scrollTo({ left: alvo * trilho.clientWidth, behavior: suave ? 'smooth' : 'auto' });
  };

  const marcar = () => {
    const indice = atual();
    pontos.forEach((p, i) => p.setAttribute('aria-current', String(i === indice)));
    // Slides fora da tela saem da ordem de tabulação (links escondidos não recebem foco).
    slides.forEach((s, i) => { s.inert = i !== indice; });
  };

  $('[data-carrossel="anterior"]', raiz)?.addEventListener('click', () => irPara(atual() - 1));
  $('[data-carrossel="proximo"]', raiz)?.addEventListener('click', () => irPara(atual() + 1));
  pontos.forEach((ponto, i) => ponto.addEventListener('click', () => irPara(i)));

  trilho.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); irPara(atual() + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); irPara(atual() - 1); }
  });

  let espera;
  trilho.addEventListener('scroll', () => {
    clearTimeout(espera);
    espera = setTimeout(marcar, 80);
  }, { passive: true });

  marcar();
}
