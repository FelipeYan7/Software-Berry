/**
 * http.js — cliente HTTP mínimo para o backend Spring Boot.
 *
 * Centraliza a URL base, o envio de JSON e a tradução de erros: o backend
 * responde { mensagem } em falhas, e essa mensagem vira o Error lançado
 * (o painel mostra error.message direto no toast).
 */

/** Origem do backend: as imagens enviadas são servidas em ORIGEM_API + "/uploads/...". */
export const ORIGEM_API = 'http://localhost:8081';
export const BASE_URL = `${ORIGEM_API}/api`;

const ERRO_CONEXAO = 'Não foi possível falar com o servidor. Verifique a conexão e tente novamente.';

// Ganchos definidos por admin/auth.js (evita dependência circular com a sessão).
let obterToken = () => null;
let aoSessaoInvalida = () => {};

/**
 * @param {Object}   ganchos
 * @param {Function} ganchos.token            Devolve o token JWT atual (ou null).
 * @param {Function} ganchos.aoSessaoInvalida Chamado quando o servidor recusa o token (401).
 */
export function configurarAutenticacao({ token, aoSessaoInvalida: aoInvalida }) {
  obterToken = token;
  aoSessaoInvalida = aoInvalida;
}

/**
 * @param {Object} [opcoes]
 * @param {string} [opcoes.metodo]
 * @param {*}      [opcoes.corpo]  Objeto (vira JSON) ou FormData (upload de arquivo).
 */
export async function requisitar(caminho, { metodo = 'GET', corpo } = {}) {
  const token = obterToken();
  const ehArquivo = corpo instanceof FormData;
  const headers = {};
  // FormData: o navegador define o Content-Type (multipart + boundary) sozinho.
  if (corpo !== undefined && !ehArquivo) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let resposta;
  try {
    resposta = await fetch(`${BASE_URL}${caminho}`, {
      method: metodo,
      headers,
      body: corpo === undefined || ehArquivo ? corpo : JSON.stringify(corpo),
    });
  } catch {
    throw new Error(ERRO_CONEXAO);
  }

  if (resposta.status === 204) return null;

  // Token expirado/inválido: o servidor recusa a requisição inteira, até as
  // públicas (catálogo, configurações). Encerra a sessão local (o painel volta
  // ao login) e repete UMA vez sem o token: leituras públicas funcionam e as
  // de admin continuam recusadas. É seguro repetir: o 401 vem antes de o
  // servidor processar qualquer coisa. Sem sessão, não há nova repetição.
  if (resposta.status === 401 && token) {
    aoSessaoInvalida();
    return requisitar(caminho, { metodo, corpo });
  }

  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = new Error(dados?.mensagem || `Erro ${resposta.status} ao falar com o servidor.`);
    erro.status = resposta.status; // ex.: 409 = produto indisponível no pedido
    throw erro;
  }
  return dados;
}
