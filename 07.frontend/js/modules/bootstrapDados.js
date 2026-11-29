/**
 * bootstrapDados.js — carrega produtos e configurações no store.
 * É o único ponto do app que fala com a API na inicialização; trocar o
 * mockApi por HTTP real não exige mexer aqui.
 */

import { store } from '../state/store.js';
import * as api from '../api/mockApi.js';
import { aplicarTema, aplicarIdentidade, preferenciaVisitante } from './tema.js';

export async function iniciarDados() {
  store.set({ carregando: true, erro: null });

  try {
    const [produtos, config] = await Promise.all([
      api.listarProdutos(),
      api.obterConfiguracoes(),
    ]);

    store.set({ produtos, config, carregando: false });

    // A preferência claro/escuro do visitante ganha do padrão da loja.
    aplicarTema(preferenciaVisitante() ?? config.tema, config.corPrimaria);
    aplicarIdentidade(config.identidade);

    return { produtos, config };
  } catch (erro) {
    store.set({ carregando: false, erro: erro.message ?? 'Falha ao carregar os dados.' });
    throw erro;
  }
}
