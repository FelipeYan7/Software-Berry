/**
 * auth.js — sessão do painel administrativo.
 *
 * O login é validado no backend (POST /api/auth/login), que devolve um JWT.
 * O token fica no sessionStorage (cai ao fechar a aba) e é enviado pelo
 * http.js em cada requisição. Quem PROTEGE as operações é o servidor:
 * a guarda de rota abaixo só evita mostrar o painel a quem não entrou.
 * A rota secreta do mapa (Easter Egg) é atalho, não segurança.
 */

import * as storage from '../services/storage.js';
import { autenticar } from '../api/mockApi.js';
import { configurarAutenticacao } from '../api/http.js';

const CHAVE_SESSAO = 'sessao-admin';
const PERSISTENTE = false; // sessionStorage: cai ao fechar a aba.
const ROTA_LOGIN = '#/admin/login';

export async function entrar(email, senha) {
  const sessao = await autenticar(email, senha);
  storage.gravar(CHAVE_SESSAO, sessao, PERSISTENTE);
  return sessao;
}

export function sair() {
  storage.remover(CHAVE_SESSAO, PERSISTENTE);
}

export function sessaoAtual() {
  return storage.ler(CHAVE_SESSAO, null, PERSISTENTE);
}

export const estaAutenticado = () => Boolean(sessaoAtual()?.token);

configurarAutenticacao({
  token: () => sessaoAtual()?.token ?? null,
  aoSessaoInvalida: () => {
    sair();
    if (window.location.hash.startsWith('#/admin')) window.location.replace(ROTA_LOGIN);
  },
});
